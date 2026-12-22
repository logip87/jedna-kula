import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";
import { cleanState } from "../../support/data";

test("@showcase beta: startup failure offers a raw private backup and contact without deleting data", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
  const corrupt = {
    ...cleanState(),
    sessions: [{ id: "broken", score: "invalid" }],
  };
  await replaceStoredState(page, corrupt);
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "Zapisane dane są uszkodzone",
  );
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Pobierz surową kopię danych", exact: true })
    .click();
  const download = await downloading;
  const recovered = JSON.parse(
    await readFile((await download.path())!, "utf8"),
  );
  expect(recovered).toMatchObject({
    format: "jedna-kula-recovery",
    data: corrupt,
  });
  expect(await readStoredState(page)).toEqual(corrupt);
  await expect(
    page.getByRole("link", { name: /Napisz do pomocy/ }),
  ).toHaveAttribute("href", "mailto:p.logasz@gmail.com");
});

test("@showcase beta: feedback draft requires opt-in, survives navigation and can be removed", async ({
  page,
}) => {
  await page.goto("/feedback");
  const message = "Mój niewysłany opis problemu z treningiem.";
  const remember = page.getByRole("checkbox", {
    name: "Zachowaj szkic zgłoszenia na tym urządzeniu",
  });
  await expect(remember).not.toBeChecked();
  await page.getByLabel("Twoje zgłoszenie").fill(message);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("jedna-kula-feedback-draft"),
    ),
  ).toBeNull();
  await page
    .getByLabel("Twój e-mail (opcjonalnie)")
    .fill("tester@example.test");
  await remember.check();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("jedna-kula-feedback-draft") || "null",
          )?.message,
      ),
    )
    .toBe(message);
  await page.goto("/more");
  await page.goto("/feedback");
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  await expect(page.getByLabel("Twój e-mail (opcjonalnie)")).toHaveValue(
    "tester@example.test",
  );
  await page.reload();
  await expect(remember).toBeChecked();
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  await remember.uncheck();
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("jedna-kula-feedback-draft")),
    )
    .toBeNull();
  await page.getByRole("link", { name: "← Więcej", exact: true }).click();
  await page.goto("/feedback");
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue("");
});

test("@showcase beta: feedback times out, preserves the draft and can be retried", async ({
  page,
}) => {
  await page.clock.install();
  let posted = false;
  let retry = false;
  await page.route("**/api/feedback.php", async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({ json: { csrf: "test-token" } });
    else {
      posted = true;
      if (retry) await route.fulfill({ json: { ok: true } });
    }
  });
  await page.goto("/feedback");
  const message = "Opis problemu zachowany po przekroczeniu czasu.";
  await page.getByLabel("Twoje zgłoszenie").fill(message);
  await page
    .getByRole("checkbox", {
      name: "Zachowaj szkic zgłoszenia na tym urządzeniu",
    })
    .check();
  await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect.poll(() => posted).toBe(true);
  await page.clock.fastForward(15_001);
  await expect(page.getByRole("alert")).toContainText("15 sekund");
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  await expect(
    page.getByRole("button", { name: "Wyślij", exact: true }),
  ).toBeEnabled();
  retry = true;
  await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Dziękujemy za zgłoszenie!" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("jedna-kula-feedback-draft")),
    )
    .toBeNull();
});
