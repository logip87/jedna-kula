import { expect, test, type Page } from "@playwright/test";
import { emptyState, type State } from "../../../src/domain";
import {
  decliningShooter,
  trainingSeries,
  auditNow,
} from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";
import { beginTraining } from "../../support/training";

async function seed(page: Page, state: State) {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
  await replaceStoredState(page, state);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
}

test.describe("long-term training improvements", { tag: "@showcase" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("jedna-kula-analytics-consent", "off"),
    );
    await page.clock.install({ time: auditNow });
  });

  test("100 sessions show current comparable form separately from lifetime accuracy", async ({
    page,
  }, testInfo) => {
    await seed(page, decliningShooter());
    await expect(
      page.getByRole("region", { name: "Aktualna forma", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Czy robię postęp?", exact: true }),
    ).toContainText("Strzał 8 m: 85% → 25% (-60 pp).");
    await page.getByRole("link", { name: "Mój postęp →", exact: true }).click();
    const form = page.getByRole("region", {
      name: "Aktualna forma",
      exact: true,
    });
    await expect(form.locator(".current-form-rate")).toHaveText("25%");
    await expect(form).toContainText(
      "5 ostatnich porównywalnych sesji · 100 prób",
    );
    await expect(form).toContainText("Strzał podstawowy · 8 m");
    await expect(
      page.getByText("Strzał 8 m: 85% → 25% (-60 pp).", { exact: true }),
    ).toBeVisible();
    const lifetime = page.locator(".lifetime-results");
    await expect(lifetime).not.toHaveAttribute("open");
    await page.screenshot({
      path: testInfo.outputPath("current-form-mobile.png"),
      fullPage: true,
    });
    await lifetime.locator("summary").click();
    await expect(
      lifetime.locator(".metric").filter({ hasText: "Celność strzału" }),
    ).toContainText("82%");
    await page.reload();
    expect((await readStoredState(page)).sessions).toHaveLength(100);
  });

  test("form from before a month-long break is visibly dated", async ({
    page,
  }) => {
    const state = decliningShooter();
    state.sessions = state.sessions.map((session) => ({
      ...session,
      startedAt: new Date(
        Date.parse(session.startedAt) - 32 * 86400000,
      ).toISOString(),
      completedAt: new Date(
        Date.parse(session.completedAt!) - 32 * 86400000,
      ).toISOString(),
    }));
    await seed(page, state);
    await expect(
      page.getByRole("region", { name: "Powrót po przerwie" }),
    ).toContainText("Ostatni pełny trening:");
    await expect(
      page.getByText(/^Wynik sprzed przerwy · ostatnia seria/),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Urozmaicenie treningu" }),
    ).toHaveCount(0);
    await page.goto("/progress");
    const form = page.getByRole("region", {
      name: "Aktualna forma",
      exact: true,
    });
    await expect(form).toContainText("Wynik sprzed przerwy");
    await expect(form.locator(".current-form-rate")).toHaveText("25%");
    const stored = await readStoredState(page);
    expect(stored.sessions).toEqual(state.sessions);
    expect(stored.coaching).toEqual(state.coaching);
    expect(stored.awards).toEqual(state.awards);
    await replaceStoredState(page, {
      ...state,
      sessions: [...state.sessions, trainingSeries(101)],
    });
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: "Powrót po przerwie" }),
    ).toHaveCount(0);
    await expect(
      page.getByText(/^Wynik sprzed przerwy · ostatnia seria/),
    ).toHaveCount(0);
  });

  for (const [mode, distance, variant] of [
    ["point", 7, "point-behind"],
    ["shoot", 8, "shoot-series"],
  ] as const) {
    test(`variety for repeated ${mode} series preserves distance and free choice`, async ({
      page,
    }, testInfo) => {
      const state = {
        ...structuredClone(emptyState),
        sessions: Array.from({ length: 10 }, (_, i) =>
          trainingSeries(91 + i, { mode, distance, hits: 6 }),
        ),
      };
      await seed(page, state);
      const alternative = page.getByRole("region", {
        name: "Urozmaicenie treningu",
      });
      await expect(alternative).toContainText(`${distance} m`);
      await expect(alternative).toContainText("Pięć ostatnich serii");
      await expect(page.getByLabel("Odległość", { exact: true })).toHaveValue(
        String(distance),
      );
      // The suggestion must leave both the old series and manual choices usable.
      await page
        .getByRole("button", { name: /Powtórz ostatni trening/ })
        .click();
      expect((await readStoredState(page)).draft!.plan).toEqual(
        state.sessions.at(-1)!.plan,
      );
      await seed(page, state);
      await page.getByRole("button", { name: "Strzał", exact: true }).click();
      await page.getByLabel("Odległość", { exact: true }).selectOption("10");
      await page
        .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
        .click();
      expect(
        (await readStoredState(page)).draft!.plan.every(
          (a) => a.mode === "shoot" && a.distance === 10,
        ),
      ).toBe(true);
      await seed(page, state);
      await alternative.screenshot({
        path: testInfo.outputPath("optional-variety-mobile.png"),
      });
      await alternative
        .getByRole("button", { name: "Spróbuj innego wariantu" })
        .click();
      const draft = (await readStoredState(page)).draft!;
      expect(draft.drillId).toBe(variant);
      expect(
        draft.plan.every((a) => a.mode === mode && a.distance === distance),
      ).toBe(true);
      expect(draft.results).toEqual([]);
      // Completing the alternative breaks the loop rather than repeating the same offer.
      const result =
        mode === "shoot" ? "Trafienie z nieba +2 pkt" : "0–30 cm +3 pkt";
      for (let i = 0; i < draft.plan.length; i++)
        await page.getByRole("button", { name: result, exact: true }).click();
      await page
        .getByRole("button", { name: "Zapisz wynik", exact: true })
        .click();
      await expect(
        page.getByText("ZAPISANY TRENING", { exact: true }),
      ).toBeVisible();
      await page.goto("/");
      await expect(alternative).toHaveCount(0);
      expect((await readStoredState(page)).sessions).toHaveLength(11);
    });
  }

  test("100 history entries are grouped by month and year, progressively shown and still accessible", async ({
    page,
  }, testInfo) => {
    const state = {
      ...structuredClone(emptyState),
      sessions: Array.from({ length: 100 }, (_, i) =>
        trainingSeries(i, {
          completedAt: new Date(
            Date.parse("2027-01-02T10:00:00Z") - i * 2 * 86400000,
          ).toISOString(),
        }),
      ),
    };
    await seed(page, state);
    await page.goto("/history");
    await expect(page.locator(".history-item")).toHaveCount(20);
    await expect(page.getByRole("status")).toHaveText(
      "Pokazano 20 z 100 zapisów.",
    );
    await expect(
      page.getByRole("heading", { name: "styczeń 2027", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "grudzień 2026", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("history-mobile.png") });
    await page
      .getByRole("button", { name: "Pokaż kolejne 20 zapisów", exact: true })
      .click();
    await expect(page.locator(".history-item")).toHaveCount(40);
    await page.reload();
    await expect(page.locator(".history-item")).toHaveCount(40);
    for (const count of [60, 80, 100]) {
      await page
        .getByRole("button", { name: "Pokaż kolejne 20 zapisów", exact: true })
        .click();
      await expect(page.locator(".history-item")).toHaveCount(count);
    }
    await expect(
      page.getByRole("button", { name: /Pokaż kolejne/ }),
    ).toHaveCount(0);
    await page.locator('.history-item[href="/history/series-99"]').click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    await expect(page.locator("main")).toContainText("2026");
    await page.goBack();
    await expect(page.locator(".history-item")).toHaveCount(100);
    expect((await readStoredState(page)).sessions).toHaveLength(100);
  });

  for (const viewport of [
    { width: 375, height: 667 },
    { width: 412, height: 839 },
  ]) {
    test(`start and manual training choices stay usable at ${viewport.width} × ${viewport.height}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      const start = page.getByRole("button", {
        name: "ZACZNIJ TRENING",
        exact: true,
      });
      await expect(start).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const box = await start.boundingBox();
      const nav = await page
        .getByRole("navigation", { name: "Nawigacja główna" })
        .boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y);
      await page.screenshot({
        path: testInfo.outputPath("quick-start-mobile.png"),
      });
      for (const name of ["Puenta", "Strzał", "Lob", "Przy linii"]) {
        await expect(
          page.getByRole("button", { name, exact: true }),
        ).toBeVisible();
      }
      await page.getByRole("button", { name: "Strzał", exact: true }).click();
      await page.getByLabel("Odległość", { exact: true }).selectOption("10");
      await page
        .getByLabel("Liczba rzutów", { exact: true })
        .selectOption("10");
      await start.click();
      const draft = (await readStoredState(page)).draft!;
      expect(draft.drillId).toBe("shoot-basic");
      expect(draft.plan).toHaveLength(10);
      expect(
        draft.plan.every((a) => a.distance === 10 && a.mode === "shoot"),
      ).toBe(true);
    });
  }

  test("optional profile and analytics prompts do not push training off the first small screen", async ({
    context,
  }) => {
    // A separate page has no page-specific consent init script from beforeEach.
    const firstVisit = await context.newPage();
    await firstVisit.setViewportSize({ width: 375, height: 667 });
    await firstVisit.goto("/");
    const start = firstVisit.getByRole("button", {
      name: "ZACZNIJ TRENING",
      exact: true,
    });
    await expect(start).toBeInViewport({ ratio: 1 });
    expect(await firstVisit.evaluate(() => window.scrollY)).toBe(0);
    await expect(
      firstVisit.getByRole("region", { name: "Opcjonalny pomiar użycia" }),
    ).toHaveCount(0);
    await expect(
      firstVisit.getByRole("region", { name: "Uzupełnij profil" }),
    ).toHaveCount(0);
    const button = await start.boundingBox();
    const nav = await firstVisit
      .getByRole("navigation", { name: "Nawigacja główna" })
      .boundingBox();
    expect(button!.y + button!.height).toBeLessThanOrEqual(nav!.y);
    await firstVisit.close();
  });

  test("returning player can repeat immediately or choose another training and distance", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const session = trainingSeries(100, {
      mode: "point",
      distance: 9,
      attempts: 10,
      hits: 8,
    });
    await seed(page, { ...emptyState, sessions: [session] });
    const repeat = page.getByRole("button", {
      name: /Powtórz ostatni trening/,
    });
    await expect(repeat).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole("button", { name: "Strzał", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Odległość", { exact: true })).toHaveValue(
      "9",
    );
    await repeat.click();
    const stored = await readStoredState(page);
    expect(stored.sessions).toHaveLength(1);
    expect(stored.draft!.plan).toEqual(session.plan);
    expect(stored.draft!.results).toEqual([]);
  });

  test("self-assessment is optional and explicit negative answers survive saving and reload", async ({
    page,
  }) => {
    await beginTraining(page);
    for (let i = 0; i < 6; i++)
      await page
        .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
        .click();
    const assessment = page.locator(".optional-assessment");
    await expect(assessment).not.toHaveAttribute("open");
    await assessment.locator("summary").click();
    await expect(
      page.getByRole("button", { name: "normalnie", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      page.getByRole("combobox", { name: /^Po błędzie/ }),
    ).toHaveValue("");
    await expect(
      page.getByRole("combobox", { name: /^Używałem rutyny/ }),
    ).toHaveValue("");
    await page
      .getByRole("button", { name: "zestresowany", exact: true })
      .click();
    await page
      .getByRole("combobox", { name: /^Po błędzie/ })
      .selectOption("nie");
    await page
      .getByRole("combobox", { name: /^Używałem rutyny/ })
      .selectOption("nie");
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    const stored = await readStoredState(page);
    expect(stored.sessions[0]).toMatchObject({
      stressLevel: "zestresowany",
      recovery: "nie",
      routineUsed: false,
      score: 18,
    });
    expect(stored.coaching!.xpEvents!.some((e) => e.kind === "session")).toBe(
      true,
    );
    await page.reload();
    await page
      .locator("summary")
      .filter({ hasText: "Twoja głowa podczas treningu" })
      .click();
    await expect(
      page.getByText("Samopoczucie: zestresowany", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Rutyna: nie", { exact: true })).toBeVisible();
  });

  test("an assessment can be cleared before saving without creating default answers", async ({
    page,
  }) => {
    const session = trainingSeries(100, {
      mode: "point",
      attempts: 6,
      hits: 6,
    });
    await seed(page, {
      ...emptyState,
      draft: {
        ...session,
        completedAt: undefined,
        stressLevel: "normalnie",
        recovery: "tak",
        routineUsed: true,
      },
    });
    await page.goto("/summary");
    await page.locator(".optional-assessment summary").click();
    await page.getByRole("button", { name: "normalnie", exact: true }).click();
    await page.getByRole("combobox", { name: /^Po błędzie/ }).selectOption("");
    await page
      .getByRole("combobox", { name: /^Używałem rutyny/ })
      .selectOption("");
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    const saved = (await readStoredState(page)).sessions[0];
    expect(saved.stressLevel).toBeUndefined();
    expect(saved.recovery).toBeUndefined();
    expect(saved.routineUsed).toBeUndefined();
    await page
      .locator("summary")
      .filter({ hasText: "Twoja głowa podczas treningu" })
      .click();
    await expect(
      page.getByText("Samopoczucie: brak odpowiedzi", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Powrót po błędzie: brak odpowiedzi", { exact: true }),
    ).toBeVisible();
  });
});
