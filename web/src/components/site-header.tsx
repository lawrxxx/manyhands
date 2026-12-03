"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { config } from "@/lib/config";
import { useWallet } from "./wallet-provider";
import { Button, cx, shortAddr } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/create", label: "Create" },
  { href: "/verify", label: "Verify" },
  { href: "/complete", label: "Complete" },
  { href: "/activity", label: "Activity" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {NAV.map((item) => {
        const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cx(
              "text-sm transition-colors",
              active ? "text-ink" : "text-muted hover:text-ink",
              active && "underline decoration-1 underline-offset-[6px]",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

function StaticNavLinks() {
  return (
    <>
      {NAV.map((item) => (
        <Link key={item.href} href={item.href} className="text-sm text-muted hover:text-ink">
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function ConnectButton() {
  const { address, hasAdena, connecting, connect, disconnect, error } = useWallet();

  if (address) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-xs sm:inline" title={address}>
          {shortAddr(address)}
        </span>
        <Button variant="ghost" className="h-8 px-2 text-xs" onClick={disconnect}>
          Disconnect
        </Button>
      </div>
    );
  }
  if (hasAdena === false) {
    return (
      <a
        href="https://adena.app"
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm hover:border-ink"
      >
        Install Adena ↗
      </a>
    );
  }
  return (
    <div className="flex flex-col items-end">
      <Button className="h-9" onClick={connect} disabled={connecting || hasAdena === null}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </Button>
      {error && <span className="mt-1 max-w-56 text-right text-[11px] text-bad">{error}</span>}
    </div>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-10">
          <Link href="/" className="font-serif text-[22px] leading-none tracking-tight">
            manyhands
          </Link>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
            <Suspense fallback={<StaticNavLinks />}>
              <NavLinks />
            </Suspense>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-[11px] tracking-wide text-muted lg:inline" title={config.rpcUrl}>
            {config.chainId}
          </span>
          <ConnectButton />
          <button
            className="text-sm text-ink-soft md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="flex flex-col gap-4 border-t border-line px-5 py-4 md:hidden" aria-label="Main">
          <Suspense fallback={<StaticNavLinks />}>
            <NavLinks onNavigate={() => setOpen(false)} />
          </Suspense>
        </nav>
      )}
    </header>
  );
}
