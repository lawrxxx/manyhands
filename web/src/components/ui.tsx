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
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-sm font-bold whitespace-nowrap",
        STATUS_STYLE[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx(" bg-card", className)} {...props} />;
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cx("text-sm font-bold text-muted", className)}>{children}</p>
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
        <h1 className="font-serif text-display text-forest ">{title}</h1>
        {children && <div className="mt-4 text-base leading-relaxed text-ink-soft">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 gap-3">{actions}</div>}
    </header>
  );
}

const BUTTON = {
  primary: "bg-forest text-butter disabled:bg-line-strong disabled:text-muted",
  lime: "bg-lime text-forest disabled:bg-line-strong disabled:text-muted",
  secondary: " bg-card text-forest disabled:text-muted",
  onDark: " text-butter",
  ghost: "text-ink-soft hover:underline",
  danger: " bg-card text-bad disabled:text-muted",
};

type Variant = keyof typeof BUTTON;

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-base font-bold disabled:cursor-not-allowed",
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
        "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-base font-bold",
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
    <div className="px-6 py-12 text-center">
      <p className="font-serif text-xl text-forest">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="bg-bad-bg px-4 py-3 text-sm text-bad">
      <p className="font-bold">We couldn&apos;t load the latest data from the network.</p>
      <Disclosure summary="Technical details" className="mt-1 text-ink-soft">
        <span className="break-words text-sm">{msg}</span>
      </Disclosure>
    </div>
  );
}

export function shortAddr(addr: string): string {
  return addr.length > 16 ? `${addr.slice(0, 8)}…${addr.slice(-5)}` : addr;
}

export function Address({ value, you }: { value: string; you?: string | null }) {
  return (
    <span className="text-sm" title={value}>
      {shortAddr(value)}
      {you && you === value && <span className="ml-1.5 font-sans text-sm text-muted">(you)</span>}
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
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-sm font-bold text-muted select-none [&::-webkit-details-marker]:hidden">
        <span className="" aria-hidden>
          ›
        </span>
        {summary}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
