import { expect, test } from "@playwright/test";
import { readStoredState } from "../../support/indexeddb";

test("first contact: beginner starts without setup gates and understands the saved result", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "Dzisiaj", level: 1 });
  await expect(heading).toHaveClass("sr-only");
  await expect(
    page.getByText(/Dla początkujących i graczy klubowych/),
  ).toHaveCount(0);
  await expect(page.getByText("Blisko celu.", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Uzupełnij profil" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Opcjonalny pomiar użycia" }),
  ).toHaveCount(0);
  const start = page.getByRole("button", {
    name: "ZACZNIJ TRENING",
    exact: true,
  });
  const help = page.getByRole("link", {
    name: "Pierwszy raz? Jak przygotować ćwiczenie",
    exact: true,
  });
  const helpBox = await help.boundingBox();
  const button = await start.boundingBox();
  const nav = await page
    .getByRole("navigation", { name: "Nawigacja główna" })
    .boundingBox();
  expect(button!.y + button!.height).toBeLessThanOrEqual(nav!.y);
  expect(helpBox!.y).toBeGreaterThanOrEqual(0);
  expect(helpBox!.y + helpBox!.height).toBeLessThanOrEqual(nav!.y);
  expect(helpBox!.height).toBeGreaterThanOrEqual(44);
  if (process.env.CI)
    await page.screenshot({
      path: testInfo.outputPath("first-contact-start.png"),
    });
  await start.click();
  await expect(page.getByText(/Zmierz odległość kuli od świnki/)).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("region", { name: "Opcjonalny pomiar użycia" }),
  ).toHaveCount(0);
  for (const result of [
    "0–30 cm +3 pkt",
    "31–60 cm +2 pkt",
    "61–100 cm +1 pkt",
    "Ponad 100 cm +0 pkt",
    "0–30 cm +3 pkt",
    "31–60 cm +2 pkt",
  ]) {
    await page.getByRole("button", { name: result, exact: true }).click();
  }
  await expect(
    page.getByText("4/6 do 60 cm (67%)", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Punkty: 11/18 · 61% możliwych punktów", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Cel 30 cm: 2/6 kul", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Wynik serii", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  const summaryNav = await page
    .getByRole("navigation", { name: "Nawigacja główna" })
    .boundingBox();
  const metricBox = await page
    .getByRole("region", { name: "Wynik serii", exact: true })
    .boundingBox();
  expect(metricBox!.y + metricBox!.height).toBeLessThanOrEqual(summaryNav!.y);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.getByRole("heading", { name: "Twój punkt startowy" }),
  ).toBeVisible();
  await expect(page.getByText(/Seria ukończona. Zapisz wynik/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Zapisz wynik", exact: true }),
  ).toHaveClass("button");
  const saveBox = await page
    .getByRole("button", { name: "Zapisz wynik", exact: true })
    .boundingBox();
  expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(summaryNav!.y);
  if (process.env.CI)
    await page.screenshot({
      path: testInfo.outputPath("first-contact-summary.png"),
    });
  await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  await expect(
    page.getByText("ZAPISANY TRENING", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Powtórz ten trening", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Uzupełnij profil" }),
  ).toBeVisible();
  await page.reload();
  const saved = await readStoredState(page);
  expect(saved.sessions).toHaveLength(1);
  expect(saved.sessions[0].results).toHaveLength(6);
  expect(saved.draft).toBeNull();
  await page
    .getByRole("link", { name: "Dodaj do ekranu telefonu", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Dodaj do ekranu telefonu",
      exact: true,
    }),
  ).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "iPhone · Safari", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Android · Chrome", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Nawigacja główna" })
    .getByRole("link", { name: "Trening", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wybierz kolejną serię", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("NA PODSTAWIE TWOICH WYNIKÓW", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText(/Mamy jeszcze za mało danych/)).toHaveCount(0);
  await expect(
    page.getByText("Powtórz znany wariant w tych samych warunkach.", {
      exact: true,
    }),
  ).toBeVisible();
});

