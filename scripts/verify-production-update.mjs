// Keep one isolated mobile context alive across a real production deployment.
// Uses the existing Playwright phone; never reads an existing browser profile.
import { chromium, expect } from "@playwright/test";
import config from "../playwright.config.ts";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const origin = "https://jednakula.progtest.pl";
const output = resolve(process.argv[2] || "release/production-update-check");
const signal = resolve(output, "deployment-verified.signal");
await mkdir(output, { recursive: true });
try {
  await access(signal);
  throw new Error("Use a fresh output directory for each deployment.");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const { defaultBrowserType: _browserType, ...phone } = config.projects[0].use;
const browser = await chromium.launch();
const context = await browser.newContext(phone);
await context.tracing.start({ screenshots: true, snapshots: true });
await context.addInitScript(() =>
  localStorage.setItem("jedna-kula-analytics-consent", "off"),
);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const evidence = {
  origin,
  project: config.projects[0].name,
  startedAt: new Date().toISOString(),
  syntheticDataOnly: true,
};
async function state() {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("jedna-kula", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("state", "readonly");
          const get = tx.objectStore("state").get("local");
          get.onsuccess = () => resolve(get.result);
          get.onerror = () => reject(get.error);
          tx.oncomplete = () => db.close();
        };
      }),
  );
}
const throwButton = () =>
  page.getByRole("button", { name: "0–30 cm +3 pkt", exact: true });
async function begin() {
  await page.goto(origin + "/training/point-basic");
  await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
  await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
}
try {
  await begin();
  for (let shot = 1; shot <= 6; shot++) {
    await expect(
      page.getByText(`Rzut ${shot} / 6`, { exact: true }),
    ).toBeVisible();
    await throwButton().click();
  }
  await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  await expect(
    page.getByText("ZAPISANY TRENING", { exact: true }),
  ).toBeVisible();
  await begin();
  await throwButton().click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const before = await state();
  assert.equal(before.sessions.length, 1);
  assert.equal(before.sessions[0].score, 18);
  assert.equal(before.draft.results.length, 1);
  evidence.oldEntry = await page
    .locator("script[type=module]")
    .getAttribute("src");
  evidence.before = before;
  await writeFile(
    resolve(output, "before.json"),
    JSON.stringify(evidence, null, 2),
  );
  await page.screenshot({
    path: resolve(output, "before.png"),
    fullPage: true,
  });
  console.log(
    "READY_FOR_DEPLOY: old production PWA has 1 saved training and a 1/6 draft.",
  );
  const deadline = Date.now() + 15 * 60_000;
  while (true) {
    try {
      await access(signal);
      break;
    } catch {
      /* Wait for upload and HTTPS verification. */
    }
    if (Date.now() > deadline)
      throw new Error(
        "Deployment signal timed out; old context was preserved until timeout.",
      );
    await new Promise((done) => setTimeout(done, 1000));
  }
  await page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistration()).update(),
  );
  await expect
    .poll(
      () =>
        page.evaluate(
          async () =>
            !!(await navigator.serviceWorker.getRegistration())?.waiting,
        ),
      { timeout: 60_000 },
    )
    .toBe(true);
  evidence.newWorkerWaits = true;
  await page.reload();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  assert.deepEqual(await state(), before);
  await expect(
    page.getByRole("button", { name: "Odśwież aplikację", exact: true }),
  ).toHaveCount(0);
  evidence.draftProtectedWhileUpdateWaits = true;
  for (let shot = 2; shot <= 6; shot++) {
    await expect(
      page.getByText(`Rzut ${shot} / 6`, { exact: true }),
    ).toBeVisible();
    await throwButton().click();
  }
  await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  await expect(
    page.getByText("ZAPISANY TRENING", { exact: true }),
  ).toBeVisible();
  const committed = await state();
  assert.equal(committed.sessions.length, 2);
  await page
    .getByRole("button", { name: "Odśwież aplikację", exact: true })
    .click();
  await expect
    .poll(() => page.locator("script[type=module]").getAttribute("src"), {
      timeout: 30_000,
    })
    .not.toBe(evidence.oldEntry);
  await page.goto(origin + "/history");
  await expect(
    page.getByRole("heading", { name: "Historia treningów", exact: true }),
  ).toBeVisible();
  evidence.newEntry = await page
    .locator("script[type=module]")
    .getAttribute("src");
  assert.deepEqual(await state(), committed);
  evidence.exactStatePreservedAfterUpdate = true;
  assert.deepEqual(
    committed.sessions.find((session) => session.id === before.sessions[0].id),
    before.sessions[0],
  );
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("link", { name: /Puenta podstawowa/ }),
  ).toHaveCount(2);
  assert.deepEqual(await state(), committed);
  await page.screenshot({
    path: resolve(output, "after-offline.png"),
    fullPage: true,
  });
  evidence.historyAvailableOffline = true;
  await context.setOffline(false);
  // A new training created by the new build must also persist and receive a revision.
  await begin();
  await throwButton().click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  const after = await state();
  assert.deepEqual(after.sessions, committed.sessions);
  await page.reload();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  assert.deepEqual(await state(), after);
  evidence.newBuildCanPersistDraft = true;
  evidence.after = after;
  evidence.pageErrors = errors;
  assert.deepEqual(errors, []);
  evidence.passed = true;
  evidence.finishedAt = new Date().toISOString();
  await writeFile(
    resolve(output, "result.json"),
    JSON.stringify(evidence, null, 2),
  );
  console.log(
    "PASS: production update preserved old history, 1/6 draft, both saved trainings and offline history; new saves work.",
  );
} catch (error) {
  evidence.passed = false;
  evidence.failure = error.stack;
  await writeFile(
    resolve(output, "result.json"),
    JSON.stringify(evidence, null, 2),
  );
  await page
    .screenshot({ path: resolve(output, "failure.png"), fullPage: true })
    .catch(() => undefined);
  throw error;
} finally {
  await context.tracing.stop({ path: resolve(output, "trace.zip") });
  await browser.close();
}
