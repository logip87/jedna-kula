import { expect, test, type Page } from "@playwright/test";
import { emptyState, type State } from "../../../src/domain";
import { auditNow, trainingSeries } from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";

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
const history = (count: number): State => ({
  ...structuredClone(emptyState),
  sessions: Array.from({ length: count }, (_, i) =>
    trainingSeries(101 - count + i, { mode: "point", distance: 6, hits: 6 }),
  ),
});

test.describe("nice-to-have refinements", { tag: "@showcase" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("jedna-kula-analytics-consent", "off"),
    );
    await page.clock.install({ time: auditNow });
  });

  test("badges become optional after ten full trainings and remain accessible after months", async ({
    page,
  }) => {
    for (const count of [9, 10, 100]) {
      const state = history(count);
      await seed(page, state);
      await page.goto("/progress");
      const awards = page.locator(".training-achievements");
      if (count < 10) {
        await expect(awards).toHaveAttribute("open");
      } else {
        await expect(awards).not.toHaveAttribute("open");
        await expect(
          awards.locator(".achievement.unlocked").first(),
        ).not.toBeVisible();
        await awards.locator("summary").click();
      }
      await expect(
        awards
          .locator(".achievement.unlocked")
          .filter({ hasText: "Pierwszy trening" }),
      ).toBeVisible();
      await expect(
        awards.locator(".achievement").filter({ hasText: "Trening na 10 m" }),
      ).toHaveCount(1);
      expect((await readStoredState(page)).sessions).toEqual(state.sessions);
      expect((await readStoredState(page)).awards).toEqual(state.awards);
    }
  });

  test("entry and skill tree distinguish benchmark levels from activity XP", async ({
    page,
  }) => {
    await seed(page, history(100));
    await page.goto("/progress");
    await expect(
      page.getByText(/^Poziomy puenty, strzału i lobu wymagają/),
    ).toContainText("2 pełnych testów kontrolnych w tych samych warunkach");
    await page
      .getByRole("link", {
        name: "Skill Tree · poziomy techniczne z testów",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Mój rozwój", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/^Poziomy puenty, strzału i lobu wymagają/),
    ).toContainText(
      "Zwykłe treningi zapisują wyniki i XP, ale nie zastępują testów",
    );
    await expect(
      page.getByRole("progressbar", { name: "Poziom: Puenta", exact: true }),
    ).toHaveAttribute("value", "0");
    await expect(page.locator(".development-xp")).toContainText(
      "XP nie mierzy umiejętności",
    );
    await expect(
      page.getByRole("link", { name: "Wykonaj test", exact: true }),
    ).toHaveCount(3);
    await page.goto("/more");
    await expect(page.getByRole("link", { name: /Mój rozwój/ })).toContainText(
      "Poziomy techniczne z testów kontrolnych",
    );
  });

  test("empty Today keeps the progress status, beta extras and training start without analysis", async ({
    page,
  }) => {
    await seed(page, structuredClone(emptyState));
    const progress = page.getByRole("region", {
      name: "Czy robię postęp?",
      exact: true,
    });
    await expect(progress).toContainText("0 / 2");
    await expect(
      progress.getByRole("link", { name: "Mój postęp →", exact: true }),
    ).toHaveAttribute("href", "/progress");
    const latest = page.getByRole("region", {
      name: "Ostatni trening",
      exact: true,
    });
    await expect(latest).toContainText("Zapisz trening, aby zobaczyć wyniki.");
    await expect(latest.getByRole("link")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Aktualna forma", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Jedna kula dnia", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Wybierz krótkie zadanie", exact: true }),
    ).toHaveAttribute("href", "/coach/extras");
    await expect(
      page
        .getByRole("navigation", { name: "Nawigacja główna", exact: true })
        .getByRole("link"),
    ).toHaveCount(5);
    await page
      .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
      .click();
    await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  });

  test("Today keeps one latest record instead of full analysis for one or several trained skills", async ({
    page,
  }) => {
    const state = history(5);
    await seed(page, state);
    const latest = page.getByRole("region", {
      name: "Ostatni trening",
      exact: true,
    });
    await expect(latest.getByRole("link")).toHaveCount(1);
    await expect(latest.getByRole("link")).toHaveAttribute(
      "href",
      "/history/series-100",
    );
    await expect(
      page.getByRole("heading", { name: "Aktualna forma", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText(/^Porównanie obszarów/)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Ostatnie wyniki", exact: true }),
    ).toHaveCount(0);
    state.sessions.push(
      trainingSeries(201, {
        mode: "shoot",
        distance: 6,
        hits: 16,
        completedAt: "2026-12-01T10:00:00Z",
      }),
      trainingSeries(202, {
        mode: "shoot",
        distance: 6,
        hits: 16,
        completedAt: auditNow.toISOString(),
      }),
    );
    await seed(page, state);
    await expect(latest.getByRole("link")).toHaveCount(1);
    await expect(latest.getByRole("link")).toHaveAttribute(
      "href",
      "/history/series-202",
    );
    await expect(
      page.getByRole("heading", { name: "Mocniejszy obszar", exact: true }),
    ).toHaveCount(0);
    expect((await readStoredState(page)).sessions).toEqual(state.sessions);
    await latest.getByRole("link").click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    await page.goto("/");
    // The shorter dashboard still leaves manual choices unrestricted.
    await page.getByRole("button", { name: "Puenta", exact: true }).click();
    await page.getByLabel("Odległość", { exact: true }).selectOption("10");
    await page
      .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
      .click();
    expect(
      (await readStoredState(page)).draft!.plan.every(
        (a) => a.mode === "point" && a.distance === 10,
      ),
    ).toBe(true);
  });
});
