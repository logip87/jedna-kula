# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: critical/field-training.spec.ts >> field training P1 >> 60 untimed precision throws take 63 activations; correcting the last shot replaces the record
- Location: tests/e2e/critical/field-training.spec.ts:193:3

# Error details

```
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 44
Received:    0
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - link "Przejdź do treści" [ref=e4] [cursor=pointer]:
    - /url: "#main-content"
  - generic [ref=e5]:
    - banner [ref=e6]:
      - link "jedna kula" [ref=e7] [cursor=pointer]:
        - /url: /
      - link "Twój profil" [ref=e13] [cursor=pointer]:
        - /url: /profile
    - main [ref=e17]:
      - generic [ref=e18]:
        - link "Plan treningowy" [ref=e19] [cursor=pointer]:
          - /url: /adventure
        - generic [ref=e22]:
          - paragraph [ref=e23]: STRZAŁ 17 / 20
          - 'heading "Figura 5: Świnka" [level=1] [ref=e24]'
          - paragraph [ref=e25]: 6 m do brzegu koła celu · 80 pkt
        - progressbar "Postęp serii strzałów" [ref=e26]
        - generic [ref=e27]:
          - img "Figura 5, widok z góry. Rzut od dołu. Biała kula celu, ciemne przeszkody, mała pomarańczowa świnka." [ref=e28]
          - generic [ref=e32]:
            - paragraph [ref=e33]: Świnka 20 cm od bliższej krawędzi.
            - text: Rzut od dołu. Schemat bez skali.
        - heading "Wynik strzału" [level=2] [ref=e34]
        - paragraph [ref=e35]: Pierwsze lądowanie musi być całkowicie wewnątrz koła. Za nieważny strzał wpisz 0.
        - generic [ref=e36]:
          - button [disabled] [ref=e37]:
            - strong [ref=e38]: "0"
            - text: pkt
          - button [disabled] [ref=e39]:
            - strong [ref=e40]: "3"
            - text: pkt
          - button [disabled] [ref=e41]:
            - strong [ref=e42]: "5"
            - text: pkt
        - button "Popraw ostatni wynik" [disabled] [ref=e43]
        - group [ref=e47]:
          - generic "Punktacja i wyjątki" [ref=e48] [cursor=pointer]
        - button "Zakończ serię wcześniej" [ref=e49] [cursor=pointer]
        - region "Zasady awansu" [ref=e50]:
          - heading "Zasady zaliczenia" [level=2] [ref=e51]
          - paragraph [ref=e52]: Strzał precyzyjny ma ustaloną kolejność figur i odległości 6–9 m. Kolejny dystans wynika z planu, bez progu skuteczności. Wyniki tego trybu nie uruchamiają awansu w zwykłym treningu.
  - navigation "Nawigacja główna" [ref=e53]:
    - link "Dzisiaj" [ref=e54] [cursor=pointer]:
      - /url: /
    - link "Trening" [ref=e60] [cursor=pointer]:
      - /url: /training
    - link "Licznik meczu" [ref=e67] [cursor=pointer]:
      - /url: /match
    - link "Postęp" [ref=e76] [cursor=pointer]:
      - /url: /progress
    - link "Więcej" [ref=e81] [cursor=pointer]:
      - /url: /more
```

# Test source

