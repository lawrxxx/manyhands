import { LiveCounts } from "@/components/live-counts";
import { ButtonLink, Card, Eyebrow } from "@/components/ui";
import { config, gnowebLink, realms } from "@/lib/config";

const REALMS = [
  {
    letter: "A",
    name: "Registry",
    path: realms.registry,
    role: "Keeps the record",
    does: ["Creates the workflow and gives it an id", "Records who created it and who verifies it", "Holds the one true status"],
    refuses: "Status changes from anyone except realms B and C.",
  },
  {
    letter: "B",
    name: "Verification",
    path: realms.verification,
    role: "Makes the decision",
    does: ["Checks the workflow exists and is waiting", "Checks the caller is the assigned verifier", "Stores the decision, then tells the registry"],
    refuses: "Unknown workflows, the wrong person, a second decision.",
  },
  {
    letter: "C",
    name: "Completion",
    path: realms.completion,
    role: "Closes it out",
    does: ["Reads realm B's decision and realm A's status", "Checks the caller is the creator", "Records completion, then tells the registry"],
    refuses: "Anything not approved, and anything already completed.",
  },
];

const RULES = [
  ["A workflow cannot be completed before it is approved.", "C"],
  ["A workflow cannot be completed twice.", "C"],
  ["An unknown workflow cannot be verified.", "B"],
  ["Only the assigned verifier can approve or reject.", "B"],
  ["Only the creator can complete their workflow.", "C"],
  ["Nobody — no user, no other realm — can change a status without going through B or C.", "A"],
];

export default function Home() {
  return (
    <div className="space-y-24">
      <section className="grid gap-12 pt-4 md:grid-cols-[1.25fr_1fr] md:items-end">
        <div>
          <Eyebrow className="mb-5">A gno.land dApp · {config.chainName}</Eyebrow>
          <h1 className="font-serif text-5xl leading-[0.98] tracking-tight md:text-7xl">
            Independent realms.
            <br />
            <em className="text-ink-soft">One shared outcome.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            manyhands splits one workflow across three separate programs on the gno.land blockchain. One registers it,
            one verifies it, one completes it. Each keeps its own records, none can do another&apos;s job — and the chain
            itself enforces the rules.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/create" className="h-11 px-5">
              Create a workflow
            </ButtonLink>
            <ButtonLink href="/dashboard" variant="secondary" className="h-11 px-5">
              Open the dashboard
            </ButtonLink>
          </div>
        </div>
        <LiveCounts />
      </section>

      <section id="how-it-works" className="scroll-mt-24">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <Eyebrow className="mb-3">How it works</Eyebrow>
            <h2 className="font-serif text-3xl tracking-tight md:text-4xl">Create → verify → complete</h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            A <strong className="font-medium text-ink">realm</strong> is a program on gno.land with its own permanent
            state, like a smart contract. Here, three realms each own one step.
          </p>
        </div>

        <ol className="grid gap-4 md:grid-cols-3">
          {REALMS.map((r, i) => (
            <li key={r.letter} className="relative">
              <Card className="flex h-full flex-col p-6">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-xs text-muted">Realm {r.letter}</span>
                  <span className="text-xs text-muted">{r.role}</span>
                </div>
                <h3 className="mt-3 font-serif text-2xl">{r.name}</h3>
                <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                  {r.does.map((d) => (
                    <li key={d} className="flex gap-2">
                      <span className="text-muted" aria-hidden>
                        —
                      </span>
                      {d}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-t border-line pt-4 text-sm">
                  <span className="text-muted">Refuses: </span>
                  {r.refuses}
                </p>
                <a
                  href={gnowebLink(r.path)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 truncate font-mono text-[11px] text-muted hover:text-accent"
                  title={r.path}
                >
                  {r.path} ↗
                </a>
              </Card>
              {i < 2 && (
                <span
                  className="absolute top-1/2 -right-3 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper text-xs text-muted md:flex"
                  aria-hidden
                >
                  →
                </span>
              )}
            </li>
          ))}
        </ol>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted">
          Each step is its own transaction, signed by the person whose turn it is. Inside a step the realms call each
          other in the same transaction: realm B records its decision and calls realm A; if realm A refuses, the whole
          step is undone, including what realm B wrote.
        </p>
      </section>

      <section className="grid gap-10 md:grid-cols-[1fr_1.4fr]">
        <div>
          <Eyebrow className="mb-3">Enforced on-chain</Eyebrow>
          <h2 className="font-serif text-3xl tracking-tight md:text-4xl">The rules live in the realms, not in this website.</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            The interface only helps you build transactions. If you bypass it and call the realms directly, the same
            rules apply — every one of them is checked by gno.land when the transaction runs.
          </p>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {RULES.map(([rule, realm]) => (
            <li key={rule} className="flex items-baseline justify-between gap-6 py-4">
              <span className="text-[15px]">{rule}</span>
              <span className="shrink-0 font-mono text-xs text-muted">realm {realm}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <Eyebrow className="mb-3">New to gno.land?</Eyebrow>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-6">
            <h3 className="font-serif text-xl">1. Get a wallet</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Install{" "}
              <a href="https://adena.app" className="text-ink underline" target="_blank" rel="noreferrer">
                Adena
              </a>
              , the gno.land browser wallet. It holds your keys; this site never sees them.
            </p>
          </Card>
          <Card className="p-6">
            <h3 className="font-serif text-xl">2. Get test tokens</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Every action is a transaction that costs a little GNOT. On the {config.chainId} testnet it is free from
              the{" "}
              <a href={config.faucetUrl} className="text-ink underline" target="_blank" rel="noreferrer">
                faucet
              </a>
              .
            </p>
          </Card>
          <Card className="p-6">
            <h3 className="font-serif text-xl">3. Run a workflow</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Create one and name a verifier. They approve or reject it; once approved, you complete it. Every step
              links to its transaction.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
