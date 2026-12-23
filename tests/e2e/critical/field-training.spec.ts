import { expect, test, type Locator, type Page } from "@playwright/test";
import { emptyState } from "../../../src/domain";
import { readStoredState, replaceStoredState } from "../../support/indexeddb";
import { beginTraining, cachedApp } from "../../support/training";

// isVisible() does not mean a button is inside the viewport. Check before click,
// since Playwright would otherwise scroll it into view and hide the regression.
async function inThumbView(page: Page, controls: Locator) {
  await expect(controls.first()).toBeVisible();
  const boxes = await controls.evaluateAll((elements) =>
    elements.map((e) => {
      const r = e.getBoundingClientRect();
      const nav = document
        .querySelector(".bottom-nav")
        ?.getBoundingClientRect();
      return {
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        limit: nav ? Math.min(innerHeight, nav.top) : innerHeight,
      };
    }),
  );
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(box.limit);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => scrollY)).toBe(0);
}

// Locator.click() may scroll while retrying a temporarily disabled target.
// Use a single pointer click at the checked position so the driver cannot move
// the viewport itself during a test that promises zero scrolling.
async function clickWithoutScrolling(page: Page, control: Locator) {
  await expect(control).toBeEnabled();
  const box = await control.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(
    box!.x + box!.width / 2,
    box!.y + box!.height / 2,
  );
}

