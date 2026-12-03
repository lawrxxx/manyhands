// Adena wallet integration (https://adena.app), the browser wallet for
// gno.land. The API used here (AddEstablish, GetAccount, GetNetwork,
// SwitchNetwork, AddNetwork, DoContract with /vm.m_call) was checked against
// the onbloc/adena-wallet source. The private key never leaves the wallet.

import { config } from "./config";
import { getTx } from "./rpc";

type AdenaResponse<T = unknown> = {
  code: number;
  status: "success" | "failure";
  type: string;
  message: string;
  data: T;
};

type BroadcastResult = {
  hash: string;
  height: string;
  check_tx?: { ResponseBase?: { Error: unknown; Log?: string } };
  deliver_tx?: { ResponseBase?: { Error: unknown; Log?: string } };
};

type AdenaApi = {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<{ address: string; coins: string; chainId: string }>>;
  GetNetwork(): Promise<AdenaResponse<{ chainId: string; rpcUrl: string }>>;
  SwitchNetwork(chainId: string): Promise<AdenaResponse>;
  AddNetwork(p: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaResponse>;
  DoContract(p: {
    messages: { type: string; value: Record<string, unknown> }[];
    memo?: string;
  }): Promise<AdenaResponse<BroadcastResult & { error?: string; log?: string }>>;
  On?(event: string, cb: (v: unknown) => void): void;
};

declare global {
  interface Window {
    adena?: AdenaApi;
  }
}

export type WalletErrorKind =
  | "not_installed"
  | "rejected"
  | "insufficient_funds"
  | "realm_rejected"
  | "network"
  | "wrong_network"
  | "pending"
  | "unknown";

// A gno.land tx hash: base64 of a 32-byte sha256.
const HASH_RE = /^[A-Za-z0-9+/]{43}=$/;

export class WalletError extends Error {
  public hash?: string;
  constructor(
    public kind: WalletErrorKind,
    message: string,
    hash?: string,
  ) {
    super(message);
    // Only keep values that are real hashes: a transaction refused during
    // simulation never reaches a block and has none.
    this.hash = hash && HASH_RE.test(hash) ? hash : undefined;
  }
}

export function getAdena(): AdenaApi | null {
  return typeof window !== "undefined" && window.adena ? window.adena : null;
}

function requireAdena(): AdenaApi {
  const a = getAdena();
  if (!a) throw new WalletError("not_installed", "Adena wallet is not installed.");
  return a;
}

/** Makes sure Adena is on the configured network, adding it if needed. */
async function ensureNetwork(a: AdenaApi): Promise<void> {
  const net = await a.GetNetwork();
  if (net.status === "success" && net.data?.chainId === config.chainId) return;
  let sw = await a.SwitchNetwork(config.chainId);
  if (sw.status !== "success" && sw.type === "UNADDED_NETWORK") {
    const added = await a.AddNetwork({ chainId: config.chainId, chainName: config.chainName, rpcUrl: config.rpcUrl });
    if (added.status !== "success") throw classify(added);
    sw = await a.SwitchNetwork(config.chainId);
  }
  if (sw.status !== "success" && sw.type !== "REDUNDANT_CHANGE_REQUEST") {
    // Some wallet versions report a failed switch even after switching: trust the network itself.
    const after = await a.GetNetwork().catch(() => null);
    if (after?.status === "success" && after.data?.chainId === config.chainId) return;
    const why = sw.message ? ` Adena said: ${sw.message}` : "";
    throw new WalletError(
      "wrong_network",
      `Switch Adena to ${config.chainName} (chain id ${config.chainId}, RPC ${config.rpcUrl}), then connect again.${why}`,
    );
  }
}

/** Connects the wallet and returns the account address. */
export async function connectWallet(): Promise<string> {
  const a = requireAdena();
  const est = await a.AddEstablish("manyhands");
  if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") throw classify(est);
  await ensureNetwork(a);
  return currentAddress(a);
}

/** Returns the connected address without prompting, or null. */
export async function getConnectedAddress(): Promise<string | null> {
  const a = getAdena();
  if (!a) return null;
  try {
    const acc = await a.GetAccount();
    return acc.status === "success" ? acc.data.address : null;
  } catch {
    return null;
  }
}

async function currentAddress(a: AdenaApi): Promise<string> {
  const acc = await a.GetAccount();
  if (acc.status !== "success") throw classify(acc);
  return acc.data.address;
}

/** `returned` is the called function's return value as gno prints it, e.g. "(3 int)". */
export type TxReceipt = { hash: string; height: number; returned: string };

/**
 * Signs and broadcasts a MsgCall through Adena, then confirms it on-chain by
 * looking the hash up on the RPC node. Resolves only once the transaction is
 * committed without error; otherwise throws a WalletError. `send` attaches
 * coins to the call (e.g. "5000000ugnot"), which the realm receives.
 */
export async function callRealm(pkgPath: string, func: string, args: string[], send = ""): Promise<TxReceipt> {
  const a = requireAdena();
  await ensureNetwork(a);
  const caller = await currentAddress(a);

  let res: Awaited<ReturnType<AdenaApi["DoContract"]>>;
  try {
    res = await a.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: { caller, send, max_deposit: "", pkg_path: pkgPath, func, args },
        },
      ],
      memo: "manyhands",
    });
  } catch (e) {
    throw new WalletError("unknown", e instanceof Error ? e.message : "The wallet request failed.");
  }

  if (res.status !== "success") throw classify(res);

  const data = res.data;
  const chainErr = data.check_tx?.ResponseBase?.Error || data.deliver_tx?.ResponseBase?.Error;
  if (chainErr) {
    const log = data.deliver_tx?.ResponseBase?.Log || data.check_tx?.ResponseBase?.Log || "";
    throw classifyMessage(log, data.hash);
  }

  // Independent confirmation from the node, never from the wallet alone.
  const hash = data.hash;
  for (let i = 0; i < 20; i++) {
    const tx = await getTx(hash);
    if (tx) {
      if (!tx.ok) throw classifyMessage(tx.log, hash);
      return { hash, height: tx.height, returned: tx.data };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  // Not an error: the node accepted it but has not shown it in a block yet.
  // It may still succeed, so the caller must not offer to send it again.
  throw new WalletError("pending", "Sent, but the network has not confirmed it yet.", hash);
}

function classify(res: AdenaResponse<unknown>): WalletError {
  const d = (res.data ?? {}) as { error?: string; log?: string; hash?: string };
  if (res.type === "TRANSACTION_REJECTED" || res.type === "SIGN_REJECTED" || /reject/i.test(res.type)) {
    return new WalletError("rejected", "You declined the request in your wallet. Nothing was sent.");
  }
  if (res.type === "NOT_CONNECTED" || res.type === "WALLET_LOCKED" || res.type === "NO_ACCOUNT") {
    return new WalletError("unknown", "Unlock Adena and connect an account, then try again.");
  }
  return classifyMessage([d.log, d.error, res.message].filter(Boolean).join(" "), d.hash);
}

/** Turns a chain or wallet error message into a readable, typed error. */
export function classifyMessage(raw: string, hash?: string): WalletError {
  const msg = raw || "";
  if (/insufficient (funds|coins|fee)|InsufficientFunds|InsufficientCoins|InsufficientFee/i.test(msg)) {
    return new WalletError(
      "insufficient_funds",
      "Your account does not have enough GNOT to pay for this transaction.",
      hash,
    );
  }
  if (/failed to fetch|network|timeout|ECONN/i.test(msg) && !/panic/i.test(msg)) {
    return new WalletError("network", "Network error while talking to the gno.land node.", hash);
  }
  const panic = msg.match(/(?:VM panic|panic):\s*(.+?)(?:\n|$)/);
  if (panic) return new WalletError("realm_rejected", panic[1].trim(), hash);
  return new WalletError("unknown", msg.split("\n")[0] || "The transaction failed.", hash);
}
