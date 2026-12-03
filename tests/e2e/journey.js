// End-to-end user journey: real UI, real local chain (gnodev), real txs.
//
//   APP_URL=http://localhost:3000 node tests/e2e/journey.js [--screenshots docs/screenshots]
//
// Requires: gnodev running with the manyhands packages (see docs/DEVELOPMENT.md),
// the web app built with .env.local pointing at it, and the gnokey keys
// mh-creator (funder), mh-verifier (reviewer) and mh-outsider (grantee) in
// the local keybase, each with funds on the local chain.
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
const { installWalletShim, addressOf } = require("./wallet-shim");

const APP = process.env.APP_URL || "http://localhost:3000";
const CHAIN_ID = process.env.CHAIN_ID || "dev";
const REMOTE = process.env.GNO_REMOTE || "http://127.0.0.1:26657";
const shotsArg = process.argv.indexOf("--screenshots");
const SHOTS = shotsArg > 0 ? path.resolve(process.argv[shotsArg + 1]) : null;

let step = 0;
function ok(cond, msg) {
  step++;
  if (!cond) {
    console.error(`✗ ${step}. ${msg}`);
    process.exit(1);
  }
  console.log(`✓ ${step}. ${msg}`);
}

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

/** Fills in and submits the fund form. Expects to be on /create, connected. */
async function fund(page, { title, description = "", grantee, amount, reviewer }) {
  await page.getByLabel("Milestone", { exact: true }).fill(title);
  if (description) await page.getByLabel(/Short description/).fill(description);
  await page.getByLabel("Grantee", { exact: true }).fill(grantee);
  await page.getByLabel("Grant", { exact: true }).fill(amount);
  await page.getByLabel("Reviewer address").fill(reviewer);
}

