// Read-only status checks against gno.land mainnet for the /deploy page.
// Only three questions are answered, and only about the four manyhands
// packages in ../../deploy/bundle.json:
//   review:  its row on gpas.gno.land     (submitted? in review? passed?)
//   enabled: vm/qeval <path>.<probe>      (does it execute yet?)
// A submitted package that is not enabled yet is invisible to vm/qfile, so
// the review state can only come from GPAS.
//   tx:      tx by hash                   (did a deploy transaction land?)

import bundle from "../../deploy/bundle.json";

export const maxDuration = 30;

const RPC = "https://rpc.gno.land:443";
const GPAS = "https://gpas.gno.land";
const PATHS = new Set(bundle.packages.map((p) => p.path));
// A cheap read each package answers once it is enabled.
const PROBE: Record<string, string> = {
  flow: "FormatID(1)",
  registry: "Count()",
  verification: "HasDecision(0)",
  completion: "IsCompleted(0)",
};

async function rpc(method: string, params: Record<string, string>) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      if (r.status >= 500 && attempt < 3) continue;
      return await r.json();
    } catch {
      // retry
    }
  }
  return null;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

async function abci(path: string, data: string): Promise<"ok" | "error" | "unreachable"> {
  const j = await rpc("abci_query", { path, data: b64(data) });
  if (!j?.result) return "unreachable";
  const base = j.result.response?.ResponseBase;
  return base && !base.Error && base.Data ? "ok" : "error";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const hash = url.searchParams.get("tx");
  if (hash) {
    if (!/^[A-Za-z0-9+/]{43}=$/.test(hash)) return Response.json({ error: "bad hash" }, { status: 400 });
    const j = await rpc("tx", { hash });
    if (!j) return Response.json({ state: "unreachable" });
    if (!j.result) return Response.json({ state: "unknown" });
    const base = j.result.tx_result?.ResponseBase;
    return Response.json({ state: base?.Error ? "failed" : "ok", height: j.result.height, log: base?.Log ?? "" });
  }

  const path = url.searchParams.get("path") ?? "";
  if (!PATHS.has(path)) return Response.json({ error: "unknown package" }, { status: 400 });
  const name = path.split("/").pop()!;
  const enabled = await abci("vm/qeval", `${path}.${PROBE[name]}`);
  if (enabled === "ok") return Response.json({ state: "enabled", review: "passed" });
  const review = await gpasStatus(path);
  if (review === null) return Response.json({ state: "unreachable" });
  if (review === "") return Response.json({ state: "missing" });
  return Response.json({ state: /^rejected/i.test(review) ? "rejected" : "inert", review });
}

/** The Status cell of path's row on GPAS, "" if GPAS does not know it, null if unreachable. */
async function gpasStatus(path: string): Promise<string | null> {
  try {
    const r = await fetch(`${GPAS}/?path=${encodeURIComponent(path)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    // GPAS answers 404 for a path it has never seen.
    if (r.status === 404) return "";
    if (!r.ok) return null;
    const html = await r.text();
    if (/No package .* is known\./.test(html)) return "";
    const row = html.match(/<tbody><tr>[\s\S]*?<\/a><\/td><td>([^<]*)<\/td>/);
    return row ? row[1].trim() : "";
  } catch {
    return null;
  }
}