test.describe("field training P1", { tag: "@showcase" }, () => {
  // Match the viewport used for the field audit, including geometry assertions.
  test.use({ viewport: { width: 412, height: 915 } });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("jedna-kula-analytics-consent", "off");
    });
  });

  for (const length of [6, 20]) {
    test(`60 throws in series of ${length}: one click per throw, no entry scrolling`, async ({
      page,
      context,
    }) => {
      test.setTimeout(90_000);
      if (length === 20) {
        await cachedApp(page);
        await context.setOffline(true);
      } else {
        await page.goto("/");
      }
      await page
        .getByLabel("Liczba rzutów", { exact: true })
        .selectOption(String(length));
      await page
        .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
        .click();
      let clicks = 1;
      for (let series = 0; series < 60 / length; series++) {
        await expect(
          page.getByText(`Rzut 1 / ${length}`, { exact: true }),
        ).toBeVisible();
        const controls = page.locator(".throw-controls button");
        await inThumbView(page, controls);
        const initial = await page.locator(".result-grid").boundingBox();
        for (let i = 0; i < length; i++) {
          await expect(controls.first()).toBeEnabled();
          await inThumbView(page, controls);
          const box = await page.locator(".result-grid").boundingBox();
          expect(box!.y).toBeCloseTo(initial!.y, 1);
          await clickWithoutScrolling(
            page,
            page.getByRole("button", {
              name: i % 2 ? "0–30 cm +3 pkt" : "Ponad 100 cm +0 pkt",
              exact: true,
            }),
          );
          clicks++;
        }
        const lastSeries = series === 60 / length - 1;
        const action = page.getByRole("button", {
          name: lastSeries ? "Zapisz wynik" : "Zapisz i kolejna seria",
          exact: true,
        });
        await inThumbView(page, action);
        await clickWithoutScrolling(page, action);
        clicks++;
        if (lastSeries) {
          await expect(
            page.getByText("ZAPISANY TRENING", { exact: true }),
          ).toBeVisible();
        } else {
          await expect(
            page.getByText(`Rzut 1 / ${length}`, { exact: true }),
          ).toBeVisible();
          const saved = await readStoredState(page);
          expect(saved.sessions).toHaveLength(series + 1);
          expect(saved.draft?.plan).toEqual(saved.sessions.at(-1)?.plan);
          expect(saved.draft?.results).toEqual([]);
          expect(saved.draft?.id).not.toBe(saved.sessions.at(-1)?.id);
        }
      }
      const stored = await readStoredState(page);
      expect(stored.sessions).toHaveLength(60 / length);
      expect(stored.sessions.flatMap((s) => s.results)).toHaveLength(60);
      expect(stored.sessions.reduce((sum, s) => sum + s.score, 0)).toBe(90);
      expect(stored.draft).toBeNull();
      expect(clicks).toBe(length === 6 ? 71 : 64);
    });
  }

  for (const id of ["shoot-basic", "boundary", "lob", "test-target"]) {
    test(`${id}: result and correction stay in the viewport`, async ({
      page,
    }) => {
      await beginTraining(page, id);
      await inThumbView(page, page.locator(".throw-controls button"));
      if (id === "lob")
        await page
          .getByRole("button", { name: "Tak, w kole", exact: true })
          .click();
      await page.locator(".result-grid button").last().click();
      await inThumbView(page, page.locator(".throw-controls button"));
      await page
        .getByRole("button", { name: "Cofnij ostatni rzut", exact: true })
        .click();
      expect((await readStoredState(page)).draft?.results).toHaveLength(0);
    });
  }

  test("double click and two quick touch taps produce one result; next deliberate tap still works", async ({
    page,
  }) => {
    await beginTraining(page, "shoot-basic");
    const result = page.getByRole("button", {
      name: "Chybienie +0 pkt",
      exact: true,
    });
    await result.dblclick();
    await expect(result).toBeEnabled();
    expect((await readStoredState(page)).draft?.results).toHaveLength(1);
    const box = (await result.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(result).toBeEnabled();
    expect((await readStoredState(page)).draft?.results).toHaveLength(2);
    await result.click();
    await expect(result).toBeEnabled();
    expect((await readStoredState(page)).draft?.results).toHaveLength(3);
    const undo = page.getByRole("button", {
      name: "Cofnij ostatni rzut",
      exact: true,
    });
    await undo.dblclick();
    await expect(undo).toBeEnabled();
    expect((await readStoredState(page)).draft?.results).toHaveLength(2);
  });

  test("test protocol can correct its final entry, resume and save the original twenty-attempt plan", async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.goto("/training/test-target");
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    for (let i = 0; i < 20; i++)
      await page
        .getByRole("button", { name: "W celu +1 pkt", exact: true })
        .click();
    await page
      .getByRole("button", { name: "Popraw ostatni rzut", exact: true })
      .click();
    await expect(page.getByText("Rzut 20 / 20", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Rzut 20 / 20", { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Poza celem +0 pkt", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TEST", { exact: true }),
    ).toBeVisible();
    const state = await readStoredState(page);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].plan).toHaveLength(20);
    expect(state.sessions[0].results).toHaveLength(20);
    expect(state.sessions[0].score).toBe(19);
  });

  test("60 untimed precision throws take 63 activations; correcting the last shot replaces the record", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto("/adventure/precision");
    let clicks = 0;
    for (let series = 0; series < 3; series++) {
      await page
        .getByRole("button", {
          name: "Rozpocznij serię 20 strzałów",
          exact: true,
        })
        .click();
      clicks++;
      for (let i = 0; i < 20; i++) {
        await expect(
          page.getByText(`STRZAŁ ${i + 1} / 20`, { exact: true }),
        ).toBeVisible();
        await expect(page.locator(".precision-scores button").first()).toBeEnabled();
        await inThumbView(page, page.locator(".precision-scores button"));
        await expect(
          page.getByRole("button", { name: "Gotowy do strzału", exact: true }),
        ).toHaveCount(0);
        await clickWithoutScrolling(
          page,
          page.getByRole("button", { name: "5 pkt", exact: true }),
        );
        clicks++;
      }
      await expect(
        page.getByRole("heading", { name: "100 / 100 pkt", exact: true }),
      ).toBeVisible();
    }
    expect(clicks).toBe(63);
    const before = (await readStoredState(page)).adventure!.precisionHistory!;
    await page
      .getByRole("button", { name: "Popraw ostatni wynik", exact: true })
      .click();
    await expect(
      page.getByText("STRZAŁ 20 / 20", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "0 pkt", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "95 / 100 pkt", exact: true }),
    ).toBeVisible();
    const after = (await readStoredState(page)).adventure!.precisionHistory!;
    expect(after).toHaveLength(3);
    expect(after[2].id).toBe(before[2].id);
    expect(after[2].completedAt).toBe(before[2].completedAt);
    expect(after[2].scores).toHaveLength(20);
    expect(after[2].scores[19]).toBe(0);
  });

  test("pair final correction survives reload, replaces the same result and recalculates the winner", async ({
    page,
  }) => {
    await page.goto("/adventure/duel");
    await page
      .getByRole("button", { name: "Rozpocznij trening w parze", exact: true })
      .click();
    await inThumbView(page, page.locator(".field-duel .result-grid button"));
    for (let i = 0; i < 6; i++)
      await page
        .getByRole("button", { name: "Ponad 100 cm +0 pkt", exact: true })
        .click();
    await expect(
      page.getByRole("heading", { name: "Remis!", exact: true }),
    ).toBeVisible();
    const before = (await readStoredState(page)).adventure!.duelHistory![0];
    await page
      .getByRole("button", { name: "Popraw ostatni wynik", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Teraz: Gracz 2", exact: true }),
    ).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Wygrywa Gracz 2", exact: true }),
    ).toBeVisible();
    const after = (await readStoredState(page)).adventure!.duelHistory!;
    expect(after).toHaveLength(1);
    expect(after[0].id).toBe(before.id);
    expect(after[0].completedAt).toBe(before.completedAt);
    expect(after[0].scores).toHaveLength(6);
    expect(after[0].scores[5]).toEqual({ player: 1, points: 3 });
  });

  test("timed precision keeps start/stop; an old untimed aiming draft resumes directly at score entry", async ({
    page,
  }) => {
    await page.goto("/adventure/precision");
    await page
      .getByRole("checkbox", { name: "Ćwicz z limitem 15 minut", exact: true })
      .check();
    await page
      .getByRole("button", {
        name: "Rozpocznij serię 20 strzałów",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Gotowy do strzału", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Rzut oddany", exact: true }),
    ).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: "Rzut oddany", exact: true })
      .click();
    await page.getByRole("button", { name: "3 pkt", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Gotowy do strzału", exact: true }),
    ).toBeVisible();
    const state = structuredClone(emptyState);
    state.adventure = {
      precisionDraft: {
        id: "legacy-untimed",
        startedAt: new Date().toISOString(),
        timed: false,
        elapsedMs: 0,
        scores: [],
        phase: "aim",
        shotStartedAt: new Date().toISOString(),
      },
    };
    await replaceStoredState(page, state);
    await page.reload();
    await page.getByRole("button", { name: "3 pkt", exact: true }).click();
    await expect(
      page.getByText("STRZAŁ 2 / 20", { exact: true }),
    ).toBeVisible();
    expect((await readStoredState(page)).adventure!.precisionDraft!.phase).toBe(
      "score",
    );
  });
  test("a timed series ended after timeout can correct its last recorded score without reopening the rest of the plan", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Dzisiaj", exact: true }),
    ).toBeVisible();
    const state = structuredClone(emptyState);
    const saved = {
      id: "expired-partial",
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      scores: [5, 3],
      elapsedMs: 900001,
      phase: "ready" as const,
      timed: true,
    };
    state.adventure = { precisionHistory: [saved] };
    await replaceStoredState(page, state);
    await page.goto("/adventure/precision");
    await page
      .getByRole("button", { name: "Popraw ostatni wynik", exact: true })
      .click();
    await page.getByRole("button", { name: "0 pkt", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "5 / 100 pkt", exact: true }),
    ).toBeVisible();
    const corrected = await readStoredState(page);
    expect(corrected.adventure!.precisionDraft).toBeUndefined();
    expect(corrected.adventure!.precisionHistory).toEqual([
      { ...saved, scores: [5, 0], phase: "ready" },
    ]);
  });
});
