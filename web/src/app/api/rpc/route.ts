// Same-origin proxy for read-only gno.land JSON-RPC calls. The browser reads
// chain state through here so the app does not depend on the RPC node's CORS
// policy. Only read methods are forwarded; transactions are signed and
// broadcast by the user's wallet, never by this server.

const RPC_URL =
  process.env.GNO_RPC_URL ?? process.env.NEXT_PUBLIC_GNO_RPC_URL ?? "https://rpc.onyx.testnets.gno.land:443";

export const maxDuration = 30;

const ATTEMPTS = 4;
const ATTEMPT_TIMEOUT_MS = 6_000;

const ALLOWED = new Set(["abci_query", "block", "block_results", "tx", "status"]);

// abci_query is limited to this app's own read functions on this
// deployment's realms, with plain integer arguments. Anything else (other
// realms, arbitrary expressions, other query paths) is refused, so the proxy
// can't be used as a general-purpose gateway to the node.
const NAMESPACE = (process.env.NEXT_PUBLIC_MANYHANDS_NAMESPACE ?? "").trim();
const VERSION = (process.env.NEXT_PUBLIC_MANYHANDS_VERSION ?? "v3").trim();
const REALM = `gno\\.land/r/${NAMESPACE.replace(/[^a-z0-9_]/g, "")}/manyhands/${VERSION.replace(/[^a-z0-9]/g, "")}`;
const QUERY_RE = new RegExp(
  `^${REALM}/(registry\\.(StatsJSON|WorkflowJSON|ListJSON|EventsJSON)|verification\\.DecisionJSON|completion\\.CompletionJSON)\\(\\d{0,9}(, \\d{1,9}){0,2}\\)$`,
);

function allowedQuery(params: unknown): boolean {
  const p = params as { path?: unknown; data?: unknown };
  if (p?.path !== "vm/qeval_json" || typeof p.data !== "string" || p.data.length > 400) return false;
  try {
    return QUERY_RE.test(Buffer.from(p.data, "base64").toString("utf8"));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  let body: { method?: unknown; params?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (typeof body.method !== "string" || !ALLOWED.has(body.method)) {
    return Response.json({ error: "method not allowed" }, { status: 400 });
  }
  const params = body.params && typeof body.params === "object" ? body.params : {};
  if (body.method === "abci_query" && !allowedQuery(params)) {
    return Response.json({ error: "query not allowed" }, { status: 400 });
  }

  // The public node is sometimes slow or drops requests. Every method this
  // proxy allows is a read, so it is safe to retry a few times with a short
  // timeout per attempt instead of failing the page on one bad answer.
  const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method: body.method, params });
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const upstream = await fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        cache: "no-store",
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
      });
      if (upstream.status >= 500 && attempt < ATTEMPTS) continue;
      const text = await upstream.text();
      return new Response(text, {
        status: upstream.ok ? 200 : 502,
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    } catch {
      // timeout or connection error: try again
    }
  }
  return Response.json({ error: "RPC node unreachable" }, { status: 502 });
}
