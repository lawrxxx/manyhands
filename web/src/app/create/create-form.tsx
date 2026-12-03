"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { TxNotice } from "@/components/tx";
import { Button, ButtonLink, Card, Disclosure, PageHeader, cx } from "@/components/ui";
import { ConnectButton } from "@/components/site-header";
import { useWallet } from "@/components/wallet-provider";
import { config, isConfigured, realms } from "@/lib/config";
import { useTx } from "@/lib/hooks";
import { UGNOT_PER_GNOT, formatGnot } from "@/lib/manyhands";
import { callRealm } from "@/lib/wallet";

// Mirrors the realm's rules (p/manyhands/flow) for instant feedback only.
// The realm re-checks everything; this is not the security boundary.
const MIN_TITLE = 3;
const MAX_TITLE = 80;
const MAX_DESC = 280;
const MIN_GRANT_UGNOT = 1000;
const ADDRESS_RE = /^g1[02-9ac-hj-np-z]{38}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

const bytes = (s: string) => new TextEncoder().encode(s).length;

export function CreateForm() {
  const { address } = useWallet();
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const tx = useTx();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [grantee, setGrantee] = useState("");
  const [amount, setAmount] = useState("");
  const [who, setWho] = useState<"self" | "other">("other");
  const [verifier, setVerifier] = useState("");
  const [touched, setTouched] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [agreed, setAgreed] = useState(false);

  const verifierAddr = who === "self" ? (address ?? "") : verifier.trim();
  const granteeAddr = grantee.trim();
  // GNOT with up to 6 decimals, converted to ugnot without float error.
  const ugnot = /^\d+(\.\d{1,6})?$/.test(amount.trim())
    ? Number(amount.trim().split(".")[0]) * UGNOT_PER_GNOT +
      Number((amount.trim().split(".")[1] ?? "").padEnd(6, "0") || "0")
    : NaN;
  const errors = {
    title:
      title.trim().length < MIN_TITLE
        ? `At least ${MIN_TITLE} characters.`
        : bytes(title) > MAX_TITLE
          ? `At most ${MAX_TITLE} characters.`
          : CONTROL_RE.test(title)
            ? "No line breaks or control characters."
            : null,
    description:
      bytes(description) > MAX_DESC
        ? `At most ${MAX_DESC} characters.`
        : CONTROL_RE.test(description)
          ? "No line breaks or control characters."
          : null,
    grantee: !ADDRESS_RE.test(granteeAddr) ? "Enter the grantee's wallet address. It starts with g1." : null,
    amount: !Number.isFinite(ugnot)
      ? "Enter an amount in GNOT, e.g. 5 or 0.5."
      : ugnot < MIN_GRANT_UGNOT
        ? "At least 0.001 GNOT."
        : !Number.isSafeInteger(ugnot)
          ? "That amount is too large."
          : null,
    verifier: !ADDRESS_RE.test(verifierAddr)
      ? who === "self"
        ? "Connect your wallet to name yourself as reviewer."
        : "Enter the reviewer's wallet address. It starts with g1."
      : null,
  };
  const valid = !errors.title && !errors.description && !errors.grantee && !errors.amount && !errors.verifier;

  const step1ok = !errors.title && !errors.description && !errors.amount;
  const step2ok = !errors.grantee && !errors.verifier;
  const show = (k: keyof typeof errors) => (touched ? errors[k] : null);

  function next() {
    setTouched(true);
    if (step === 1 && step1ok) {
      setTouched(false);
      setStep(2);
    } else if (step === 2 && step2ok) {
      setTouched(false);
      setStep(3);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step !== 3) return next();
    setTouched(true);
    if (!valid || !address || !agreed) return;
    await tx.run(
      () =>
        callRealm(
          realms.registry,
          "Create",
          [title.trim(), description.trim(), granteeAddr, verifierAddr],
          `${ugnot}ugnot`,
        ),
      `Your grant of ${formatGnot(ugnot)} is deposited and held safely.`,
      async (receipt) => {
        await mutate(() => true);
        const id = receipt.returned.match(/\((\d+) int\)/)?.[1];
        if (id) router.push(`/workflows/${id}`);
      },
    );
  }

  const locked = tx.busy || tx.state.phase === "success";
  const STEPS = ["Details", "People", "Confirm"];

  return (
    <>
      <PageHeader eyebrow="Fund a milestone" title="Set up a milestone grant.">
        Your payment is held safely until the reviewer approves the work. If they reject it, you get it back.
      </PageHeader>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className="min-w-0" noValidate>
          <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Steps">
            {STEPS.map((label, i) => {
              const n = (i + 1) as 1 | 2 | 3;
              const state = n < step ? "done" : n === step ? "current" : "todo";
              return (
                <li key={label}>
                  <button
                    type="button"
                    disabled={n >= step || locked}
                    onClick={() => setStep(n)}
                    aria-current={state === "current" ? "step" : undefined}
                    className="flex w-full flex-col items-start gap-2 text-left disabled:cursor-default"
                  >
                    <span
                      className={cx(
                        "h-1.5 w-full rounded-full",
                        state === "done" ? "bg-emerald" : state === "current" ? "bg-forest" : "bg-line",
                      )}
                    />
                    <span className={cx("text-sm", state === "todo" ? "text-muted" : "font-medium text-forest")}>
                      {n}. {label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {step === 1 && (
            <div className="space-y-7">
              <Field id="title" label="Milestone title" hint={`${bytes(title)}/${MAX_TITLE}`} error={show("title")}>
                <input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Milestone 1: testnet launch"
                  maxLength={MAX_TITLE}
                  className={inputClass(!!show("title"))}
                  autoComplete="off"
                />
              </Field>
              <Field
                id="description"
                label="What needs to be delivered"
                optional
                hint={`${bytes(description)}/${MAX_DESC}`}
                error={show("description")}
              >
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value.replace(/\n/g, " "))}
                  placeholder="One or two sentences the reviewer can check the work against."
                  rows={3}
                  maxLength={MAX_DESC}
                  className={cx(inputClass(!!show("description")), "h-auto resize-none py-3")}
                />
              </Field>
              <Field id="amount" label="Grant amount" hint="in GNOT" error={show("amount")}>
                <div className="relative">
                  <input
                    id="amount"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(",", "."))}
                    placeholder="5"
                    className={cx(inputClass(!!show("amount")), "h-16 pr-20 font-serif text-3xl text-forest")}
                    autoComplete="off"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-medium text-muted">
                    GNOT
                  </span>
                </div>
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <Field id="grantee" label="Grantee" error={show("grantee")}>
                <p className="mb-2 text-sm text-ink-soft">
                  The person or team doing the work. They receive the payment once it&apos;s approved, and only they can
                  claim it.
                </p>
                <input
                  id="grantee"
                  value={grantee}
                  onChange={(e) => setGrantee(e.target.value)}
                  placeholder="g1…"
                  spellCheck={false}
                  autoCapitalize="off"
                  className={cx(inputClass(!!show("grantee")), "font-mono text-[14px]")}
                />
              </Field>

              <fieldset>
                <legend className="mb-1 text-[15px] font-medium text-forest">Reviewer</legend>
                <p className="mb-3 text-sm text-ink-soft">
                  The person who checks the work. Only they can approve it (releasing the payment) or reject it
                  (refunding you). Pick someone you trust to respond — there is no cancel.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Choice checked={who === "other"} onChange={() => setWho("other")} title="Someone else">
                    Recommended: an independent reviewer.
                  </Choice>
                  <Choice checked={who === "self"} onChange={() => setWho("self")} title="Myself">
                    You review the work yourself.
                  </Choice>
                </div>
                {who === "other" ? (
                  <input
                    aria-label="Reviewer address"
                    value={verifier}
                    onChange={(e) => setVerifier(e.target.value)}
                    placeholder="g1…"
                    spellCheck={false}
                    autoCapitalize="off"
                    className={cx(inputClass(!!show("verifier")), "mt-3 font-mono text-[14px]")}
                  />
                ) : (
                  <p className="mt-3 font-mono text-[13px] break-all text-muted">
                    {address ?? "Connect your wallet to use your address."}
                  </p>
                )}
                {show("verifier") && <p className="mt-1.5 text-sm text-bad">{show("verifier")}</p>}
              </fieldset>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <Card className="overflow-hidden">
                <div className="bg-forest px-5 py-5 text-butter">
                  <p className="text-sm text-butter/75">You deposit</p>
                  <p className="mt-1 font-serif text-[44px] leading-none tabular-nums">{formatGnot(ugnot)}</p>
                  <p className="mt-2 text-sm text-butter/75">plus a small network fee, shown in your wallet</p>
                </div>
                <dl className="divide-y divide-line px-5 text-sm">
                  <Summary label="Milestone">{title.trim()}</Summary>
                  {description.trim() && <Summary label="Deliverable">{description.trim()}</Summary>}
                  <Summary label="Paid to (grantee)">
                    <span className="font-mono text-[13px] break-all">{granteeAddr}</span>
                  </Summary>
                  <Summary label="Approved by (reviewer)">
                    <span className="font-mono text-[13px] break-all">{verifierAddr}</span>
                    {verifierAddr === address && <span className="ml-1 text-muted">(you)</span>}
                  </Summary>
                  <Summary label="Network">
                    {config.chainName} ({config.chainId})
                  </Summary>
                </dl>
              </Card>

              <label className="flex cursor-pointer gap-3 rounded-2xl border border-line bg-butter p-4 text-sm">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  disabled={locked}
                  className="mt-0.5 size-5 shrink-0 accent-forest"
                />
                <span className="text-ink-soft">
                  I understand {formatGnot(ugnot)} will be held until the reviewer decides. It is paid to the grantee if
                  approved, or returned to me if rejected. There is no cancel, and these details are public.
                </span>
              </label>
              {touched && !agreed && <p className="-mt-3 text-sm text-bad">Please confirm before depositing.</p>}

              <Disclosure summary="Technical details: the exact transaction">
                <div className="rounded-xl border border-line bg-card p-4 font-mono text-xs break-all text-ink-soft">
                  <p>
                    <span className="text-muted">call</span> {realms.registry}.Create
                  </p>
                  <p>
                    <span className="text-muted">args</span> &quot;{title.trim()}&quot;, &quot;{description.trim()}&quot;,{" "}
                    {granteeAddr}, {verifierAddr}
                  </p>
                  <p>
                    <span className="text-muted">send</span> {Number.isFinite(ugnot) ? ugnot : "?"}ugnot
                  </p>
                  <p>
                    <span className="text-muted">chain</span> {config.chainId}
                  </p>
                </div>
              </Disclosure>
            </div>
          )}

          <div className="mt-8 space-y-4 border-t border-line pt-6">
            {!isConfigured ? (
              <p className="text-sm text-wait">This site isn&apos;t connected to a live deployment.</p>
            ) : (
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                {step > 1 && !locked && (
                  <Button type="button" variant="secondary" onClick={() => setStep((step - 1) as 1 | 2)}>
                    Back
                  </Button>
                )}
                {step < 3 ? (
                  <Button type="submit" className="sm:min-w-40">
                    Continue
                  </Button>
                ) : !address ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <ConnectButton />
                    <span className="text-sm text-muted">Connect your wallet to deposit.</span>
                  </div>
                ) : (
                  <Button type="submit" disabled={locked} className="sm:min-w-56">
                    {tx.busy ? "Processing…" : "Deposit and create grant"}
                  </Button>
                )}
              </div>
            )}
            {step === 3 && address && tx.state.phase === "idle" && (
              <p className="text-xs text-muted">Your wallet will show the amount and fee before anything is sent.</p>
            )}
            <TxNotice state={tx.state} onDismiss={tx.reset} />
            {tx.state.phase === "success" && (
              <ButtonLink href="/dashboard" variant="secondary">
                Go to dashboard
              </ButtonLink>
            )}
          </div>
        </form>

        <aside className="space-y-4">
          <Card className="bg-butter p-6">
            <p className="font-serif text-2xl text-forest">What happens next</p>
            <ol className="mt-4 space-y-4 text-sm leading-relaxed text-ink-soft">
              <li>
                <span className="font-medium text-forest">1. You deposit.</span> The grant is held safely — not by you,
                not by the grantee.
              </li>
              <li>
                <span className="font-medium text-forest">2. The reviewer decides.</span> Approve releases it to the
                grantee. Reject sends it straight back to you.
              </li>
              <li>
                <span className="font-medium text-forest">3. The grantee claims.</span> Once approved, they claim the
                payment, exactly once.
              </li>
            </ol>
          </Card>
          <p className="px-1 text-xs leading-relaxed text-muted">
            Milestone details are stored publicly. Don&apos;t include anything private.
          </p>
        </aside>
      </div>
    </>
  );
}

