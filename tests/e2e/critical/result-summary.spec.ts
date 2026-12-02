import { expect, test, type Page } from "@playwright/test";
import { emptyState, type Session, type State } from "../../../src/domain";
import { drills } from "../../../src/data";
import { makePlan, choices } from "../../../src/domain";
import { trainingSeries, auditNow } from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";

async function openSummary(page: Page, state: State) {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
  await replaceStoredState(page, state);
  await page.goto("/summary");
  await expect(
    page.getByRole("heading", { name: "Kolejny krok za Tobą.", exact: true }),
  ).toBeVisible();
}

const draft = (s: Session): Session => ({ ...s, completedAt: undefined });
const details = (page: Page) => page.locator(".product-details");

async function expectSaveBeforeAssessment(page: Page) {
  const save = page.getByRole("button", { name: "Zapisz wynik", exact: true });
  await expect(save).toBeVisible();
  await expect(page.locator(".optional-assessment")).not.toHaveAttribute(
    "open",
  );
  expect(
    await save.evaluate((button) => {
      const assessment = document.querySelector(".optional-assessment")!;
      return !!(
        button.compareDocumentPosition(assessment) &
        Node.DOCUMENT_POSITION_FOLLOWING
      );
    }),
  ).toBe(true);
}

test.describe(
  "ordinary result summary without duplicate interpretation",
  { tag: "@showcase" },
  () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem("jedna-kula-analytics-consent", "off"),
      );
      await page.clock.install({ time: auditNow });
    });

    test("each record appears once before and after saving, and all points and throws remain available", async ({
      page,
    }) => {
      const state: State = {
        ...structuredClone(emptyState),
        sessions: [
          trainingSeries(99, { mode: "point", distance: 6, hits: 10 }),
          trainingSeries(100, { mode: "point", distance: 6, hits: 10 }),
        ],
        draft: draft(
          trainingSeries(101, { mode: "point", distance: 6, hits: 20 }),
        ),
      };
      await openSummary(page, state);
      await expectSaveBeforeAssessment(page);
      await expect(
        page.getByRole("heading", { name: "Najlepiej", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText(/^Poprzednie porównywalne treningi:/),
      ).toContainText("50% → teraz 100%");
      const before = await readStoredState(page);
      await details(page).locator("summary").click();
      await expect(
        page.getByText("Personal Best", { exact: true }),
      ).toHaveCount(1);
      await expect(
        page.getByText(/Puenta 6 m · skuteczność \(%\): 50 → 100/),
      ).toHaveCount(1);
      await expect(
        details(page).getByText("Pozostałe rekordy", { exact: true }),
      ).toBeVisible();
      await expect(
        details(page).getByText("Seria kolejnych trafień: 10 → 20", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        details(page).getByText("Punktacja: 60 pkt · 100% możliwych punktów.", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(details(page).getByText(/Najlepsza:/)).toHaveCount(0);
      expect(await readStoredState(page)).toEqual(before);
      await page
        .getByRole("button", { name: "Zapisz wynik", exact: true })
        .click();
      await expect(
        page.getByText("ZAPISANY TRENING", { exact: true }),
      ).toBeVisible();
      await details(page).locator("summary").click();
      await expect(
        page.getByText("Personal Best", { exact: true }),
      ).toHaveCount(1);
      await page.getByText("Wszystkie rzuty (20)", { exact: true }).click();
      await expect(page.locator(".attempts li")).toHaveCount(20);
      await expect(page.locator(".attempts li").first()).toContainText("3 pkt");
      const saved = await readStoredState(page);
      const result = saved.sessions.find((s) => s.id === state.draft!.id)!;
      expect(result.results).toEqual(state.draft!.results);
      expect(result.score).toBe(60);
      expect(result.stressLevel).toBeUndefined();
      expect(result.routineUsed).toBeUndefined();
      expect(result.recovery).toBeUndefined();
    });

    test("a partial lob keeps its landing result and points without a duplicate percentage or false record", async ({
      page,
    }) => {
      const full = trainingSeries(101, { mode: "lob", hits: 3, attempts: 6 });
      const partial = {
        ...draft(full),
        results: full.results.slice(0, 1),
        score: 3,
      };
      await openSummary(page, {
        ...structuredClone(emptyState),
        draft: partial,
      });
      await expect(page.locator(".summary-hero")).toContainText("1 / 1");
      await expect(
        page.getByText(
          "Niepełna seria — nie porównujemy jej z pełnymi wynikami.",
          { exact: true },
        ),
      ).toBeVisible();
      await details(page).locator("summary").click();
      await expect(
        page.getByText("Personal Best", { exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText("Pozostałe rekordy", { exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText(/^Trafienie w strefę lądowania:/),
      ).toHaveCount(0);
      await expect(
        details(page).getByText("Punktacja: 3 pkt · 100% możliwych punktów.", {
          exact: true,
        }),
      ).toBeVisible();
      await expectSaveBeforeAssessment(page);
      await page
        .getByRole("button", { name: "Zapisz wynik", exact: true })
        .click();
      await expect(
        page.getByText("ZAPISANY TRENING", { exact: true }),
      ).toBeVisible();
      await page.getByText("Wszystkie rzuty (1)", { exact: true }).click();
      await expect(page.locator(".attempts li")).toContainText(
        "lądowanie: w kole",
      );
      expect((await readStoredState(page)).sessions[0].results).toEqual(
        partial.results,
      );
    });

    test("multi-distance interpretation remains when it adds information", async ({
      page,
    }) => {
      const s = trainingSeries(101, { mode: "point", hits: 10, attempts: 20 });
      s.plan = s.plan.map((a, i) => ({ ...a, distance: i < 10 ? 6 : 8 }));
      s.results = s.results.map((a, i) => ({
        ...a,
        distance: s.plan[i].distance,
      }));
      await openSummary(page, {
        ...structuredClone(emptyState),
        draft: draft(s),
      });
      await expect(
        page.getByRole("heading", { name: "Najlepiej", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Do poprawy", exact: true }),
      ).toBeVisible();
      await details(page).locator("summary").click();
      await expect(
        details(page).getByText(/Najlepsza: 6 m · Do ćwiczenia: 8 m/),
      ).toBeVisible();
      await expect(
        details(page).getByText("100% pkt", { exact: true }),
      ).toBeVisible();
      await expect(
        details(page).getByText("33% pkt", { exact: true }),
      ).toBeVisible();
    });

    test("beta variants and benchmark summaries keep their existing interpretation", async ({
      page,
    }) => {
      const beta = trainingSeries(101, { mode: "point", hits: 20 });
      beta.drillId = "point-crouching";
      await openSummary(page, {
        ...structuredClone(emptyState),
        draft: draft(beta),
      });
      await expect(
        page.getByRole("heading", { name: "Najlepiej", exact: true }),
      ).toBeVisible();
      await details(page).locator("summary").click();
      await expect(
        page.getByRole("heading", { name: "Co mówi ten wynik?", exact: true }),
      ).toBeVisible();
      await expect(details(page).getByText(/Najlepsza:/)).toBeVisible();

      const plan = makePlan(
        drills.find((d) => d.id === "test-target")!,
        6,
        20,
        false,
      );
      const benchmark: Session = {
        ...draft(trainingSeries(101, { mode: "target", hits: 20 })),
        drillId: "test-target",
        kind: "test",
        benchmarkVersion: 1,
        difficulty: "średni",
        plan,
        results: plan.map((a, i) => ({
          ...a,
          id: `test-${i}`,
          result: choices.target[0].label,
          points: 1,
          hit: true,
          carreau: false,
          outside: false,
        })),
        score: 20,
      };
      await openSummary(page, {
        ...structuredClone(emptyState),
        draft: benchmark,
      });
      await expect(
        page.getByRole("heading", { name: "Zmiana i rekord", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(
          "Rekord w tych warunkach: 20/20 · po zapisaniu wyniku.",
          { exact: true },
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: "Wyniki na dystansach",
          exact: true,
        }),
      ).toBeVisible();
      await expectSaveBeforeAssessment(page);
    });
  },
);
