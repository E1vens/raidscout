// End-to-end check of a fresh instance: officer sets up a clan, records a kill with attendance,
// a player claims a character and checks in with the officer's code.
//
//   BASE_URL=http://127.0.0.1:5173 node selfhost/e2e/checkin.e2e.cjs
//
// Needs Playwright (require('playwright')) and an EMPTY database: it signs up
// officer+<run>@clan.test / player+<run>@clan.test, so it can be re-run.
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://127.0.0.1:5173";
const RUN = Date.now().toString(36);
const PASS = "Test12345!";
const officerEmail = `officer+${RUN}@clan.test`;
const playerEmail = `player+${RUN}@clan.test`;
const SERVER = `E2E Clan ${RUN}`;

function step(msg) { console.log(`• ${msg}`); }

async function signUp(page, email) {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  await page.locator("input[type=email]").first().fill(email);
  const pw = page.locator("input[type=password]");
  for (let i = 0; i < (await pw.count()); i++) await pw.nth(i).fill(PASS);
  // The SaaS landing page asks to accept its terms; the self-hosted sign-in page has no checkbox.
  const terms = page.locator("input[type=checkbox]");
  if (await terms.count()) await terms.first().check();
  await page.locator("form button[type=submit]").first().click();
  await page.getByText("Claim your existing profile").waitFor({ timeout: 15000 });
}

async function scrollToCards(page) {
  await page.mouse.move(700, 600);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 600);
}

(async () => {
  const browser = await chromium.launch();
  const officer = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const player = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  try {
    step(`officer signs up (${officerEmail}) and creates "${SERVER}"`);
    await signUp(officer, officerEmail);
    await officer.getByText("Custom (no seed)").click();
    await officer.getByPlaceholder("Server name...").fill(SERVER);
    await officer.getByPlaceholder("Default guild name (required)...").fill("MyClan");
    await officer.getByRole("button", { name: "Create Server" }).click();
    await officer.getByText("Bosses / Activities").first().waitFor({ timeout: 15000 });

    step("officer adds members Archer, Tank, Nuker");
    await officer.goto(BASE + "/members", { waitUntil: "networkidle" });
    await officer.getByRole("button", { name: "Bulk" }).click();
    await officer.locator("textarea").first().fill("Archer\nTank\nNuker");
    await officer.getByRole("button", { name: "Add 3 Members" }).click();
    await officer.getByText("3 members added").waitFor({ timeout: 10000 });

    step("officer adds boss Queen Ant (50 points)");
    await officer.goto(BASE + "/", { waitUntil: "networkidle" });
    await officer.getByRole("button", { name: "Add Boss" }).click();
    await officer.locator("label", { hasText: "Name *" }).locator("xpath=following::input[1]").fill("Queen Ant");
    await officer.locator("label", { hasText: "Respawn Time" }).locator("xpath=following::select[1]").selectOption({ index: 24 });
    await officer.locator("label", { hasText: "Points" }).locator("xpath=following::input[1]").fill("50");
    await officer.getByRole("button", { name: "Add Boss" }).last().click();
    await officer.waitForTimeout(2500);

    step("officer marks the kill with Archer and Tank present");
    await officer.reload({ waitUntil: "networkidle" });
    await officer.waitForTimeout(1500);
    await scrollToCards(officer);
    await officer.getByText("Mark Dead", { exact: true }).first().click();
    await officer.getByRole("button", { name: "Confirm Death & Add Attendance" }).click();
    for (const n of ["Archer", "Tank"]) await officer.getByRole("button", { name: n, exact: true }).click();
    await officer.getByRole("button", { name: "Confirm and Save Attendance (2)" }).click();
    await officer.waitForTimeout(2500);

    step(`player signs up (${playerEmail}) and claims Nuker`);
    await signUp(player, playerEmail);
    await player.getByText("Claim your existing profile").click();
    await player.getByPlaceholder("Search your server...").fill(SERVER);
    await player.getByPlaceholder("Search your server...").press("Enter");
    await player.getByText(SERVER).first().click();
    await player.getByPlaceholder("Your in-game name...").fill("Nuker");
    await player.getByRole("button", { name: "Submit Claim" }).click();
    await player.getByText(/Claim submitted/).waitFor({ timeout: 10000 });

    step("officer accepts the claim");
    await officer.goto(BASE + "/", { waitUntil: "networkidle" });
    await officer.getByText("Claims", { exact: true }).first().click();
    await officer.getByRole("button", { name: "Accept" }).first().click();
    await officer.waitForTimeout(2000);

    step("officer opens a check-in code");
    await officer.goto(BASE + "/", { waitUntil: "networkidle" });
    await officer.waitForTimeout(1500);
    await scrollToCards(officer);
    await officer.getByText("Check-in", { exact: true }).first().click();
    await officer.getByRole("button", { name: "Open check-in" }).click();
    const code = (await officer.getByTestId("checkin-code").innerText()).trim();
    step(`code is ${code}`);

    step("player enters a wrong code, then the right one");
    await player.goto(BASE + "/checkin", { waitUntil: "networkidle" });
    await player.waitForTimeout(1500);
    const input = player.getByLabel("Check-in code");
    await input.fill("ZZZZZZ");
    await player.getByRole("button", { name: "Check in", exact: true }).click();
    await player.getByText("This code is wrong").waitFor({ timeout: 10000 });
    await input.fill(code);
    await player.getByRole("button", { name: "Check in", exact: true }).click();
    await player.getByText(/Nuker.*is on the attendance for.*Queen Ant/).waitFor({ timeout: 10000 });

    step("officer panel shows Nuker as checked in by code");
    await officer.getByText("by code", { exact: true }).first().waitFor({ timeout: 10000 });

    step("leaderboard gives Nuker 50 points");
    await officer.goto(BASE + "/leaderboard", { waitUntil: "networkidle" });
    await officer.waitForTimeout(2000);
    const rows = await officer.locator("text=Nuker").locator("xpath=ancestor::div[1]").innerText();
    if (!/50pt/.test(rows)) throw new Error(`leaderboard row for Nuker: ${rows}`);

    console.log("\nPASS");
  } catch (e) {
    await officer.screenshot({ path: "e2e-officer-fail.png" }).catch(() => {});
    await player.screenshot({ path: "e2e-player-fail.png" }).catch(() => {});
    console.error("\nFAIL:", e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
