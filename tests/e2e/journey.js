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

/** Walks the 3-step fund form up to the confirm step. Expects /create, connected. */
async function fund(page, { title, description = "", grantee, amount, reviewer }) {
  await page.getByLabel("Milestone title").fill(title);
  if (description) await page.getByLabel(/What needs to be delivered/).fill(description);
  await page.getByLabel("Grant amount").fill(amount);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Grantee", { exact: true }).fill(grantee);
  await page.getByLabel("Reviewer address").fill(reviewer);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("You deposit", { exact: true }).waitFor();
}

/** Ticks the confirmation and deposits. */
async function deposit(page) {
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Deposit and create grant" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });
}

/** Opens the developer details and sends a forbidden call. */
async function sendForbidden(page) {
  const dev = page.locator("details", { hasText: "Developer details" });
  if (!(await dev.getAttribute("open"))) await dev.locator("summary").click();
  await dev.getByRole("button", { name: "Send it anyway" }).click();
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
  await page.getByText("live", { exact: true }).waitFor();
  ok(
    await page.getByRole("heading", { name: "Fund the work. Verify the progress. Release the payment." }).isVisible(),
    "landing page renders with live data",
  );
  await shot(page, "01-landing");

  // Connect as the funder.
  wallet.use("mh-creator");
  await page.getByRole("button", { name: "Connect wallet" }).first().click();
  await page.getByText(funder.slice(0, 8)).first().waitFor();
  ok(true, "wallet connects and shows the address");

  // Fund a 5 GNOT milestone for the grantee, reviewed by the reviewer.
  await page.goto(`${APP}/create`);
  await page.getByRole("button", { name: "Continue" }).click();
  ok(await page.getByText("At least 3 characters.").isVisible(), "client-side hints show for an empty step");
  await fund(page, {
    title: "Milestone 1: testnet launch",
    description: "Deploy the indexer to testnet and publish the setup guide.",
    grantee,
    amount: "5",
    reviewer,
  });
  ok(await page.getByText("5 GNOT", { exact: true }).first().isVisible(), "confirm step shows the amount before paying");
  await page.getByRole("button", { name: "Deposit and create grant" }).click();
  ok(await page.getByText("Please confirm before depositing.").isVisible(), "deposit needs an explicit confirmation");
  await shot(page, "02-create");
  await deposit(page);
  const id = Number(page.url().split("/").pop());
  await page.getByRole("heading", { name: "Milestone 1: testnet launch" }).waitFor();
  ok((await page.getByText("Awaiting review").count()) > 0, `milestone ${id} funded on-chain, awaiting review`);
  ok(await page.getByText("Held safely", { exact: true }).isVisible(), "the 5 GNOT grant is shown held safely");
  ok(
    (await page.getByRole("button", { name: /Approve work|Claim/ }).count()) === 0,
    "the funder is offered no review or claim action",
  );
  await page.getByText("Waiting for the reviewer", { exact: true }).waitFor();

  // The funder is not the reviewer: realm B refuses (testing aid in developer details).
  await sendForbidden(page);
  await page.getByText("The network refused this action").waitFor({ timeout: 60_000 });
  ok(
    await page.getByText("This action is only available to the assigned reviewer.").isVisible(),
    "a non-reviewer's approval is refused by realm B, explained in plain language",
  );
  await page.getByText(/unauthorized: only the assigned reviewer/).waitFor({ state: "attached" });
  await shot(page, "03-rejected-before-approval");

  // Wallet rejection is reported as such.
  wallet.use("mh-verifier");
  await page.reload();
  wallet.reject = true;
  await page.getByRole("button", { name: "Approve work" }).click();
  await page.getByRole("button", { name: "Yes, approve" }).click();
  await page.getByText("You cancelled the request in your wallet").waitFor();
  ok(true, "declining in the wallet is reported and nothing is sent");

  // The reviewer approves through realm B.
  await page.getByLabel(/Note to the funder/).fill("Indexer is live and the guide works.");
  await page.getByRole("button", { name: "Approve work" }).click();
  await page.getByRole("button", { name: "Yes, approve" }).click();
  await page.getByText(/Confirmed\. Work approved/).waitFor({ timeout: 60_000 });
  await page.getByText("Approved — waiting for the grantee to claim").waitFor({ timeout: 30_000 });
  await page.getByText("Reviewer's note: “Indexer is live and the guide works.”").waitFor();
  ok(true, "reviewer approves only after confirming; success shown after the chain confirms");
  await shot(page, "04-approved");

  // The funder cannot claim the grant: realm C refuses anyone but the grantee.
  wallet.use("mh-creator");
  await page.reload();
  ok((await page.getByRole("button", { name: /^Claim/ }).count()) === 0, "the funder is not offered the claim");
  await sendForbidden(page);
  await page.getByText("Only the grantee named on this milestone can claim the payment.").waitFor({ timeout: 60_000 });
  ok(true, "the funder trying to claim is refused by realm C");

  // The grantee claims through realm C; realm A pays them.
  wallet.use("mh-outsider");
  await page.reload();
  await page.getByRole("button", { name: "Claim 5 GNOT" }).click();
  await page.getByText("has been paid to your wallet").waitFor({ timeout: 60_000 });
  await page.getByText("Paid to the grantee", { exact: true }).waitFor();
  ok((await page.getByText("Paid out", { exact: true }).count()) > 0, "grantee claims; status is paid out on-chain");
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 4, null, { timeout: 30_000 });
  ok(true, "funding, review and payment each have a payment reference");
  await shot(page, "05-completed");

  // A second milestone, rejected by the reviewer: the funder is refunded.
  wallet.use("mh-creator");
  await page.goto(`${APP}/create`);
  await fund(page, { title: "Milestone 2: security audit", grantee, amount: "2", reviewer });
  await deposit(page);
  wallet.use("mh-verifier");
  await page.reload();
  await page.getByLabel(/Note to the funder/).fill("Audit report is missing.");
  await page.getByRole("button", { name: "Reject work" }).click();
  await page.getByRole("button", { name: "Yes, reject and refund" }).click();
  await page.getByText("Rejected and refunded").waitFor({ timeout: 60_000 });
  await page.getByText("Refunded to the funder").first().waitFor();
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
  await deposit(page);

  // Review queue as the reviewer.
  wallet.use("mh-verifier");
  await page.goto(`${APP}/verify`);
  await page.getByText("Milestone 3: mainnet release").waitFor();
  ok(true, "review queue lists the pending milestone assigned to the reviewer");
  await shot(page, "06-verify-queue");

  // Dashboard and activity reflect chain state, including the escrow.
  await page.goto(`${APP}/dashboard`);
  await page.getByText("Milestone 1: testnet launch").first().waitFor();
  await page.getByText(/Fully backed/).waitFor({ timeout: 30_000 });
  ok(
    (await page.getByText("15 GNOT").count()) > 0 && (await page.getByText("8 GNOT").count()) > 0,
    "dashboard separates deposited (15), still held (8), paid out and refunded",
  );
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
