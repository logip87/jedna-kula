import { expect, test, type Page } from "@playwright/test";
import { emptyState, type State } from "../../../src/domain";
import { auditNow, trainingSeries } from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";
import { beginTraining, finishPointing } from "../../support/training";

const shooter = {
  id: "player",
  name: "Ola",
  preferredRole: "strzelec",
  preferredHand: "prawa",
  createdAt: "2026-10-01",
};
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

test.describe("medium-value corrections", { tag: "@showcase" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("jedna-kula-analytics-consent", "off"),
    );
    await page.clock.install({ time: auditNow });
  });

  test("new shooter starts with shooting but a saved pointing choice keeps priority", async ({
    page,
  }) => {
    await seed(page, { ...emptyState, player: shooter });
    await expect(
      page.getByRole("button", { name: "Strzał", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Puenta", exact: true }).click();
    await page.getByLabel("Odległość", { exact: true }).selectOption("10");
    await page
      .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
      .click();
    await finishPointing(page);
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Puenta", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Odległość", { exact: true })).toHaveValue(
      "10",
    );
  });

  test("shows the actual sample and missing trend requirements rather than total activity", async ({
    page,
  }) => {
    const sessions = Array.from({ length: 4 }, (_, i) =>
      trainingSeries(97 + i, {
        mode: "point",
        distance: 6,
        attempts: 6,
        hits: 2,
      }),
    );
    await seed(page, { ...emptyState, sessions: sessions.slice(0, 2) });
    await expect(
      page.getByText(/^Zbieramy punkt odniesienia: Puenta 6 m/),
    ).toContainText("2 porównywalnych sesji · 12/20 prób");
    await replaceStoredState(page, { ...emptyState, sessions });
    await page.goto("/progress");
    await expect(
      page.getByText(/^Punkt odniesienia: Puenta 6 m/),
    ).toContainText("24 prób · 4 porównywalnych sesji");
    await expect(
      page.getByText(/^Punkt odniesienia: Puenta 6 m/),
    ).toContainText("20 prób w każdej piątce");
  });

  test("junior can save a chosen 9 m series and understands its exclusion from recommendations", async ({
    page,
  }) => {
    await seed(page, {
      ...emptyState,
      player: { ...shooter, audience: "junior" },
    });
    await expect(
      page.getByRole("region", { name: "Czy robię postęp?", exact: true }),
    ).toContainText("Rekomendacje w tym profilu obejmują 6–7 m.");
    await page.getByLabel("Odległość", { exact: true }).selectOption("9");
    await expect(
      page.getByText(/^Ten dystans zapiszesz w historii/),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
      .click();
    for (let i = 0; i < 6; i++)
      await page
        .getByRole("button", { name: "Czyste trafienie +3 pkt", exact: true })
        .click();
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    const saved = (await readStoredState(page)).sessions[0];
    expect(
      saved.plan.every((a) => a.distance === 9 && a.mode === "shoot"),
    ).toBe(true);
    await page.goto("/progress");
    await expect(
      page.getByRole("region", { name: "Aktualna forma" }),
    ).toContainText("nie wpływają na rekomendacje");
    await page.goto("/history");
    await expect(page.locator(".history-item")).toContainText("9 m");
  });

  test("partial 1/6 remains history while full 6/6 alone earns the training count, weekly goal and XP", async ({
    page,
  }) => {
    await beginTraining(page);
    await page
      .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Zakończ trening", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Podsumuj trening", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    let stored = await readStoredState(page);
    expect(stored.coaching!.xpEvents).toEqual([]);
    expect(stored.awards?.some((a) => a.name === "Pierwszy trening")).toBe(
      false,
    );
    await page.goto("/history");
    await expect(page.locator(".history-item")).toContainText(
      "NIEPEŁNA SERIA 1/6",
    );
    await page.goto("/progress");
    await expect(
      page
        .locator(".metric")
        .filter({ hasText: "Pełnych treningów" })
        .locator("strong"),
    ).toHaveText("0");
    await expect(
      page
        .locator(".metric")
        .filter({ hasText: "Krótkich i niepełnych serii" })
        .locator("strong"),
    ).toHaveText("1");
    await beginTraining(page);
    await finishPointing(page);
    await page.goto("/progress");
    await expect(
      page
        .locator(".metric")
        .filter({ hasText: "Pełnych treningów" })
        .locator("strong"),
    ).toHaveText("1");
    stored = await readStoredState(page);
    expect(stored.sessions).toHaveLength(2);
    expect(stored.coaching!.xpEvents).toMatchObject([
      { kind: "session", points: 35 },
    ]);
    expect(stored.awards?.some((a) => a.name === "Pierwszy trening")).toBe(
      true,
    );
    await page.goto("/");
    await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  });
});