test("optional basics take two clicks to a ready session and never replace an existing draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page
    .getByRole("link", {
      name: "Pierwszy raz? Jak przygotować ćwiczenie",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("link", { name: "Zmień ustawienia", exact: true }),
  ).toHaveAttribute("href", "/training/point-basic?level=easy");
  await page
    .getByRole("button", { name: "Mój pierwszy trening", exact: true })
    .click();
  await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  const first = (await readStoredState(page)).draft!;
  expect(first).toMatchObject({
    drillId: "point-basic",
    difficulty: "łatwy",
    targetSize: 100,
    results: [],
  });
  expect(first.plan).toHaveLength(6);
  expect(first.plan.every((a) => a.mode === "point" && a.distance === 6)).toBe(
    true,
  );
  await page
    .getByRole("button", { name: "31–60 cm +2 pkt", exact: true })
    .click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  await page.goto("/start");
  await page
    .getByRole("button", { name: "Wznów rozpoczęty trening", exact: true })
    .click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  const resumed = (await readStoredState(page)).draft!;
  expect(resumed.id).toBe(first.id);
  expect(resumed.results).toHaveLength(1);
  expect(resumed.score).toBe(2);
});

test("the first training in the empty library also starts directly", async ({
  page,
}) => {
  await page.goto("/training");
  await page
    .getByRole("button", { name: "Mój pierwszy trening", exact: true })
    .click();
  await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  expect((await readStoredState(page)).draft?.drillId).toBe("point-basic");
});

test("first contact: experienced player changes discipline and distance without an introduction", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Strzał", exact: true }).click();
  const help = page.getByText("Jak ćwiczyć?", { exact: true });
  const scoring = page.getByText(
    /Samo dotknięcie daje 1 punkt, ale nie jest trafieniem/,
  );
  await help.click();
  await expect(scoring).toBeVisible();
  await help.click();
  await page.getByLabel("Odległość", { exact: true }).selectOption("8");
  await page
    .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
    .click();
  await expect(page).toHaveURL(/\/session$/);
  const draft = (await readStoredState(page)).draft!;
  expect(draft.plan).toHaveLength(6);
  expect(draft.plan.every((a) => a.mode === "shoot" && a.distance === 8)).toBe(
    true,
  );
  await expect(scoring).toHaveCount(0);
  for (const result of [
    "Carreau +3 pkt",
    "Trafienie z nieba +2 pkt",
    "Dotknięcie po ziemi +1 pkt",
    "Chybienie +0 pkt",
    "Trafienie z nieba +2 pkt",
    "Chybienie +0 pkt",
  ]) {
    await page.getByRole("button", { name: result, exact: true }).click();
  }
  await expect(
    page.getByText("3/6 trafień (50%)", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Punkty: 8/18 · 44% możliwych punktów", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  await expect(
    page.getByText("ZAPISANY TRENING", { exact: true }),
  ).toBeVisible();
});

for (const outcome of ["accepted", "dismissed", "error"] as const) {
  test(`installation: ${outcome} consumes the prompt once and keeps manual help available`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/more");
    await expect(page.locator(".more-links a[href='/match']")).toHaveCount(0);
    await page
      .locator(".more-links")
      .getByRole("link", { name: "Ustawienia" })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Dodaj do ekranu telefonu",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Licznik meczu", exact: true }).first(),
    ).toBeInViewport({ ratio: 1 });
    await page.evaluate((choice) => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(event, {
        prompt: async () => {
          if (choice === "error") throw new Error("Unavailable");
        },
        userChoice: Promise.resolve({ outcome: choice }),
      });
      window.dispatchEvent(event);
    }, outcome);
    await page
      .getByRole("button", { name: "Zainstaluj aplikację", exact: true })
      .click();
    const text =
      outcome === "accepted"
        ? /Instalacja została zaakceptowana/
        : outcome === "dismissed"
          ? /Możesz dodać aplikację później/
          : /Przeglądarka nie otworzyła instalacji/;
    await expect(
      page.getByRole("status").filter({ hasText: text }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Zainstaluj aplikację", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "iPhone · Safari", exact: true }),
    ).toBeVisible();
    if (outcome === "accepted") {
      await page.evaluate(() =>
        window.dispatchEvent(new Event("appinstalled")),
      );
      await expect(
        page.getByText(/Jedna Kula jest już uruchomiona jako aplikacja/),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "iPhone · Safari", exact: true }),
      ).toHaveCount(0);
    }
  });
}

test("chapter checks start with the task and retain an accessible title", async ({
  page,
}) => {
  await page.goto("/coach/boss");
  const heading = page.getByRole("heading", {
    level: 1,
    name: "Sprawdziany rozdziałów",
  });
  await expect(heading).toHaveCSS("position", "absolute");
  await expect(page.getByText(/Każde 5 ukończonych misji/)).toHaveCount(0);
  const task = page.getByText(/10 kul, cel 6 trafień/).first();
  await expect(task).toBeInViewport();
  expect((await task.boundingBox())!.y).toBeLessThan(200);
});
