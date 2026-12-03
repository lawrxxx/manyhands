// Test-only stand-in for the Adena browser extension, which cannot be loaded
// in headless Chromium. It exposes the same methods the app uses
// (AddEstablish, GetAccount, GetNetwork, SwitchNetwork, AddNetwork,
// DoContract) and answers in Adena's response shape, but signs with gnokey
// on the Node side: the keys stay in the local gnokey keybase, never in the
// browser or in app code. Every transaction is real and lands on the chain.
const { execFile } = require("node:child_process");

const GNOKEY = process.env.GNOKEY || `${process.env.HOME}/go/bin/gnokey`;

function run(args) {
  return new Promise((resolve) => {
    const child = execFile(GNOKEY, args, { timeout: 60_000 }, (err, stdout, stderr) =>
      resolve({ ok: !err, stdout: String(stdout), stderr: String(stderr) }),
    );
    child.stdin.end("\n"); // empty password for the local dev keys
  });
}

async function addressOf(key) {
  const { stdout } = await run(["list"]);
  const line = stdout.split("\n").find((l) => l.includes(`${key} (local)`));
  return line?.match(/addr: (g1[0-9a-z]+)/)?.[1];
}

/** Installs window.adena in `page`. `wallet.use(key)` switches the active account. */
async function installWalletShim(page, { chainId, remote }) {
  const wallet = { key: null };
  wallet.use = (key) => (wallet.key = key);

  await page.exposeFunction("__shimAccount", async () => {
    const address = wallet.key ? await addressOf(wallet.key) : null;
    return address
      ? { code: 0, status: "success", type: "GET_ACCOUNT", message: "", data: { address, coins: "", chainId } }
      : { code: 1001, status: "failure", type: "NOT_CONNECTED", message: "", data: {} };
  });

  await page.exposeFunction("__shimCall", async (msg) => {
    if (!wallet.key) return { code: 1001, status: "failure", type: "NOT_CONNECTED", message: "", data: {} };
    if (wallet.reject) {
      wallet.reject = false;
      return { code: 4000, status: "failure", type: "TRANSACTION_REJECTED", message: "rejected", data: {} };
    }
    const args = ["maketx", "call", "-pkgpath", msg.pkg_path, "-func", msg.func];
    for (const a of msg.args) args.push("-args", a);
    if (msg.send) args.push("-send", msg.send);
    args.push(
      "-gas-fee", "2000000ugnot", "-gas-wanted", "30000000",
      "-chainid", chainId, "-remote", remote, "-broadcast", "-insecure-password-stdin", wallet.key,
    );
    const r = await run(args);
    const hash = (r.stdout + r.stderr).match(/TX HASH:\s+([A-Za-z0-9+/]{43}=)/)?.[1];
    const height = (r.stdout + r.stderr).match(/HEIGHT:\s+(\d+)/)?.[1];
    if (!r.ok) {
      return { code: 4001, status: "failure", type: "TRANSACTION_FAILED", message: "", data: { hash, error: r.stderr, log: r.stderr } };
    }
    return {
      code: 0, status: "success", type: "TRANSACTION_SUCCESS", message: "",
      data: { hash, height, check_tx: { ResponseBase: { Error: null } }, deliver_tx: { ResponseBase: { Error: null } } },
    };
  });

  await page.addInitScript((chainId) => {
    const ok = (type, data = {}) => ({ code: 0, status: "success", type, message: "", data });
    window.adena = {
      AddEstablish: async () => ok("CONNECTION_SUCCESS"),
      GetAccount: () => window.__shimAccount(),
      GetNetwork: async () => ok("GET_NETWORK", { chainId }),
      SwitchNetwork: async () => ok("REDUNDANT_CHANGE_REQUEST"),
      AddNetwork: async () => ok("ADD_NETWORK_SUCCESS"),
      DoContract: (p) => window.__shimCall(p.messages[0].value),
      On: () => {},
    };
  }, chainId);

  return wallet;
}

module.exports = { installWalletShim, addressOf };
