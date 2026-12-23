import { expect, test } from "@playwright/test";
import { readStoredState } from "../../support/indexeddb";
import { beginTraining } from "../../support/training";

test.describe("one focus during ordinary throws", { tag: "@showcase" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("jedna-kula-analytics-consent", "off"),
    );
  });

  test("technical feedback stays primary and other guidance is available without changing the draft", async ({
    page,
  }) => {
    await beginTraining(page);
    const primary = page.getByLabel("Główna wskazówka", { exact: true });
    const details = page.locator("details").filter({
      has: page.getByText("Pozostałe wskazówki", { exact: true }),
    });
    await expect(primary).toContainText("miejsce lądowania");
    await expect(page.locator(".active-training .routine")).toBeHidden();
    await page
      .getByRole("button", { name: "Ponad 100 cm +0 pkt", exact: true })
      .click();
    await expect(primary).toContainText("Reset i następne zadanie.");
    await expect(page.getByText(/^Następny plan:/)).toBeHidden();
    const before = await readStoredState(page);
    await details.locator("summary").click();
    await expect(details.getByText(/^Następny plan:/)).toBeVisible();
    await expect(details.locator(".routine")).toBeVisible();
    expect(await readStoredState(page)).toEqual(before);
    await details.locator("summary").click();
    await page.getByRole("button", { name: "Cofnij ostatni rzut" }).click();
    await expect(primary).toContainText("miejsce lądowania");
    await expect(page.getByText(/^Następny plan:/)).toHaveCount(0);
  });

  test("chosen mental focus survives a miss and resuming, while technical feedback stays in details", async ({
    page,
  }) => {
    await page.goto("/lessons/mistake");
    await page
      .getByRole("button", { name: "Wybierz zadanie na boisko", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Zadanie wybrane do następnego treningu",
        exact: true,
      }),
    ).toBeDisabled();
    await beginTraining(page, "shoot-basic");
    const focus = page.getByLabel("Twoja wskazówka mentalna", { exact: true });
    const details = page.locator("details").filter({
      has: page.getByText("Pozostałe wskazówki", { exact: true }),
    });
    await expect(focus).toHaveText(
      "Twój fokus: „Ta kula się skończyła. Co jest teraz?”",
    );
    await expect(page.getByText(/^Wskazówka techniczna:/)).toBeHidden();
    await page
      .getByRole("button", { name: "Chybienie +0 pkt", exact: true })
      .click();
    await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
    await page.goto("/");
    await page
      .getByRole("button", { name: "Wznów trening", exact: true })
      .click();
    await expect(focus).toHaveText(
      "Twój fokus: „Ta kula się skończyła. Co jest teraz?”",
    );
    await details.locator("summary").click();
    await expect(details.getByText(/^Wskazówka techniczna:/)).toContainText(
      "Reset i następne zadanie.",
    );
    await expect(details.locator("p").first()).not.toBeEmpty();
    await expect(details.locator(".routine")).toBeVisible();
    const state = await readStoredState(page);
    expect(state.draft?.mentalCueLessonId).toBe("mistake");
    expect(state.draft?.results).toHaveLength(1);
    expect(state.coaching?.pendingMentalCueLessonId).toBeUndefined();
  });

  test("lob still requires a landing assessment for each throw", async ({
    page,
  }) => {
    await beginTraining(page, "lob");
    const result = page.getByRole("button", {
      name: "Ponad 100 cm od świnki +0 pkt",
      exact: true,
    });
    await expect(
      page.getByLabel("Główna wskazówka", { exact: true }),
    ).toContainText("Wybierz strefę lądowania i wysokość lotu.");
    await expect(result).toBeDisabled();
    await page
      .getByRole("button", { name: "Tak, w kole", exact: true })
      .click();
    await result.click();
    await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
    await expect(result).toBeDisabled();
    // Landing, rather than the final position, still determines lob success.
    await expect(
      page.getByLabel("Główna wskazówka", { exact: true }),
    ).toContainText("Zachowaj tę samą rutynę.");
    const draft = (await readStoredState(page)).draft;
    expect(draft?.results[0]).toMatchObject({
      landingHit: true,
      hit: false,
      points: 0,
    });
  });

  test("beta variants and benchmark protocols retain their original guidance", async ({
    page,
  }) => {
    for (const id of ["pressure", "lob-obstacle", "test-target"]) {
      await page.goto(`/training/${id}`);
      await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
      await expect(page.locator(".active-training .cue")).toBeVisible();
      await expect(page.locator(".active-training .routine")).toBeVisible();
      await expect(
        page.getByText("Pozostałe wskazówki", { exact: true }),
      ).toHaveCount(0);
      if (id === "test-target") {
        await expect(
          page.getByText("Cel: koło o średnicy 100 cm."),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Cofnij ostatni rzut" }),
        ).toBeDisabled();
      }
      await page
        .getByRole("button", { name: "Zakończ trening", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Zakończ bez wyniku", exact: true })
        .click();
      await expect(page).not.toHaveURL(/\/session$/);
    }
    await page.goto("/adventure/mission/1");
    await page
      .getByRole("button", { name: /^Rozpocznij serię \d+ prób$/ })
      .click();
    await expect(page.locator(".active-training .routine")).toBeVisible();
    await expect(
      page.getByText("Pozostałe wskazówki", { exact: true }),
    ).toHaveCount(0);
  });
});
