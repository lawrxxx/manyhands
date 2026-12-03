// Minimal gno.land JSON-RPC client. Calls go through the same-origin
// /api/rpc proxy. Formats verified against a v1.8.1 node:
// - abci_query "vm/qeval_json" returns base64 Amino JSON in ResponseBase.Data
// - a transaction hash is base64(sha256(raw tx bytes))

export class NetworkError extends Error {}
export class ChainError extends Error {}

async function rpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/rpc", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ method, params }),
      cache: "no-store",
    });
  } catch {
    throw new NetworkError("Could not reach the gno.land RPC node. Check your connection.");
  }
  let json: { result?: T; error?: unknown };
  try {
    json = await res.json();
  } catch {
    throw new NetworkError("The RPC node returned an unreadable response.");
  }
  if (!res.ok || json.error) {
    const e = json.error as { data?: string; message?: string } | string | undefined;
    const msg = typeof e === "string" ? e : e?.data || e?.message || `RPC error (${res.status})`;
    if (res.status === 502) throw new NetworkError(msg);
    throw new ChainError(msg);
  }
  return json.result as T;
}

export function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function fromBase64(b64: string): string {
  return new TextDecoder().decode(base64ToBytes(b64));
}

type AbciResponse = {
  response: { ResponseBase: { Error: unknown; Data: string | null; Log: string } };
};

/**
 * Evaluates `expr` in `pkgPath` read-only and returns the single string the
 * expression yields. All manyhands query functions return JSON strings.
 */
export async function qevalString(pkgPath: string, expr: string): Promise<string> {
  const r = await rpc<AbciResponse>("abci_query", {
    path: "vm/qeval_json",
    data: toBase64(`${pkgPath}.${expr}`),
  });
  const base = r.response.ResponseBase;
  if (base.Error) throw new ChainError(base.Log || "query failed");
  if (!base.Data) throw new ChainError("empty query response");
  const parsed = JSON.parse(fromBase64(base.Data));
  const results = Array.isArray(parsed) ? parsed : parsed.results;
  const value = results?.[0]?.V?.value;
  if (typeof value !== "string") throw new ChainError("unexpected query response shape");
  return value;
}

export async function qevalJSON<T>(pkgPath: string, expr: string): Promise<T> {
  return JSON.parse(await qevalString(pkgPath, expr)) as T;
}

type GnoEvent = {
  "@type": string;
  type?: string;
  attrs?: { key: string; value: string }[];
  pkg_path?: string;
};

type BlockResults = {
  results: { deliver_tx: { ResponseBase: { Error: unknown; Events: GnoEvent[] | null } }[] | null };
};

type Block = { block: { data: { txs: string[] | null } } };

async function sha256Base64(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  let bin = "";
  new Uint8Array(digest).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

/**
 * Finds the hash of the transaction at `height` that emitted an event of
 * `eventType` from `pkgPath` with attribute id=`id`. Returns null if none.
 */
export async function findTxHash(
  height: number,
  pkgPath: string,
  eventType: string,
  id: number,
): Promise<string | null> {
  const results = await rpc<BlockResults>("block_results", { height: String(height) });
  const txs = results.results.deliver_tx ?? [];
  const index = txs.findIndex((tx) =>
    (tx.ResponseBase.Events ?? []).some(
      (e) =>
        e.type === eventType &&
        e.pkg_path === pkgPath &&
        e.attrs?.some((a) => a.key === "id" && a.value === String(id)),
    ),
  );
  if (index < 0) return null;
  const block = await rpc<Block>("block", { height: String(height) });
  const raw = block.block.data.txs?.[index];
  return raw ? sha256Base64(base64ToBytes(raw)) : null;
}

type TxResult = {
  hash: string;
  height: string;
  tx_result: { ResponseBase: { Error: unknown; Log: string; Data: string | null } };
};

/**
 * Looks a transaction up by hash. Returns null while it is not indexed yet.
 * `data` is what the called function returned, e.g. "(3 int)".
 */
export async function getTx(
  hash: string,
): Promise<{ height: number; ok: boolean; log: string; data: string } | null> {
  try {
    const r = await rpc<TxResult>("tx", { hash });
    const base = r.tx_result.ResponseBase;
    return {
      height: Number(r.height),
      ok: !base.Error,
      log: base.Log,
      data: base.Data ? fromBase64(base.Data) : "",
    };
  } catch (e) {
    if (e instanceof ChainError && /could not find tx/i.test(e.message)) return null;
    throw e;
  }
}