```ts
  1   | import { expect, test, type Locator, type Page } from "@playwright/test";
  2   | import { emptyState } from "../../../src/domain";
  3   | import { readStoredState, replaceStoredState } from "../../support/indexeddb";
  4   | import { beginTraining, cachedApp } from "../../support/training";
  5   | 
  6   | // isVisible() does not mean a button is inside the viewport. Check before click,
  7   | // since Playwright would otherwise scroll it into view and hide the regression.
  8   | async function inThumbView(page: Page, controls: Locator) {
  9   |   await expect(controls.first()).toBeVisible();
  10  |   const boxes = await controls.evaluateAll((elements) =>
  11  |     elements.map((e) => {
  12  |       const r = e.getBoundingClientRect();
  13  |       const nav = document
  14  |         .querySelector(".bottom-nav")
  15  |         ?.getBoundingClientRect();
  16  |       return {
  17  |         top: r.top,
  18  |         bottom: r.bottom,
  19  |         width: r.width,
  20  |         height: r.height,
  21  |         limit: nav ? Math.min(innerHeight, nav.top) : innerHeight,
  22  |       };
  23  |     }),
  24  |   );
  25  |   expect(boxes.length).toBeGreaterThan(0);
  26  |   for (const box of boxes) {
  27  |     expect(box.top).toBeGreaterThanOrEqual(0);
  28  |     expect(box.bottom).toBeLessThanOrEqual(box.limit);
> 29  |     expect(box.width).toBeGreaterThanOrEqual(44);
      |                       ^ Error: expect(received).toBeGreaterThanOrEqual(expected)
  30  |     expect(box.height).toBeGreaterThanOrEqual(44);
  31  |   }
  32  |   expect(await page.evaluate(() => scrollY)).toBe(0);
  33  | }
  34  | 
  35  | test.describe("field training P1", { tag: "@showcase" }, () => {
  36  |   // Match the viewport used for the field audit, including geometry assertions.
  37  |   test.use({ viewport: { width: 412, height: 915 } });
  38  |   test.beforeEach(async ({ page }) => {
  39  |     await page.addInitScript(() => {
  40  |       localStorage.setItem("jedna-kula-analytics-consent", "off");
  41  |     });
  42  |   });
  43  | 
  44  |   for (const length of [6, 20]) {
  45  |     test(`60 throws in series of ${length}: one click per throw, no entry scrolling`, async ({
  46  |       page,
  47  |       context,
  48  |     }) => {
  49  |       test.setTimeout(90_000);
  50  |       if (length === 20) {
  51  |         await cachedApp(page);
  52  |         await context.setOffline(true);
  53  |       } else {
  54  |         await page.goto("/");
  55  |       }
  56  |       await page
  57  |         .getByLabel("Liczba rzutów", { exact: true })
  58  |         .selectOption(String(length));
  59  |       await page
  60  |         .getByRole("button", { name: "ZACZNIJ TRENING", exact: true })
  61  |         .click();
  62  |       let clicks = 1;
  63  |       for (let series = 0; series < 60 / length; series++) {
  64  |         await expect(
  65  |           page.getByText(`Rzut 1 / ${length}`, { exact: true }),
  66  |         ).toBeVisible();
  67  |         const controls = page.locator(".throw-controls button");
  68  |         await inThumbView(page, controls);
  69  |         const initial = await page.locator(".result-grid").boundingBox();
  70  |         for (let i = 0; i < length; i++) {
  71  |           await inThumbView(page, controls);
  72  |           const box = await page.locator(".result-grid").boundingBox();
  73  |           expect(box!.y).toBeCloseTo(initial!.y, 1);
  74  |           await page
  75  |             .getByRole("button", {
  76  |               name: i % 2 ? "0–30 cm +3 pkt" : "Ponad 100 cm +0 pkt",
  77  |               exact: true,
  78  |             })
  79  |             .click();
  80  |           clicks++;
  81  |         }
  82  |         const lastSeries = series === 60 / length - 1;
  83  |         const action = page.getByRole("button", {
  84  |           name: lastSeries ? "Zapisz wynik" : "Zapisz i kolejna seria",
  85  |           exact: true,
  86  |         });
  87  |         await inThumbView(page, action);
  88  |         await action.click();
  89  |         clicks++;
  90  |         if (lastSeries) {
  91  |           await expect(
  92  |             page.getByText("ZAPISANY TRENING", { exact: true }),
  93  |           ).toBeVisible();
  94  |         } else {
  95  |           await expect(
  96  |             page.getByText(`Rzut 1 / ${length}`, { exact: true }),
  97  |           ).toBeVisible();
  98  |           const saved = await readStoredState(page);
  99  |           expect(saved.sessions).toHaveLength(series + 1);
  100 |           expect(saved.draft?.plan).toEqual(saved.sessions.at(-1)?.plan);
  101 |           expect(saved.draft?.results).toEqual([]);
  102 |           expect(saved.draft?.id).not.toBe(saved.sessions.at(-1)?.id);
  103 |         }
  104 |       }
  105 |       const stored = await readStoredState(page);
  106 |       expect(stored.sessions).toHaveLength(60 / length);
  107 |       expect(stored.sessions.flatMap((s) => s.results)).toHaveLength(60);
  108 |       expect(stored.sessions.reduce((sum, s) => sum + s.score, 0)).toBe(90);
  109 |       expect(stored.draft).toBeNull();
  110 |       expect(clicks).toBe(length === 6 ? 71 : 64);
  111 |     });
  112 |   }
  113 | 
  114 |   for (const id of ["shoot-basic", "boundary", "lob", "test-target"]) {
  115 |     test(`${id}: result and correction stay in the viewport`, async ({
  116 |       page,
  117 |     }) => {
  118 |       await beginTraining(page, id);
  119 |       await inThumbView(page, page.locator(".throw-controls button"));
  120 |       if (id === "lob")
  121 |         await page
  122 |           .getByRole("button", { name: "Tak, w kole", exact: true })
  123 |           .click();
  124 |       await page.locator(".result-grid button").last().click();
  125 |       await inThumbView(page, page.locator(".throw-controls button"));
  126 |       await page
  127 |         .getByRole("button", { name: "Cofnij ostatni rzut", exact: true })
  128 |         .click();
  129 |       expect((await readStoredState(page)).draft?.results).toHaveLength(0);
```