function Summary({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-forest sm:text-right">{children}</dd>
    </div>
  );
}

function inputClass(invalid: boolean) {
  return cx(
    "h-12 w-full rounded-xl border bg-card px-4 text-base transition-colors placeholder:text-muted/60 focus:border-forest focus:ring-2 focus:ring-lime focus:outline-none",
    invalid ? "border-bad/60" : "border-line-strong",
  );
}

function Field({
  id,
  label,
  hint,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <label htmlFor={id} className="text-[15px] font-medium text-forest">
          {label} {optional && <span className="font-normal text-muted">· optional</span>}
        </label>
        {hint && <span className="font-mono text-[11px] text-muted">{hint}</span>}
      </div>
      {children}
      {error && <p className="mt-1.5 text-sm text-bad">{error}</p>}
    </div>
  );
}

function Choice({
  checked,
  onChange,
  title,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cx(
        "flex min-h-14 cursor-pointer gap-3 rounded-xl border bg-card p-3.5 transition-colors",
        checked ? "border-forest ring-2 ring-lime" : "border-line hover:border-line-strong",
      )}
    >
      <input type="radio" checked={checked} onChange={onChange} className="mt-1 size-4 accent-forest" />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-sm text-muted">{children}</span>
      </span>
    </label>
  );
}
