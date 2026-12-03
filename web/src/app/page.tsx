import { LiveCounts } from "@/components/live-counts";
import { ButtonLink, Disclosure } from "@/components/ui";
import { config, gnowebLink, realms } from "@/lib/config";

const STAGES = [
  {
    n: "01",
    verb: "Fund",
    title: "Deposit the grant",
    body: "The funder describes the milestone, names the grantee and a reviewer, and deposits the payment. It is held safely, not by the funder, not by us.",
    tone: "bg-lime text-forest",
  },
  {
    n: "02",
    verb: "Review",
    title: "The reviewer checks the work",
    body: "Only the reviewer named at the start can approve or reject. If they reject, the funder gets the full amount back automatically.",
    tone: "bg-orange text-forest",
  },
  {
    n: "03",
    verb: "Release",
    title: "The grantee claims payment",
    body: "Once the work is approved, the grantee claims the payment. It can only be paid once, and only to them.",
    tone: "bg-plum text-butter",
  },
];

const PROTECTIONS = [
  ["Nobody can take the money early", "The grant can't be paid before the reviewer approves it, not by the funder, not by the grantee."],
  ["Only the right person can act", "Only the named reviewer can review. Only the named grantee can claim."],
  ["Paid once, never twice", "Each milestone settles exactly once: paid to the grantee, or refunded to the funder."],
  ["Every coin is accounted for", "The money held always matches the grants waiting to be paid, and anyone can check it."],
];

const DIFFERENT = [
  ["No single gatekeeper", "Most grant programs run payments through one admin or one shared wallet. Here, funding, review and payment are handled by three separate programs that check each other."],
  ["Rules that can't be quietly changed", "The rules live on a public network, not in this website. Even if this site disappeared, they would still apply."],
  ["Proof for every step", "Every deposit, approval and payment has a public reference you can look up yourself."],
];

export default function Home() {
  return (
    <div className="space-y-20 md:space-y-28">
      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="relative overflow-hidden bg-forest px-6 pt-10 pb-8 text-butter md:px-12 md:pt-16 md:pb-12">
          <p className="text-sm font-bold text-lime">Milestone grants</p>
          <h1 className="mt-5 max-w-xl font-serif text-display ">
            Fund the work. Verify the progress. Release the payment.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-butter">
            manyhands helps funders pay grants in milestones. Your money stays held until the work is reviewed and
            approved. Once approved, the grantee can claim their payment.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/create" variant="lime">
              Fund a milestone
            </ButtonLink>
            <ButtonLink href="/dashboard" variant="onDark">
              View dashboard
            </ButtonLink>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <LiveCounts />
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24">
        <p className="text-sm font-bold text-emerald">How it works</p>
        <h2 className="mt-3 max-w-2xl font-serif text-xl leading-tight text-forest ">
          Three stages. Three different people. One outcome.
        </h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STAGES.map((s) => (
            <li key={s.n} className="flex flex-col bg-card p-6">
              <span className={`inline-flex w-fit px-3 py-1 text-sm font-bold ${s.tone}`}>
                {s.n} · {s.verb}
              </span>
              <h3 className="mt-5 font-serif text-xl text-forest">{s.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-forest px-6 py-10 text-butter md:px-12 md:py-14">
        <p className="text-sm font-bold text-lime">Safety</p>
        <h2 className="mt-3 max-w-2xl font-serif text-xl leading-tight ">How your grant is protected</h2>
        <ul className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {PROTECTIONS.map(([t, b]) => (
            <li key={t} className="pt-5">
              <p className="text-base font-bold">{t}</p>
              <p className="mt-1.5 text-base leading-relaxed text-butter">{b}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-2xl text-sm text-butter">
          One honest limit: there is no cancel button. If the reviewer never acts, the grant stays held. Choose a
          reviewer you trust to respond.
        </p>
      </section>

      <section>
        <p className="text-sm font-bold text-plum">Why manyhands</p>
        <h2 className="mt-3 max-w-2xl font-serif text-xl leading-tight text-forest ">
          Different by design
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {DIFFERENT.map(([t, b], i) => (
            <div key={t} className={` p-6 ${["bg-butter", "bg-sand", "bg-sand"][i]}`}>
              <p className="font-serif text-xl text-forest">{t}</p>
              <p className="mt-2 text-base leading-relaxed text-ink-soft">{b}</p>
            </div>
          ))}
        </div>

        <Disclosure summary="For developers: how it's built" className="mt-8">
          <div className="max-w-3xl space-y-3 bg-card p-5 text-sm text-ink-soft">
            <p>
              Each stage is its own gno.land realm. The registry holds the grant in its own address and only pays out
              or refunds when the verification or completion realm calls it, checked with{" "}
              <code className="text-sm">cur.Previous().PkgPath()</code>, in the same transaction as the
              status change.
            </p>
            <ul className="space-y-1 text-sm break-all">
              {[
                ["Registry (holds the grant)", realms.registry],
                ["Verification (reviewer's decision)", realms.verification],
                ["Completion (grantee's claim)", realms.completion],
                ["Shared rules", realms.flow],
              ].map(([label, path]) => (
                <li key={path}>
                  <span className="font-sans text-muted">{label}: </span>
                  <a href={gnowebLink(path)} target="_blank" rel="noreferrer" className="text-forest underline">
                    {path}
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              Network: {config.chainName} · chain id {config.chainId}
            </p>
          </div>
        </Disclosure>
      </section>

      <section className="flex flex-col items-start gap-5 bg-butter px-6 py-10 md:flex-row md:items-center md:justify-between md:px-12">
        <div>
          <h2 className="font-serif text-xl text-forest">Ready to fund a milestone?</h2>
          <p className="mt-1 text-ink-soft">It takes about a minute. You&apos;ll confirm everything before you pay.</p>
        </div>
        <ButtonLink href="/create">Fund a milestone</ButtonLink>
      </section>
    </div>
  );
}
