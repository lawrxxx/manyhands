import { LiveCounts } from "@/components/live-counts";
import { ButtonLink, Card, Eyebrow } from "@/components/ui";
import { config, gnowebLink, realms } from "@/lib/config";

const REALMS = [
  {
    letter: "A",
    name: "Registry",
    path: realms.registry,
    role: "Holds the money",
    does: [
      "Records the milestone, its funder, grantee and reviewer",
      "Holds the grant in escrow, in its own address",
      "Pays the grantee or refunds the funder, only when B or C says so",
    ],
    refuses: "Any status change or payout that does not come from realm B or C.",
  },
  {
    letter: "B",
    name: "Verification",
    path: realms.verification,
    role: "Reviews the work",
    does: [
      "Checks the milestone exists and is waiting for review",
      "Checks the caller is the reviewer the funder named",
      "Stores the decision, then tells the registry",
    ],
    refuses: "Unknown milestones, the wrong reviewer, a second decision.",
  },
  {
    letter: "C",
    name: "Completion",
    path: realms.completion,
    role: "Releases the grant",
    does: [
      "Reads realm B's decision and realm A's status",
      "Checks the caller is the grantee",
      "Records the payout, then tells the registry to pay",
    ],
    refuses: "Anything not approved, and anything already paid.",
  },
];

const RULES = [
  ["A grant cannot be paid out before the milestone is approved.", "C"],
  ["A grant cannot be paid out twice.", "C"],
  ["Only the reviewer the funder named can approve or reject.", "B"],
  ["A rejected milestone refunds its funder, in the same transaction.", "A"],
  ["Only the grantee can claim the payout.", "C"],
  ["No user and no other realm can move escrowed funds or change a status without going through B or C.", "A"],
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
            Grant milestone payouts on gno.land, split across three separate programs. A funder locks the grant in
            escrow, a reviewer approves the work, the grantee claims the payout. No single party, and no single program,
            can release the money alone. The chain enforces every rule.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/create" className="h-11 px-5">
              Fund a milestone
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
            <h2 className="font-serif text-3xl tracking-tight md:text-4xl">Fund → review → pay out</h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            A <strong className="font-medium text-ink">realm</strong> is a program on gno.land with its own permanent
            state and its own address, like a smart contract. Here, three realms each own one step, and only realm A
            ever holds the money.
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
          other in the same transaction: realm C records the payout and calls realm A, which sends the grant. If any
          part refuses, the whole step is undone, including what the other realm wrote, and no coins move.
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
              Every action is a transaction that costs a little GNOT, and grants are paid in GNOT. On the {config.chainId} testnet it is free from
              the{" "}
              <a href={config.faucetUrl} className="text-ink underline" target="_blank" rel="noreferrer">
                faucet
              </a>
              .
            </p>
          </Card>
          <Card className="p-6">
            <h3 className="font-serif text-xl">3. Fund a milestone</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Lock a grant and name a grantee and a reviewer. The reviewer approves or rejects; once approved, the
              grantee claims it. Every step links to its transaction.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
