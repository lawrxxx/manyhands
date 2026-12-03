// Same-origin proxy for read-only gno.land JSON-RPC calls. The browser reads
// chain state through here so the app does not depend on the RPC node's CORS
// policy. Only read methods are forwarded; transactions are signed and
// broadcast by the user's wallet, never by this server.

const RPC_URL =
  process.env.GNO_RPC_URL ?? process.env.NEXT_PUBLIC_GNO_RPC_URL ?? "https://rpc.onyx.testnets.gno.land:443";

const ALLOWED = new Set(["abci_query", "block", "block_results", "tx", "status"]);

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

  try {
    const upstream = await fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: body.method, params }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.ok ? 200 : 502,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch {
    return Response.json({ error: "RPC node unreachable" }, { status: 502 });
  }
}
