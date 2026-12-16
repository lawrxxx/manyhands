"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { config } from "@/lib/config";
import { useWallet } from "./wallet-provider";
import { Button, cx, shortAddr } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/create", label: "Fund a milestone" },
  { href: "/verify", label: "Review work" },
  { href: "/complete", label: "Claim payment" },
  { href: "/activity", label: "Payment history" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {NAV.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cx(
              " px-3 py-2 text-base ",
              active ? "bg-forest text-butter" : "text-ink-soft ",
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
        <Link
          key={item.href}
          href={item.href}
          className="px-3 py-2 text-sm text-ink-soft"
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function ConnectButton() {
  const { address, hasAdena, connecting, connect, disconnect, error } =
    useWallet();

  if (address) {
    return (
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 bg-card px-3 py-1.5 text-sm text-forest"
            title={`Connected wallet: ${address}`}
          >
            <span className="sr-only">Connected wallet </span>
            {shortAddr(address)}
          </span>
          <Button
            variant="ghost"
            className="hidden min-h-9 px-2 text-sm sm:inline-flex"
            onClick={disconnect}
          >
            Disconnect
          </Button>
        </div>
        {error && (
          <span
            role="alert"
            className="mt-1 max-w-56 text-right text-sm text-bad"
          >
            {error}
          </span>
        )}
      </div>
    );
  }
  if (hasAdena === false) {
    return (
      <a
        href="https://adena.app"
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-10 items-center px-4 text-sm text-forest"
      >
        Install Adena ↗
      </a>
    );
  }
  return (
    <div className="flex flex-col items-end">
      <Button
        className="min-h-10 px-4 text-sm"
        onClick={connect}
        disabled={connecting || hasAdena === null}
      >
        {connecting ? "Connecting…" : "Connect wallet"}
      </Button>
      {error && (
        <span className="mt-1 max-w-56 text-right text-sm text-bad">
          {error}
        </span>
      )}
    </div>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-10">
          <Link
            href="/"
            className="flex items-center gap-2 font-serif text-xl leading-none text-forest"
          >
            manyhands
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            <Suspense fallback={<StaticNavLinks />}>
              <NavLinks />
            </Suspense>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span
            className="hidden text-sm text-muted xl:inline"
            title={`${config.chainName} · ${config.rpcUrl}`}
          >
            {config.chainId}
          </span>
          <Suspense fallback={null}>
            <HeaderConnect />
          </Suspense>
          <button
            className="min-h-10 px-4 text-sm text-forest lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-nav"
          className="flex flex-col gap-1 px-4 py-3 lg:hidden"
          aria-label="Main"
        >
          <Suspense fallback={<StaticNavLinks />}>
            <NavLinks onNavigate={() => setOpen(false)} />
          </Suspense>
        </nav>
      )}
    </header>
  );
}

// /deploy runs on mainnet with its own connect button; the header one would
// switch Adena back to the testnet.
function HeaderConnect() {
  const pathname = usePathname();
  return pathname?.startsWith("/deploy") ? null : <ConnectButton />;
}