(async () => {
  const funder = await addressOf("mh-creator");
  const reviewer = await addressOf("mh-verifier");
  const grantee = await addressOf("mh-outsider");
  ok(funder && reviewer && grantee, "test keys for funder, reviewer and grantee exist");

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const wallet = await installWalletShim(page, { chainId: CHAIN_ID, remote: REMOTE });

  // Landing page reads live counts from the registry realm.
  await page.goto(APP);
  await page.getByText("on-chain", { exact: true }).waitFor();
  ok(await page.getByRole("heading", { name: /Independent realms/ }).isVisible(), "landing page renders with live data");
  await shot(page, "01-landing");

  // Connect as the funder.
  wallet.use("mh-creator");
  await page.getByRole("button", { name: "Connect wallet" }).first().click();
  await page.getByText(funder.slice(0, 8)).first().waitFor();
  ok(true, "wallet connects and shows the address");

  // Fund a 5 GNOT milestone for the grantee, reviewed by the reviewer.
  await page.goto(`${APP}/create`);
  await page.getByRole("button", { name: "Lock grant" }).click();
  ok(await page.getByText("At least 3 characters.").isVisible(), "client-side hints show for an empty form");
  await fund(page, {
    title: "Milestone 1: testnet launch",
    description: "Deploy the indexer to testnet and publish the setup guide.",
    grantee,
    amount: "5",
    reviewer,
  });
  await shot(page, "02-create");
  await page.getByRole("button", { name: "Lock 5 GNOT" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });
  const id = Number(page.url().split("/").pop());
  await page.getByRole("heading", { name: "Milestone 1: testnet launch" }).waitFor();
  ok((await page.getByText("Awaiting review").count()) > 0, `milestone ${id} funded on-chain, awaiting review`);
  ok(await page.getByText("held in escrow by realm A").isVisible(), "the 5 GNOT grant is shown held in escrow by realm A");

  // Realm C refuses to pay out before approval (sent anyway, rejected by the realm).
  const completion = page.locator("div", { has: page.getByRole("heading", { name: "Completion" }) }).last();
  await completion.getByRole("button", { name: "Send it anyway" }).click();
  await completion.getByText("Rejected by the realm").waitFor({ timeout: 60_000 });
  ok(
    await completion.getByText(/has not been approved by the verification realm/).isVisible(),
    "paying out before approval is rejected by realm C with its own message",
  );
  await page.getByText(/^[A-Za-z0-9+/]{8}…/).first().waitFor({ timeout: 30_000 });
  await shot(page, "03-rejected-before-approval");

  // The funder is not the reviewer: realm B refuses.
  const verification = page.locator("div", { has: page.getByRole("heading", { name: "Verification" }) }).last();
  await verification.getByRole("button", { name: "Send it anyway" }).click();
  await verification.getByText(/unauthorized: only the assigned reviewer/).waitFor({ timeout: 60_000 });
  ok(true, "a non-reviewer's approval is rejected by realm B");

  // Wallet rejection is reported as such.
  wallet.use("mh-verifier");
  await page.reload();
  wallet.reject = true;
  const verification2 = page.locator("div", { has: page.getByRole("heading", { name: "Verification" }) }).last();
  await verification2.getByRole("button", { name: "Approve" }).click();
  await verification2.getByText("Request declined").waitFor();
  ok(true, "declining in the wallet shows 'Request declined' and nothing is sent");

  // The reviewer approves through realm B.
  await verification2.getByLabel(/Note/).fill("Indexer is live and the guide works.");
  await verification2.getByRole("button", { name: "Approve" }).click();
  await page.getByText("Approved by the assigned reviewer.").waitFor({ timeout: 60_000 });
  await page.getByText("“Indexer is live and the guide works.”").waitFor();
  ok(true, "reviewer approves; realm B records it and realm A moves the status");
  await shot(page, "04-approved");

  // The funder cannot claim the grant: realm C refuses anyone but the grantee.
  wallet.use("mh-creator");
  await page.reload();
  const completion2 = page.locator("div", { has: page.getByRole("heading", { name: "Completion" }) }).last();
  await completion2.getByRole("button", { name: "Send it anyway" }).click();
  await completion2.getByText(/only the grantee can complete this milestone/).waitFor({ timeout: 60_000 });
  ok(true, "the funder trying to claim is rejected by realm C");

  // The grantee claims through realm C; realm A pays them.
  wallet.use("mh-outsider");
  await page.reload();
  await page.getByRole("button", { name: "Claim 5 GNOT" }).click();
  await page.getByText("Paid out. This cannot happen twice.").waitFor({ timeout: 60_000 });
  await page.getByText("paid to the grantee").waitFor();
  ok((await page.getByText("Paid out", { exact: true }).count()) > 0, "grantee claims; status is paid out on-chain");
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 3, null, { timeout: 30_000 });
  ok(true, "all three stages link to their transaction hash");
  await shot(page, "05-completed");

  // A second milestone, rejected by the reviewer: the funder is refunded.
  wallet.use("mh-creator");
  await page.goto(`${APP}/create`);
  await fund(page, { title: "Milestone 2: security audit", grantee, amount: "2", reviewer });
  await page.getByRole("button", { name: "Lock 2 GNOT" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });
  wallet.use("mh-verifier");
  await page.reload();
  await page.getByLabel(/Note/).fill("Audit report is missing.");
  await page.getByRole("button", { name: "Reject" }).click();
  await page.getByText("Rejected by the assigned reviewer.").waitFor({ timeout: 60_000 });
  await page.getByText("refunded to the funder").first().waitFor();
  ok(true, "reviewer rejects a second milestone and the funder is refunded");

  // A third one left pending, for the queues.
  wallet.use("mh-creator");
  await page.goto(`${APP}/create`);
  await fund(page, {
    title: "Milestone 3: mainnet release",
    description: "Tagged release and migration notes.",
    grantee,
    amount: "8",
    reviewer,
  });
  await page.getByRole("button", { name: "Lock 8 GNOT" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });

  // Review queue as the reviewer.
  wallet.use("mh-verifier");
  await page.goto(`${APP}/verify`);
  await page.getByText("Milestone 3: mainnet release").waitFor();
  ok(true, "review queue lists the pending milestone assigned to the reviewer");
  await shot(page, "06-verify-queue");

  // Dashboard and activity reflect chain state, including the escrow.
  await page.goto(`${APP}/dashboard`);
  await page.getByText("Milestone 1: testnet launch").first().waitFor();
  await page.getByText(/Every escrowed grant is backed/).waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 3, null, { timeout: 30_000 });
  ok(true, "dashboard shows milestones, a fully backed escrow and activity with tx references");
  await shot(page, "07-dashboard");

  await page.goto(`${APP}/activity`);
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 6, null, { timeout: 30_000 });
  ok(true, "activity history links every action to its transaction");
  await shot(page, "08-activity");

  // A tx link resolves on the node to a successful transaction.
  const href = await page.locator('a[href*="/tx?hash="]').first().getAttribute("href");
  const tx = await (await fetch(href)).json();
  ok(tx.result && tx.result.tx_result.ResponseBase.Error === null, "tx reference resolves on the RPC node");

  // Mobile layout.
  const mobile = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
  const m = await mobile.newPage();
  await installWalletShim(m, { chainId: CHAIN_ID, remote: REMOTE });
  await m.goto(`${APP}/workflows/${id}`);
  await m.getByRole("heading", { name: "Milestone 1: testnet launch" }).waitFor();
  if (SHOTS) await m.screenshot({ path: path.join(SHOTS, "09-mobile-detail.png"), fullPage: true });
  ok(true, "milestone page renders on mobile");

  ok(errors.length === 0, `no uncaught page errors${errors.length ? ": " + errors.join("; ") : ""}`);
  await browser.close();
  console.log("\nall journey checks passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
