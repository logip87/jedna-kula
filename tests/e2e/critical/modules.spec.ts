import { expect, test } from "@playwright/test";

test("@showcase mental lesson is completed and persists", async ({ page }) => {
  await page.goto("/lessons/one");
  await page.getByRole("button", { name: "Zaliczone · zapamiętuję" }).click();
  await expect(
    page.getByRole("button", { name: "Zaliczone", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Zaliczone", exact: true }),
  ).toBeDisabled();
});

test("@showcase body practice resumes and saves progress", async ({ page }) => {
  await page.goto("/coach/practice/physical");
  await page
    .getByRole("button", { name: "Zacznij moduł", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Wykonane · następny krok", exact: true })
    .click();
  await expect(page.getByText(/Około 5 min · krok 2 \/ 6/)).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "Wznów", exact: true }).click();
  await expect(page.getByText(/krok 2 \/ 6/)).toBeVisible();
});

test("@showcase adventure mission records progress and unlocks the next step", async ({
  page,
}) => {
  await page.goto("/adventure");
  await page.getByRole("button", { name: "Krótka seria", exact: true }).click();
  await page.getByRole("button", { name: "10 treningów", exact: true }).click();
  await page.getByRole("button", { name: "Zapisz wybór ścieżki" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Zapisano ścieżkę: 10 treningów · 6 prób.",
  );
  await page.reload();
  await expect(page.locator(".adventure-path-status")).toContainText(
    "0 / 10 misji",
  );
  await page.goto("/adventure/mission/1");
  await page.getByRole("button", { name: "Rozpocznij serię 6 prób" }).click();
  for (let attempt = 0; attempt < 6; attempt++) {
    await page.getByRole("button", { name: "W lewo", exact: true }).click();
    await page
      .getByRole("button", { name: "Ponad 100 cm +0 pkt", exact: true })
      .click();
  }
  await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  await expect(
    page.getByText("Misja zaliczona!", { exact: true }),
  ).toBeVisible();
  await page.goto("/adventure/missions");
  await expect(page.locator(".mission-passport")).toContainText("1 /");
});

test("@showcase tactical decision can be made and is retained", async ({
  page,
}) => {
  await page.goto("/adventure/tactics");
  await page
    .getByRole("button", { name: "Puentuję bliżej", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Puentuję bliżej", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Puentuję bliżej", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

for (const enabled of [false, true]) {
  test(`@showcase mission preserves the player's pointing direction choice (${enabled})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto("/");
    const setup = page.getByText("Ustawienie ćwiczenia i sposób zapisu", {
      exact: true,
    });
    const directions = page.getByRole("checkbox", {
      name: "Zapisuj kierunki rzutów",
      exact: true,
    });
    const start = page.getByRole("button", {
      name: "ZACZNIJ TRENING",
      exact: true,
    });
    const result = page.getByRole("button", {
      name: "Ponad 100 cm +0 pkt",
      exact: true,
    });
    const direction = page.getByRole("button", { name: "W lewo", exact: true });
    const save = page.getByRole("button", {
      name: "Zapisz wynik",
      exact: true,
    });

    await setup.click();
    await directions.setChecked(enabled);
    await start.click();
    for (let i = 0; i < 6; i++) {
      if (enabled) await direction.click();
      await result.click();
    }
    await save.click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();

    await page.goto("/adventure/mission/1");
    const begin = page.getByRole("button", {
      name: /^Rozpocznij serię \d+ prób$/,
    });
    const attempts = Number((await begin.innerText()).match(/\d+/)?.[0]);
    await begin.click();
    await expect(result).toBeDisabled();
    for (let i = 0; i < attempts; i++) {
      await direction.click();
      await result.click();
    }
    await save.click();
    await expect(
      page.getByText("Misja zaliczona!", { exact: true }),
    ).toBeVisible();

    await page.goto("/");
    await setup.click();
    await expect(directions).toBeChecked({ checked: enabled });
    await start.click();
    if (enabled) {
      await expect(result).toBeDisabled();
      await page
        .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
        .click();
    } else {
      await result.click();
    }
    await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();

    await page.goto("/training/point-basic");
    await expect(
      page.getByRole("checkbox", {
        name: "Zapisuj kierunki do mapy rzutów",
        exact: true,
      }),
    ).toBeChecked({ checked: enabled });
  });
}

test("@showcase Today resumes active modules and allows correcting a step and an uncommitted decision", async ({
  page,
}) => {
  await page.goto("/coach/practice/mental");
  await page
    .getByRole("button", { name: "Zacznij moduł", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Wykonane · następny krok", exact: true })
    .click();
  await expect(page.getByText(/krok 2 \/ /i)).toBeVisible();
  await page.goto("/");
  await page
    .getByRole("region", { name: /^Rozpoczęty moduł:/ })
    .getByRole("link", { name: "Wznów", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Wróć do poprzedniego kroku", exact: true })
    .click();
  await expect(page.getByText(/krok 1 \/ /i)).toBeVisible();

  await page.goto("/coach/match");
  await page.getByRole("button", { name: "Zacznij trening decyzji" }).click();
  const choices = page.locator(".tactic-options button");
  await choices.nth(0).click();
  await expect(choices.nth(0)).toHaveAttribute("aria-pressed", "true");
  await choices.nth(1).click();
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.goto("/");
  await page
    .getByRole("region", { name: "Rozpoczęty moduł: Trening decyzji" })
    .getByRole("link", { name: "Wznów", exact: true })
    .click();
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Zapisz rozgrywkę" }).click();
  await expect(page.getByText(/Rozgrywka 2 \/ 6/)).toBeVisible();

  await page.goto("/adventure/duel");
  await page
    .getByRole("button", { name: "Rozpocznij trening w parze" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Teraz: Gracz 1" }),
  ).toBeVisible();
  await page.goto("/adventure/precision");
  await page
    .getByRole("button", { name: "Rozpocznij serię 20 strzałów" })
    .click();
  await expect(
    page.getByRole("button", { name: "0 pkt", exact: true }),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page
      .getByRole("region", { name: "Rozpoczęty moduł: Trening w parze" })
      .getByRole("link", { name: "Wznów" }),
  ).toHaveAttribute("href", "/adventure/duel");
  await page
    .getByRole("region", { name: "Rozpoczęty moduł: Strzał precyzyjny" })
    .getByRole("link", { name: "Wznów" })
    .click();
  await expect(
    page.getByRole("button", { name: "0 pkt", exact: true }),
  ).toBeVisible();
});
