"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { StageTrack } from "@/components/stage-track";
import { TxNotice } from "@/components/tx";
import { Button, ButtonLink, Card, Eyebrow, PageHeader, cx } from "@/components/ui";
import { ConnectButton } from "@/components/site-header";
import { useWallet } from "@/components/wallet-provider";
import { isConfigured, realms } from "@/lib/config";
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
    grantee: !ADDRESS_RE.test(granteeAddr) ? "Enter the grantee's gno.land address (g1…)." : null,
    amount: !Number.isFinite(ugnot)
      ? "Enter an amount in GNOT, e.g. 5 or 0.5."
      : ugnot < MIN_GRANT_UGNOT
        ? "At least 0.001 GNOT."
        : !Number.isSafeInteger(ugnot)
          ? "That amount is too large."
          : null,
    verifier: !ADDRESS_RE.test(verifierAddr) ? "Enter a gno.land address (g1…)." : null,
  };
  const valid = !errors.title && !errors.description && !errors.grantee && !errors.amount && !errors.verifier;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid || !address) return;
    await tx.run(
      () =>
        callRealm(
          realms.registry,
          "Create",
          [title.trim(), description.trim(), granteeAddr, verifierAddr],
          `${ugnot}ugnot`,
        ),
      `Milestone funded: ${formatGnot(ugnot)} is now held in escrow by the registry realm.`,
      async (receipt) => {
        await mutate(() => true);
        const id = receipt.returned.match(/\((\d+) int\)/)?.[1];
        if (id) router.push(`/workflows/${id}`);
      },
    );
  }

  return (
    <>
      <PageHeader eyebrow="Fund · realm A" title="Fund a grant milestone.">
        Describe the milestone, name the grantee and lock the grant. The GNOT goes to the registry realm, not to anyone:
        the grantee can only claim it after the reviewer you name approves the milestone, and a rejection sends it back
        to you.
      </PageHeader>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className="space-y-7" noValidate>
          <Field
            id="title"
            label="Milestone"
            hint={`${bytes(title)}/${MAX_TITLE}`}
            error={touched ? errors.title : null}
          >
            <input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Milestone 1: testnet launch"
              maxLength={MAX_TITLE}
              className={inputClass(touched && !!errors.title)}
              autoComplete="off"
            />
          </Field>

          <Field
            id="description"
            label="Short description"
            optional
            hint={`${bytes(description)}/${MAX_DESC}`}
            error={touched ? errors.description : null}
          >
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value.replace(/\n/g, " "))}
              placeholder="What the grantee must deliver, in one or two sentences."
              rows={3}
              maxLength={MAX_DESC}
              className={cx(inputClass(touched && !!errors.description), "h-auto resize-none py-2.5")}
            />
          </Field>

          <Field id="grantee" label="Grantee" error={touched ? errors.grantee : null}>
            <input
              id="grantee"
              value={grantee}
              onChange={(e) => setGrantee(e.target.value)}
              placeholder="g1… (who gets paid when the milestone is approved)"
              spellCheck={false}
              className={cx(inputClass(touched && !!errors.grantee), "font-mono text-[13px]")}
            />
          </Field>

          <Field id="amount" label="Grant" hint="GNOT" error={touched ? errors.amount : null}>
            <input
              id="amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(",", "."))}
              placeholder="e.g. 5"
              className={inputClass(touched && !!errors.amount)}
              autoComplete="off"
            />
          </Field>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Reviewer</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <Choice checked={who === "other"} onChange={() => setWho("other")} title="Someone else">
                The usual case: an independent reviewer signs off.
              </Choice>
              <Choice checked={who === "self"} onChange={() => setWho("self")} title="Myself">
                The funder reviews the work themselves.
              </Choice>
            </div>
            {who === "other" ? (
              <input
                aria-label="Reviewer address"
                value={verifier}
                onChange={(e) => setVerifier(e.target.value)}
                placeholder="g1…"
                spellCheck={false}
                className={cx(inputClass(touched && !!errors.verifier), "mt-3 font-mono text-[13px]")}
              />
            ) : (
              <p className="mt-3 font-mono text-[13px] text-muted">{address ?? "Connect your wallet to use your address."}</p>
            )}
            {touched && errors.verifier && <p className="mt-1.5 text-xs text-bad">{errors.verifier}</p>}
          </fieldset>

          <div className="space-y-4 border-t border-line pt-6">
            {!isConfigured ? (
              <p className="text-sm text-wait">The app is not connected to a deployment.</p>
            ) : !address ? (
              <div className="flex flex-wrap items-center gap-4">
                <ConnectButton />
                <span className="text-sm text-muted">Connect a wallet to sign the transaction.</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <Button type="submit" disabled={tx.busy}>
                  {tx.busy ? "Submitting…" : Number.isFinite(ugnot) && !errors.amount ? `Lock ${formatGnot(ugnot)}` : "Lock grant"}
                </Button>
                <span className="text-xs text-muted">You will review and sign it in Adena. Fees are extra.</span>
              </div>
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
          <Card className="p-6">
            <Eyebrow className="mb-4">What happens next</Eyebrow>
            <StageTrack status="awaiting_verification" compact />
            <ol className="mt-6 space-y-4 text-sm leading-relaxed text-ink-soft">
              <li>
                <span className="font-medium text-ink">1. Fund (now).</span> One transaction records the milestone in
                realm A and moves the grant into its escrow.
              </li>
              <li>
                <span className="font-medium text-ink">2. Review.</span> The reviewer approves or rejects it in realm B.
                A rejection refunds you in the same transaction.
              </li>
              <li>
                <span className="font-medium text-ink">3. Pay out.</span> Once approved, the grantee claims it in realm C
                and receives the grant, exactly once.
              </li>
            </ol>
          </Card>
          <p className="px-1 text-xs leading-relaxed text-muted">
            Everything here is stored publicly on-chain. Don&apos;t put anything private in it. There is no cancel: if
            the reviewer never acts, the grant stays in escrow (see the security notes).
          </p>
        </aside>
      </div>
    </>
  );
}

function inputClass(invalid: boolean) {
  return cx(
    "h-11 w-full rounded-md border bg-card px-3 text-[15px] transition-colors placeholder:text-muted/70 focus:border-ink focus:outline-none",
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
        <label htmlFor={id} className="text-sm font-medium">
          {label} {optional && <span className="font-normal text-muted">· optional</span>}
        </label>
        {hint && <span className="font-mono text-[11px] text-muted">{hint}</span>}
      </div>
      {children}
      {error && <p className="mt-1.5 text-xs text-bad">{error}</p>}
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
        "flex cursor-pointer gap-3 rounded-md border bg-card p-3 transition-colors",
        checked ? "border-ink" : "border-line hover:border-line-strong",
      )}
    >
      <input type="radio" checked={checked} onChange={onChange} className="mt-1 accent-ink" />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{children}</span>
      </span>
    </label>
  );
}
