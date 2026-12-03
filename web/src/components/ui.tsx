// Small presentational building blocks shared across pages.

import Link from "next/link";
import type { ComponentProps } from "react";
import { STATUS_LABEL, type Status } from "@/lib/manyhands";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const STATUS_STYLE: Record<Status, string> = {
  awaiting_verification: "bg-wait-bg text-wait",
  approved: "bg-ok-bg text-ok",
  rejected: "bg-bad-bg text-bad",
  completed: "bg-done-bg text-done",
};

const STATUS_DOT: Record<Status, string> = {
  awaiting_verification: "bg-wait",
  approved: "bg-ok",
  rejected: "bg-bad",
  completed: "bg-done",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        STATUS_STYLE[status],
      )}
    >
      <span className={cx("size-1.5 rounded-full", STATUS_DOT[status])} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("rounded-2xl border border-line bg-card", className)} {...props} />;
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cx("text-[11px] font-semibold tracking-[0.14em] text-muted uppercase", className)}>{children}</p>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-6 pb-2 md:mb-10 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
        <h1 className="font-serif text-[34px] leading-[1.05] tracking-tight text-forest md:text-5xl">{title}</h1>
        {children && <div className="mt-4 text-[15px] leading-relaxed text-ink-soft">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 gap-3">{actions}</div>}
    </header>
  );
}

const BUTTON = {
  primary: "bg-forest text-butter hover:bg-forest-soft disabled:bg-line-strong disabled:text-muted",
  lime: "bg-lime text-forest hover:bg-[#cdf552] disabled:bg-line-strong disabled:text-muted",
  secondary: "border border-forest/25 bg-card text-forest hover:border-forest disabled:text-muted disabled:hover:border-line-strong",
  onDark: "border border-butter/40 text-butter hover:border-butter",
  ghost: "text-ink-soft hover:text-ink underline-offset-4 hover:underline",
  danger: "border border-bad/40 bg-card text-bad hover:border-bad disabled:text-muted disabled:border-line",
};

type Variant = keyof typeof BUTTON;

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors disabled:cursor-not-allowed",
        BUTTON[variant],
        className,
      )}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return (
    <Link
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors",
        BUTTON[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("skeleton block h-4", className)} aria-hidden />;
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
      <p className="font-serif text-xl text-forest">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="rounded-md border border-bad/30 bg-bad-bg px-4 py-3 text-sm text-bad">
      <p className="font-medium">We couldn&apos;t load the latest data from the network.</p>
      <Disclosure summary="Technical details" className="mt-1 text-ink-soft">
        <span className="break-words font-mono text-xs">{msg}</span>
      </Disclosure>
    </div>
  );
}

export function shortAddr(addr: string): string {
  return addr.length > 16 ? `${addr.slice(0, 8)}…${addr.slice(-5)}` : addr;
}

export function Address({ value, you }: { value: string; you?: string | null }) {
  return (
    <span className="font-mono text-[13px]" title={value}>
      {shortAddr(value)}
      {you && you === value && <span className="ml-1.5 font-sans text-xs text-muted">(you)</span>}
    </span>
  );
}

export function timeAgo(unixSeconds: number): string {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - unixSeconds));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** Collapsible area for optional technical detail (realm paths, references). */
export function Disclosure({
  summary,
  children,
  className,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details className={cx("group", className)}>
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted select-none hover:text-ink [&::-webkit-details-marker]:hidden">
        <span className="transition-transform group-open:rotate-90" aria-hidden>
          ›
        </span>
        {summary}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
