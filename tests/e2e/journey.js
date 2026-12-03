// End-to-end user journey: real UI, real local chain (gnodev), real txs.
//
//   APP_URL=http://localhost:3000 node tests/e2e/journey.js [--screenshots docs/screenshots]
//
// Requires: gnodev running with the manyhands packages (see docs/DEVELOPMENT.md),
// the web app built with .env.local pointing at it, and the gnokey keys
// mh-creator and mh-verifier in the local keybase.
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

(async () => {
  const creator = await addressOf("mh-creator");
  const verifier = await addressOf("mh-verifier");
  ok(creator && verifier, "test keys mh-creator and mh-verifier exist");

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

  // Connect as the creator.
  wallet.use("mh-creator");
  await page.getByRole("button", { name: "Connect wallet" }).first().click();
  await page.getByText(creator.slice(0, 8)).first().waitFor();
  ok(true, "wallet connects and shows the address");

  // Create a workflow assigned to the verifier.
  await page.goto(`${APP}/create`);
  await page.getByRole("button", { name: "Create on-chain" }).click();
  ok(await page.getByText("At least 3 characters.").isVisible(), "client-side hints show for an empty form");
  await page.getByLabel("Title").fill("Approve Q3 vendor contract");
  await page.getByLabel(/Short description/).fill("Legal and finance sign-off before the contract is countersigned.");
  await page.getByLabel("Verifier address").fill(verifier);
  await shot(page, "02-create");
  await page.getByRole("button", { name: "Create on-chain" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });
  const id = Number(page.url().split("/").pop());
  await page.getByRole("heading", { name: "Approve Q3 vendor contract" }).waitFor();
  ok((await page.getByText("Awaiting verification").count()) > 0, `workflow ${id} created on-chain, awaiting verification`);

  // Realm C refuses completion before approval (sent anyway, rejected on-chain).
  const completion = page.locator("div", { has: page.getByRole("heading", { name: "Completion" }) }).last();
  await completion.getByRole("button", { name: "Send it anyway" }).click();
  await completion.getByText("Rejected by the realm").waitFor({ timeout: 60_000 });
  ok(
    await completion.getByText(/has not been approved by the verification realm/).isVisible(),
    "completing before approval is rejected by realm C with its own message",
  );
  await page.getByText(/^[A-Za-z0-9+/]{8}…/).first().waitFor({ timeout: 30_000 });
  await shot(page, "03-rejected-before-approval");

  // The creator is not the verifier: realm B refuses.
  const verification = page.locator("div", { has: page.getByRole("heading", { name: "Verification" }) }).last();
  await verification.getByRole("button", { name: "Send it anyway" }).click();
  await verification.getByText(/unauthorized: only the assigned verifier/).waitFor({ timeout: 60_000 });
  ok(true, "a non-verifier's approval is rejected by realm B");

  // Wallet rejection is reported as such.
  wallet.use("mh-verifier");
  await page.reload();
  wallet.reject = true;
  const verification2 = page.locator("div", { has: page.getByRole("heading", { name: "Verification" }) }).last();
  await verification2.getByRole("button", { name: "Approve" }).click();
  await verification2.getByText("Request declined").waitFor();
  ok(true, "declining in the wallet shows 'Request declined' and nothing is sent");

  // The verifier approves through realm B.
  await verification2.getByLabel(/Note/).fill("Terms reviewed, OK to proceed.");
  await verification2.getByRole("button", { name: "Approve" }).click();
  // Once confirmed, the stage re-renders from chain state: the decision and its tx.
  await page.getByText("Approved by the assigned verifier.").waitFor({ timeout: 60_000 });
  await page.getByText("“Terms reviewed, OK to proceed.”").waitFor();
  ok(true, "verifier approves; realm B records it and realm A moves the status");
  await shot(page, "04-approved");

  // Back as the creator: complete through realm C.
  wallet.use("mh-creator");
  await page.reload();
  await page.getByRole("button", { name: "Complete workflow" }).click();
  await page.getByText("Completed. This cannot happen twice.").waitFor({ timeout: 60_000 });
  ok((await page.getByText("Completed", { exact: true }).count()) > 0, "creator completes; status is completed on-chain");
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 3, null, { timeout: 30_000 });
  ok(true, "all three stages link to their transaction hash");
  await shot(page, "05-completed");

  // A second workflow, rejected by the verifier.
  await page.goto(`${APP}/create`);
  await page.getByLabel("Title").fill("Onboard new logistics vendor");
  await page.getByLabel("Verifier address").fill(verifier);
  await page.getByRole("button", { name: "Create on-chain" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });
  wallet.use("mh-verifier");
  await page.reload();
  await page.getByLabel(/Note/).fill("Missing insurance certificate.");
  await page.getByRole("button", { name: "Reject" }).click();
  await page.getByText("Rejected by the assigned verifier.").waitFor({ timeout: 60_000 });
  ok(true, "verifier rejects a second workflow");

  // A third one left pending, for the queues.
  wallet.use("mh-creator");
  await page.goto(`${APP}/create`);
  await page.getByLabel("Title").fill("Publish annual impact report");
  await page.getByLabel(/Short description/).fill("Final review of figures before publication.");
  await page.getByLabel("Verifier address").fill(verifier);
  await page.getByRole("button", { name: "Create on-chain" }).click();
  await page.waitForURL(/\/workflows\/\d+$/, { timeout: 60_000 });

  // Verify queue as the verifier.
  wallet.use("mh-verifier");
  await page.goto(`${APP}/verify`);
  await page.getByText("Publish annual impact report").waitFor();
  ok(true, "verify queue lists the pending workflow assigned to the verifier");
  await shot(page, "06-verify-queue");

  // Dashboard and activity reflect chain state.
  await page.goto(`${APP}/dashboard`);
  await page.getByText("Approve Q3 vendor contract").first().waitFor();
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/tx?hash="]').length >= 3, null, { timeout: 30_000 });
  ok(true, "dashboard shows workflows and activity with tx references");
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
  await m.getByRole("heading", { name: "Approve Q3 vendor contract" }).waitFor();
  if (SHOTS) await m.screenshot({ path: path.join(SHOTS, "09-mobile-detail.png"), fullPage: true });
  ok(true, "workflow page renders on mobile");

  ok(errors.length === 0, `no uncaught page errors${errors.length ? ": " + errors.join("; ") : ""}`);
  await browser.close();
  console.log("\nall journey checks passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
