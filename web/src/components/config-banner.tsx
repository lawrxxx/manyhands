import { config, isConfigured } from "@/lib/config";

/** Shown when the deployment namespace is missing, instead of fake data. */
export function ConfigBanner() {
  if (isConfigured) return null;
  return (
    <div className="border-b border-wait/30 bg-wait-bg">
      <p className="mx-auto max-w-6xl px-5 py-3 text-sm text-wait">
        Not connected to a deployment: set <code className="font-mono">NEXT_PUBLIC_MANYHANDS_NAMESPACE</code> to the
        address the realms were deployed under on {config.chainId}. No data is shown until then.
      </p>
    </div>
  );
}
