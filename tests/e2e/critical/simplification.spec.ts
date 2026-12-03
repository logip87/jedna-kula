import { practiceSteps } from "../../../src/features/development/practices";
import { expect, test } from "@playwright/test";
import { emptyState } from "../../../src/domain";
import {
  createMicroGoal,
  createRoutineGoal,
} from "../../../src/features/development/model";
import { auditNow, trainingSeries } from "../../support/long-term";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";

test.describe("remaining simplification stages", { tag: "@showcase" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("jedna-kula-analytics-consent", "off"),
    );
  });
  for (const [before, after] of [
    [undefined, undefined],
    [4, undefined],
    [undefined, 2],
    [4, 2],
  ]) {
    test(`stage 7: explicit mental ratings before=${before}, after=${after}`, async ({
      page,
    }) => {
      await page.goto("/coach/practice/mental");
      const pre = page.getByRole("combobox", {
        name: /^Jak duży stres czujesz przed/,
      });
      await expect(pre).toHaveValue("");
      if (before !== undefined) await pre.selectOption(String(before));
      await page
        .getByRole("button", { name: "Zacznij moduł", exact: true })
        .first()
        .click();
      const finish = page.getByRole("button", {
        name: "Zakończ i zapisz moduł",
        exact: true,
      });
      await expect(page).toHaveURL(/\/coach\/practice\/session$/);
      const draft = (await readStoredState(page)).coaching!.practiceDraft!;
      for (let step = 0; step < practiceSteps(draft).length - 1; step++) {
        await expect(page.locator(".coach-guided .eyebrow")).toContainText(
          `KROK ${step + 1} /`,
        );
        await page
          .getByRole("button", {
            name: "Wykonane · następny krok",
            exact: true,
          })
          .click();
        await expect(page.locator(".coach-guided .eyebrow")).toContainText(
          `KROK ${step + 2} /`,
        );
      }
      const post = page.getByRole("combobox", {
        name: /^Jak duży stres czujesz po/,
      });
      await expect(post).toHaveValue("");
      if (after !== undefined) await post.selectOption(String(after));
      await finish.click();
      await expect(page.getByText(/^Ostatni moduł zapisany:/)).toBeVisible();
      const state = await readStoredState(page);
      const checkin = state.coaching!.practiceHistory![0].checkin;
      expect(checkin?.before).toBe(before);
      expect(checkin?.after).toBe(after);
      if (before === undefined && after === undefined)
        expect(checkin).toBeUndefined();
      await page.reload();
      expect(
        (await readStoredState(page)).coaching!.practiceHistory![0].checkin,
      ).toEqual(checkin);
    });
  }
  test("stage 8: the legacy start address opens basics instead of a second dashboard", async ({
    page,
  }) => {
    await page.goto("/more");
    await page
      .getByRole("link", { name: "Pierwsze kroki", exact: true })
      .click();
    await expect(page).toHaveURL(/\/start$/);
    await expect(
      page.getByRole("heading", { name: "Pierwsze kroki", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".beginner-guide")).toHaveAttribute("open");
    await expect(
      page.getByRole("heading", { name: "Ostatni trening", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("link", { name: "Mój pierwszy trening", exact: true })
      .click();
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  });
  test("stage 9: backup controls preserve confirmation, cancellation and recovery", async ({
    page,
  }) => {
    await page.goto("/profile");
    await page.getByLabel("Jak masz na imię?").fill("Kopia QA");
    await page
      .getByRole("button", { name: "Zapisz profil", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Profil zapisany.");
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Twoje dane", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: "Zbieraj anonimowe dane o użyciu" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Pokaż lokalne liczniki" }),
    ).toHaveCount(0);
    const before = await readStoredState(page);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Pobierz kopię", exact: true })
      .click();
    expect((await download).suggestedFilename()).toMatch(/\.json$/);
    const file = {
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ format: "jedna-kula", version: 6, data: before }),
      ),
    };
    await page.getByLabel("Wybierz kopię").setInputFiles(file);
    await expect(
      page.getByRole("heading", { name: "Przywrócić tę kopię?", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Anuluj import", exact: true })
      .click();
    expect(await readStoredState(page)).toEqual(before);
    await page.getByLabel("Wybierz kopię").setInputFiles(file);
    await page
      .getByRole("button", { name: "Tak, zastąp dane kopią", exact: true })
      .click();
    await expect(page.getByText(/^Kopia przywrócona/)).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Pobierz stan sprzed importu",
        exact: true,
      }),
    ).toBeVisible();
    expect((await readStoredState(page)).sessions).toEqual(before.sessions);
    await page
      .getByText("Usuwanie historii treningów", { exact: true })
      .click();
    await page
      .getByRole("button", { name: "Usuń historię treningów", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "Nie można tego cofnąć",
    );
    await page.getByRole("button", { name: "Anuluj", exact: true }).click();
    expect((await readStoredState(page)).sessions).toEqual(before.sessions);
  });
  test("stage 10: progress leads to existing history and error map", async ({
    page,
  }) => {
    await page.goto("/progress");
    const analysis = page.getByRole("region", {
      name: "Historia i analiza",
      exact: true,
    });
    await analysis
      .getByRole("link", { name: "Mapa moich rzutów", exact: true })
      .click();
    await expect(page).toHaveURL(/\/adventure\/map$/);
    await page
      .getByRole("link", {
        name: "Wszystkie statystyki treningów",
        exact: true,
      })
      .click();
    await analysis
      .getByRole("link", { name: "Zobacz historię treningów", exact: true })
      .click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.getByRole("heading", { name: "Historia treningów", exact: true }),
    ).toBeVisible();
  });
  test("stage 11: a test reminder is active automatically and can be re-enabled after dismissal", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-12-03T10:00:00Z") });
    await page.goto("/training/test-target");
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    for (let i = 0; i < 20; i++)
      await page
        .getByRole("button", { name: "W celu +1 pkt", exact: true })
        .click();
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText(/^Przypomnienie włączone w aplikacji:/),
    ).toContainText("30 dni po teście");
    await expect(
      page.getByRole("button", {
        name: "Włącz ponownie przypomnienie",
        exact: true,
      }),
    ).toHaveCount(0);
    const id = (await readStoredState(page)).sessions[0].id;
    await page.clock.setSystemTime(new Date("2027-01-04T10:00:00Z"));
    await page.goto("/");
    const reminder = page.getByRole("region", {
      name: "Przypomnienie: Test puenty",
      exact: true,
    });
    await reminder.getByRole("button", { name: "Pomiń", exact: true }).click();
    await expect(reminder).toHaveCount(0);
    await page.goto(`/history/${id}`);
    await expect(
      page.getByText(/^Przypomnienie wyłączone w aplikacji:/),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Włącz ponownie przypomnienie",
        exact: true,
      })
      .click();
    await expect(
      page.getByText(/^Przypomnienie włączone w aplikacji:/),
    ).toBeVisible();
    await page.goto("/");
    await expect(reminder).toBeVisible();
  });
  test("stage 12: lob setup opens at the start and a new distance, remaining accessible between throws", async ({
    page,
  }) => {
    await page.goto("/training/lob");
    await page
      .getByRole("checkbox", { name: /Seria na wszystkich odległościach/ })
      .check();
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    const setup = page
      .locator("details")
      .filter({ has: page.getByText("Ustawienie ćwiczenia", { exact: true }) });
    await expect(setup).toHaveAttribute("open");
    for (let i = 0; i < 6; i++) {
      await page
        .getByRole("button", { name: "Tak, w kole", exact: true })
        .click();
      await page
        .getByRole("button", { name: "0–30 cm od świnki +3 pkt", exact: true })
        .click();
      await expect(
        page.getByText(`Rzut ${i + 2} / 24`, { exact: true }),
      ).toBeVisible();
      if (i === 0) {
        await expect(setup).not.toHaveAttribute("open");
        await setup.locator("summary").click();
        await expect(
          page.getByRole("region", { name: "Ustawienie do loba", exact: true }),
        ).toBeVisible();
        await setup.locator("summary").click();
        await page.reload();
        await expect(setup).not.toHaveAttribute("open");
      }
    }
    await expect(setup).toHaveAttribute("open");
    await expect(setup).toContainText("7 m od przedniej krawędzi");
    await expect(
      page.getByRole("button", {
        name: "0–30 cm od świnki +3 pkt",
        exact: true,
      }),
    ).toBeDisabled();
  });
  for (const [id, label] of [
    ["point-basic", "Puenta"],
    ["shoot-basic", "Strzał"],
    ["lob", "Lob"],
  ]) {
    test(`stage 13: ${id} has the same explicit series contract from both entry points`, async ({
      page,
    }) => {
      await page.goto(`/training/${id}?level=easy`);
      await page.getByLabel("Odległość", { exact: true }).selectOption("9");
      await page
        .getByLabel("Liczba rzutów", { exact: true })
        .selectOption("10");
      await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
      await expect(
        page.getByText("Rzut 1 / 10", { exact: true }),
      ).toBeVisible();
      const library = (await readStoredState(page)).draft!;
      await page
        .getByRole("button", { name: "Zakończ trening", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Zakończ bez wyniku", exact: true })
        .click();
      await expect(page).not.toHaveURL(/\/session$/);
      await page.goto("/");
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.getByLabel("Odległość", { exact: true }).selectOption("9");
      await page
        .getByLabel("Liczba rzutów", { exact: true })
        .selectOption("10");
      await page
        .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
        .click();
      await expect(
        page.getByText("Rzut 1 / 10", { exact: true }),
      ).toBeVisible();
      const today = (await readStoredState(page)).draft!;
      for (const field of [
        "drillId",
        "kind",
        "difficulty",
        "targetSize",
        "boundary",
        "trackDirections",
        "plan",
        "score",
        "results",
        "coach",
      ] as const)
        expect(today[field]).toEqual(library[field]);
    });
  }

  for (const compare of [false, true]) {
    test(`stage 14: history repeats the selected conditions, compare=${compare}`, async ({
      page,
    }) => {
      const source = { ...trainingSeries(1), trackDirections: true };
      const newer = trainingSeries(2, { distance: 9 });
      await page.goto("/");
      await replaceStoredState(page, {
        ...emptyState,
        sessions: [source, newer],
      });
      await page.goto(`/history/${source.id}`);
      await page
        .getByRole("button", {
          name: compare
            ? "Pokonaj siebie w tych warunkach"
            : "Powtórz ten trening",
          exact: true,
        })
        .click();
      await expect(page).toHaveURL(/\/session$/);
      const stored = await readStoredState(page);
      const draft = stored.draft!;
      for (const field of [
        "drillId",
        "difficulty",
        "targetSize",
        "boundary",
        "trackDirections",
        "plan",
      ] as const)
        expect(draft[field]).toEqual(source[field]);
      expect(draft.results).toEqual([]);
      expect(draft.score).toBe(0);
      expect(draft.coach?.source).toBe(compare ? "self" : "manual");
      expect(draft.coach?.referenceSessionId).toBe(
        compare ? source.id : undefined,
      );
      expect(stored.sessions).toEqual([source, newer]);
      await page.goto(`/history/${source.id}`);
      await expect(
        page.getByRole("button", { name: "Powtórz ten trening", exact: true }),
      ).toHaveCount(0);
      await page
        .getByRole("link", { name: "Wznów otwartą sesję", exact: true })
        .click();
      await expect(page).toHaveURL(/\/session$/);
      expect((await readStoredState(page)).draft).toEqual(draft);
    });
  }

  for (const status of ["none", "active", "complete"] as const) {
    test(`stage 15: weakness links its own accuracy goal, status=${status}`, async ({
      page,
    }) => {
      await page.clock.install({ time: auditNow });
      const at = (hours: number) =>
        new Date(auditNow.getTime() - hours * 3600000).toISOString();
      const baseline = [
        trainingSeries(1, { hits: 5, completedAt: at(72) }),
        trainingSeries(2, { hits: 5, completedAt: at(48) }),
      ];
      let state = { ...structuredClone(emptyState), sessions: baseline };
      if (status !== "none")
        state = createRoutineGoal(
          createMicroGoal(state, new Date(at(24))),
          new Date(at(24)),
        );
      if (status === "complete")
        state.sessions.push(
          trainingSeries(3, { hits: 20, completedAt: at(2) }),
          trainingSeries(4, { hits: 20, completedAt: at(1) }),
        );
      await page.goto("/");
      await replaceStoredState(page, state);
      await page.goto("/progress");
      await page.getByRole("link", { name: "Do poprawy", exact: true }).click();
      await expect(page).toHaveURL(/\/coach\/weaknesses$/);
      if (status === "none") {
        await expect(
          page.getByRole("button", { name: "Trenuj ten element", exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("progressbar")).toHaveCount(0);
        return;
      }
      await expect(
        page.getByRole("progressbar", {
          name: "Postęp celu Strzał 8 m",
          exact: true,
        }),
      ).toHaveAttribute("max", String(state.coaching!.goals![0].target));
      await expect(
        page.getByText(
          status === "complete"
            ? "Cel osiągnięty"
            : "Zbieramy dane: 0 prób. Potrzeba 20 prób z 2 pełnych sesji po utworzeniu celu.",
          { exact: true },
        ),
      ).toBeVisible();
      await page
        .getByRole("button", {
          name: "Trenuj ten cel w tych samych warunkach",
          exact: true,
        })
        .click();
      await expect(page).toHaveURL(/\/session$/);
      const draft = (await readStoredState(page)).draft!;
      const source = baseline[1];
      for (const field of [
        "drillId",
        "difficulty",
        "targetSize",
        "boundary",
        "plan",
      ] as const)
        expect(draft[field]).toEqual(source[field]);
      await page.goto("/coach/weaknesses");
      await page
        .getByRole("button", {
          name: "Trenuj ten cel w tych samych warunkach",
          exact: true,
        })
        .click();
      await expect(page).toHaveURL(/\/session$/);
      expect((await readStoredState(page)).draft).toEqual(draft);
      await page.goto("/coach/goals");
      await expect(
        page.getByRole("heading", {
          name: "3 pełne sesje z rutyną",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("progressbar", {
          name: "Postęp celu Strzał 8 m",
          exact: true,
        }),
      ).toHaveAttribute("max", String(state.coaching!.goals![0].target));
    });
  }
  test("stage 15: no sample leaves the existing empty state", async ({
    page,
  }) => {
    await page.goto("/coach/weaknesses");
    await expect(
      page.getByRole("heading", {
        name: "Najpierw zbierzmy dane",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveCount(0);
  });
});
