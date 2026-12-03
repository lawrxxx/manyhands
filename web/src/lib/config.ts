// Network and deployment settings. Every value comes from the environment so
// the same build can target Onyx or a local gnodev chain. Nothing secret
// lives here: these are public identifiers.

const namespace = (process.env.NEXT_PUBLIC_MANYHANDS_NAMESPACE ?? "").trim();
// Published packages are immutable; each redeploy of changed realms gets a
// new version segment (see scripts/build.sh).
const version = (process.env.NEXT_PUBLIC_MANYHANDS_VERSION ?? "v2").trim();

export const config = {
  chainId: process.env.NEXT_PUBLIC_GNO_CHAIN_ID ?? "onyx-1",
  chainName: process.env.NEXT_PUBLIC_GNO_CHAIN_NAME ?? "Gno.land Onyx testnet",
  rpcUrl: process.env.NEXT_PUBLIC_GNO_RPC_URL ?? "https://rpc.onyx.testnets.gno.land:443",
  gnowebUrl: process.env.NEXT_PUBLIC_GNOWEB_URL ?? "https://onyx.testnets.gno.land",
  faucetUrl: "https://faucet.gno.land",
  namespace,
};

export const isConfigured = /^[a-z0-9_]+$/.test(namespace) && /^v[0-9]+$/.test(version);

const base = `gno.land/r/${namespace}/manyhands/${version}`;

export const realms = {
  registry: `${base}/registry`,
  verification: `${base}/verification`,
  completion: `${base}/completion`,
  flow: `gno.land/p/${namespace}/manyhands/${version}/flow`,
} as const;

export type RealmKey = "registry" | "verification" | "completion";

/** Link to a realm (optionally a render path) on gnoweb. */
export function gnowebLink(pkgPath: string, renderPath = ""): string {
  const path = pkgPath.replace(/^gno\.land/, "");
  return `${config.gnowebUrl}${path}${renderPath ? `:${renderPath}` : ""}`;
}

/** Link to a transaction on the RPC node: raw, but independently verifiable. */
export function txLink(hash: string): string {
  return `${config.rpcUrl.replace(/:443$/, "")}/tx?hash=${encodeURIComponent(`"${hash}"`)}`;
}
