import { expect, test } from "@playwright/test";
import { emptyState } from "../../../src/domain";
import { drills } from "../../../src/data";
import { makePlan } from "../../../src/domain";
import { auditNow, trainingSeries } from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("jedna-kula-analytics-consent", "off"),
  );
  await page.clock.install({ time: auditNow });
});

test("@showcase timed training saves one result and counts completed stages rather than seed throws", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
  const s = trainingSeries(101, {
    mode: "point",
    distance: 6,
    attempts: 20,
    hits: 10,
  });
  const draft = {
    ...s,
    completedAt: undefined,
    drillId: "complete",
    timedPhase: 3,
    mentalExerciseDone: true,
    plan: makePlan(
      drills.find((d) => d.id === "complete")!,
      6,
      12,
      false,
    ),
  };
  await replaceStoredState(page, { ...emptyState, draft });
  await page.goto("/summary");
  await expect(
    page.getByText(/^Trening na czas ma zmienną liczbę rzutów/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Zapisz wynik", exact: true })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
  await expect(
    page.getByText("ZAPISANY TRENING", { exact: true }),
  ).toBeVisible();
  await page.reload();
  const saved = await readStoredState(page);
  expect(saved.sessions).toHaveLength(1);
  expect(saved.sessions[0].results).toEqual(draft.results);
  expect(
    saved.coaching?.xpEvents?.filter((e) => e.kind === "session"),
  ).toHaveLength(1);
  await page.goto("/history");
  await expect(
    page.getByRole("link", { name: /Trening kompletny 30 min/ }),
  ).toContainText("UKOŃCZONE ETAPY");
  await expect(page.getByText(/NIEPEŁNA SERIA/)).toHaveCount(0);
  await page.goto("/progress");
  await expect(
    page.locator(".metric").filter({ hasText: "Pełnych treningów" }),
  ).toContainText("1");
});

test("@showcase timed precision shooting resumes, reaches 100 points and saves once", async ({
  page,
}) => {
  await page.goto("/adventure/precision");
  await page
    .getByRole("checkbox", { name: "Ćwicz z limitem 15 minut", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Rozpocznij serię 20 strzałów", exact: true })
    .click();
  for (let i = 0; i < 20; i++) {
    await page
      .getByRole("button", { name: "Gotowy do strzału", exact: true })
      .click();
    if (i === 0) {
      await expect(
        page.getByRole("button", { name: "Rzut oddany", exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole("button", { name: "Rzut oddany", exact: true }),
      ).toBeVisible();
    }
    await page
      .getByRole("button", { name: "Rzut oddany", exact: true })
      .click();
    await page.getByRole("button", { name: "5 pkt", exact: true }).click();
  }
  await expect(
    page.getByRole("heading", { name: "100 / 100 pkt", exact: true }),
  ).toBeVisible();
  await page.reload();
  const saved = await readStoredState(page);
  expect(saved.adventure?.precisionHistory).toHaveLength(1);
  expect(saved.adventure?.precisionHistory?.[0].scores).toEqual(
    Array(20).fill(5),
  );
  expect(saved.adventure?.precisionDraft).toBeUndefined();
  expect(saved.sessions).toHaveLength(0);
});

for (const mode of ["complete", "precision"] as const) {
  test(`@showcase ${mode} clock pauses when hidden and resumes after reload`, async ({
    page,
  }) => {
    if (mode === "complete") {
      await page.goto("/training/complete");
      await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
      await expect(page.locator(".timer strong")).toBeVisible();
    } else {
      await page.goto("/adventure/precision");
      await page
        .getByRole("checkbox", { name: "Ćwicz z limitem 15 minut" })
        .check();
      await page
        .getByRole("button", { name: "Rozpocznij serię 20 strzałów" })
        .click();
      await page.getByRole("button", { name: "Gotowy do strzału" }).click();
      await expect(
        page.getByRole("button", { name: "Rzut oddany" }),
      ).toBeVisible();
    }
    const clock = page.locator(
      mode === "complete" ? ".timer strong" : ".precision-shot strong",
    );
    await page.clock.runFor(2500);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const resume = page.getByRole("button", {
      name: "Wznów zegar",
      exact: true,
    });
    await expect(resume).toBeVisible();
    const paused = await clock.innerText();
    await page.clock.fastForward(120_000);
    await page.reload();
    await expect(resume).toBeVisible();
    await expect(clock).toHaveText(paused);
    await resume.click();
    await expect(resume).toHaveCount(0);
    await page.clock.runFor(2500);
    await expect(clock).not.toHaveText(paused);
  });
}
