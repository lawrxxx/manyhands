"use client";

// Publishes the four manyhands packages to gno.land mainnet from the
// deployer's own Adena wallet: one /vm.m_addpkg per package, in dependency
// order. The key never leaves the wallet. Mainnet enables a package about an
// hour after it passes review, and a package can only be added once
// everything it imports is enabled, so this page polls and unlocks the next
// step when the chain is ready.

import { useCallback, useEffect, useState } from "react";
import { Button, Card, PageHeader, cx } from "@/components/ui";
import { getAdena } from "@/lib/wallet";
import bundle from "./bundle.json";

const MAINNET = { chainId: "gnoland-1", chainName: "Gno.land Mainnet", rpcUrl: "https://rpc.gno.land:443" };
const MAX_DEPOSIT = "10000000ugnot"; // a cap; only the bytes actually stored are charged
const POLL_MS = 30_000;

type State = "loading" | "missing" | "inert" | "rejected" | "enabled" | "unreachable";
type PkgStatus = { state: State; review?: string };
type Sent = { hash?: string; error?: string; confirmed?: "ok" | "failed"; log?: string };

const pkgs = bundle.packages;

export function DeployClient() {
  const [status, setStatus] = useState<Record<string, PkgStatus>>({});
  const [address, setAddress] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, Sent>>({});

  const refresh = useCallback(async () => {
    const entries = await Promise.all(
      pkgs.map(async (p) => {
        try {
          const r = await fetch(`/api/mainnet?path=${encodeURIComponent(p.path)}`, { cache: "no-store" });
          return [p.path, (await r.json()) as PkgStatus] as const;
        } catch {
          return [p.path, { state: "unreachable" as State }] as const;
        }
      }),
    );
    setStatus(Object.fromEntries(entries));
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  async function connect() {
    setConnectError(null);
    const a = getAdena();
    if (!a) return setConnectError("Adena is not installed in this browser.");
    const est = await a.AddEstablish("manyhands");
    if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") return setConnectError(est.message);
    const net = await a.GetNetwork();
    if (net.data?.chainId !== MAINNET.chainId) {
      let sw = await a.SwitchNetwork(MAINNET.chainId);
      if (sw.status !== "success" && sw.type === "UNADDED_NETWORK") {
        await a.AddNetwork(MAINNET);
        sw = await a.SwitchNetwork(MAINNET.chainId);
      }
      const after = await a.GetNetwork();
      if (after.data?.chainId !== MAINNET.chainId) {
        return setConnectError(`Switch Adena to ${MAINNET.chainName} (${MAINNET.chainId}), then connect again.`);
      }
    }
    const acc = await a.GetAccount();
    if (acc.status !== "success") return setConnectError(acc.message);
    setAddress(acc.data.address);
  }

  async function deploy(p: (typeof pkgs)[number]) {
    const a = getAdena();
    if (!a || !address) return;
    setBusy(p.path);
    setSent((s) => ({ ...s, [p.path]: {} }));
    try {
      const res = await a.DoContract({
        messages: [
          {
            type: "/vm.m_addpkg",
            value: {
              creator: address,
              send: "",
              max_deposit: MAX_DEPOSIT,
              package: { name: p.name, path: p.path, files: p.files },
            },
          },
        ],
        memo: "manyhands mainnet deploy",
      });
      const d = res.data ?? ({} as typeof res.data);
      const chainErr = d?.check_tx?.ResponseBase?.Error || d?.deliver_tx?.ResponseBase?.Error;
      if (res.status !== "success" || chainErr) {
        const log = d?.deliver_tx?.ResponseBase?.Log || d?.check_tx?.ResponseBase?.Log || res.message;
        setSent((s) => ({ ...s, [p.path]: { hash: d?.hash, error: firstLine(log) || res.type } }));
        return;
      }
      setSent((s) => ({ ...s, [p.path]: { hash: d.hash } }));
      confirm(p.path, d.hash);
    } catch (e) {
      setSent((s) => ({ ...s, [p.path]: { error: e instanceof Error ? e.message : "The wallet request failed." } }));
    } finally {
      setBusy(null);
      refresh();
    }
  }

  async function confirm(path: string, hash: string) {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const r = await fetch(`/api/mainnet?tx=${encodeURIComponent(hash)}`).then((x) => x.json()).catch(() => null);
      if (r?.state === "ok" || r?.state === "failed") {
        setSent((s) => ({ ...s, [path]: { ...s[path], confirmed: r.state, log: firstLine(r.log) } }));
        refresh();
        return;
      }
    }
  }

  const wrongAccount = address !== null && address !== bundle.namespace;
  const registry = pkgs.find((p) => p.name === "registry")!;
  const done = pkgs.every((p) => status[p.path]?.state === "enabled");

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Mainnet" title="Publish manyhands on gno.land mainnet">
        Four packages, deployed in order from the account that deployed them on testnet. Each needs one
        approval in Adena. After you send one, mainnet reviews it and enables it about an hour later; the next
        step unlocks by itself. You can close this page and come back.
      </PageHeader>

      <Card className="mb-6 p-5">
        {!address ? (
          <div className="flex flex-col gap-3">
            <Button onClick={connect}>Connect Adena on mainnet</Button>
            {connectError && <p className="text-bad">{connectError}</p>}
          </div>
        ) : (
          <p className={cx(wrongAccount && "text-bad")}>
            Connected as <span className="font-mono text-sm">{address}</span>
            {wrongAccount && (
              <>
                <br />
                This is not the deployer. Switch Adena to{" "}
                <span className="font-mono text-sm">{bundle.namespace}</span> and connect again.
              </>
            )}
          </p>
        )}
      </Card>

      <ol className="flex flex-col gap-4">
        {pkgs.map((p, i) => {
          const st = status[p.path]?.state ?? "loading";
          const prevReady = pkgs.slice(0, i).every((q) => status[q.path]?.state === "enabled");
          const s = sent[p.path];
          const canDeploy = !!address && !wrongAccount && st === "missing" && prevReady && !busy && !s?.hash;
          return (
            <li key={p.path}>
              <Card className="p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="font-bold">
                      {i + 1}. {p.name}
                    </p>
                    <p className="break-all font-mono text-xs text-muted">{p.path}</p>
                    <p className="mt-2">{describe(st, status[p.path]?.review, prevReady)}</p>
                    {s?.hash && (
                      <p className="mt-1 break-all text-sm">
                        tx{" "}
                        <a
                          className="underline"
                          href={`https://rpc.gno.land/tx?hash=${encodeURIComponent(`"${s.hash}"`)}`}
                        >
                          {s.hash}
                        </a>
                        {s.confirmed === "ok" && " · confirmed"}
                        {s.confirmed === "failed" && ` · failed: ${s.log}`}
                      </p>
                    )}
                    {s?.error && <p className="mt-1 text-bad">{s.error}</p>}
                    {st !== "missing" && st !== "loading" && (
                      <a className="mt-1 inline-block text-sm underline" href={`https://gpas.gno.land/?path=${p.path}`}>
                        review status on GPAS ↗
                      </a>
                    )}
                  </div>
                  {st === "missing" && prevReady && (
                    <Button disabled={!canDeploy} onClick={() => deploy(p)}>
                      {busy === p.path ? "Approve in Adena…" : `Deploy ${p.name}`}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {status[registry.path]?.state === "enabled" && (
        <Card className="mt-6 p-5">
          <p className="font-bold">For your DoraHacks build (top of Details)</p>
          <pre className="mt-2 whitespace-pre-wrap break-all text-sm">
            {`Mainnet deployment link: https://gno.land${registry.path.replace(/^gno\.land/, "")}\n`}
            {`Mainnet realm or package path: ${registry.path}`}
          </pre>
          {!done && <p className="mt-2 text-sm text-muted">Keep going: verification and completion are still to come.</p>}
        </Card>
      )}
    </div>
  );
}

function describe(st: State, review: string | undefined, prevReady: boolean): string {
  switch (st) {
    case "loading":
      return "Checking mainnet…";
    case "unreachable":
      return "Could not reach mainnet just now; retrying.";
    case "enabled":
      return "Live and enabled on mainnet.";
    case "rejected":
      return `Rejected by review: ${review}`;
    case "inert":
      return `Sent. Review status: ${review || "waiting"}.`;
    case "missing":
      return prevReady ? "Ready to deploy." : "Waits until the package above is enabled.";
  }
}

function firstLine(s?: string): string {
  const m = (s || "").match(/(?:VM panic|panic):\s*(.+?)(?:\n|$)/);
  return (m ? m[1] : (s || "").split("\n")[0]).trim();
}
