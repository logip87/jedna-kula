# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: critical/beta-readiness.spec.ts >> beta audit: a stale second tab must not erase a saved training
- Location: tests/e2e/critical/beta-readiness.spec.ts:8:1

# Error details

```
Error: expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - link "Przejdź do treści" [ref=f1e4] [cursor=pointer]:
    - /url: "#main-content"
  - generic [ref=f1e5]:
    - banner [ref=f1e6]:
      - link "jedna kula" [ref=f1e7] [cursor=pointer]:
        - /url: /
      - link "Twój profil" [ref=f1e13] [cursor=pointer]:
        - /url: /profile
    - main [ref=f1e17]:
      - link "Wróć" [ref=f1e18] [cursor=pointer]:
        - /url: /history
      - generic [ref=f1e21]:
        - paragraph [ref=f1e22]: ZAPISANY TRENING
        - heading "Puenta podstawowa" [level=1] [ref=f1e23]
        - paragraph [ref=f1e24]: 7 grudnia 2026
      - region "Podsumowanie treningu" [ref=f1e25]:
        - region "Wynik serii" [ref=f1e26]:
          - paragraph [ref=f1e27]: WYNIK SERII
          - paragraph [ref=f1e28]:
            - generic [ref=f1e29]: 6/6
            - text: do 60 cm
            - generic [ref=f1e30]: (100%)
          - paragraph [ref=f1e31]:
            - text: "Cel 30 cm:"
            - generic [ref=f1e32]: 6/6
            - text: kul
          - paragraph [ref=f1e33]:
            - text: "Punkty:"
            - generic [ref=f1e34]: 18/18
            - text: · 100% możliwych punktów
        - group [ref=f1e35]:
          - generic "Jak rozumieć wynik?" [ref=f1e36] [cursor=pointer]
        - generic [ref=f1e38]:
          - heading "Twój punkt startowy" [level=2] [ref=f1e39]
          - paragraph [ref=f1e40]: Masz punkt startowy. Powtórz ten trening na tym samym dystansie i z takim samym celem, aby zbierać porównywalne wyniki.
          - group [ref=f1e41]:
            - generic "Kiedy zobaczę porównanie i trend?" [ref=f1e42] [cursor=pointer]
      - generic [ref=f1e43]:
        - heading "Co dalej? Powtórz w tych samych warunkach" [level=2] [ref=f1e44]
        - paragraph [ref=f1e45]: Ten sam plan, dystanse, cel i poziom. Zbierzesz wyniki do porównania.
        - paragraph [ref=f1e46]:
          - generic [ref=f1e47]: 7 m · 6 rzutów
        - button "Powtórz ten trening" [ref=f1e48] [cursor=pointer]
        - button "Pokonaj siebie w tych warunkach" [ref=f1e49] [cursor=pointer]
      - generic [ref=f1e50]:
        - heading "Wróć do treningu z ekranu telefonu" [level=2] [ref=f1e51]
        - paragraph [ref=f1e52]: Możesz dodać ikonę Jednej Kuli. Instalacja jest opcjonalna.
        - link "Dodaj do ekranu telefonu" [ref=f1e53] [cursor=pointer]:
          - /url: /more#install
      - group [ref=f1e54]:
        - generic "Zobacz szczegóły" [ref=f1e55] [cursor=pointer]
      - group [ref=f1e56]:
        - generic "Twoja głowa podczas treningu" [ref=f1e57] [cursor=pointer]
      - group [ref=f1e58]:
        - generic "Wszystkie rzuty (6)" [ref=f1e59] [cursor=pointer]
      - link "Zakończ" [ref=f1e60] [cursor=pointer]:
        - /url: /
      - region "Anonimowa analityka beta" [ref=f1e63]:
        - paragraph [ref=f1e64]: Podczas testów zbieramy anonimowe informacje o użyciu aplikacji, aby poprawiać jej działanie. Nie zbieramy wyników treningowych ani danych osobowych.
        - button "Pomóż anonimowo" [ref=f1e65] [cursor=pointer]
        - button "Nie teraz" [ref=f1e66] [cursor=pointer]
      - region "Uzupełnij profil" [ref=f1e67]:
        - generic [ref=f1e71]:
          - generic [ref=f1e72]: Uzupełnij profil
          - text: Dopasuj podpowiedzi do poziomu gry i swojego celu. Profil jest opcjonalny; możesz go uzupełnić później w „Twój profil”.
        - generic [ref=f1e73]:
          - link "Uzupełnij" [ref=f1e74] [cursor=pointer]:
            - /url: /profile
          - button "Później" [ref=f1e75] [cursor=pointer]
  - navigation "Nawigacja główna" [ref=f1e76]:
    - link "Dzisiaj" [ref=f1e77] [cursor=pointer]:
      - /url: /
    - link "Trening" [ref=f1e83] [cursor=pointer]:
      - /url: /training
    - link "Licznik meczu" [ref=f1e90] [cursor=pointer]:
      - /url: /match
    - link "Postęp" [ref=f1e99] [cursor=pointer]:
      - /url: /progress
    - link "Więcej" [ref=f1e104] [cursor=pointer]:
      - /url: /more
```

# Test source

```ts
  1   | import { test, expect } from "@playwright/test";
  2   | import { createServer } from "node:http";
  3   | import { readFile } from "node:fs/promises";
  4   | import { resolve, extname } from "node:path";
  5   | import { beginTraining, finishPointing, cachedApp } from "../../support/training";
  6   | import { readStoredState } from "../../support/indexeddb";
  7   | 
  8   | test("beta audit: a stale second tab must not erase a saved training", async ({ page, context }) => {
  9   |   await page.goto("/");
  10  |   await expect(page.getByRole("heading", { name: "Dzisiaj", exact: true })).toBeVisible();
  11  |   const second = await context.newPage();
  12  |   await second.goto("/profile");
  13  |   await second.getByLabel("Jak masz na imię?").fill("Beta tester");
  14  |   await beginTraining(page);
  15  |   await finishPointing(page);
  16  |   expect((await readStoredState(page)).sessions).toHaveLength(1);
  17  |   await second.getByRole("button", { name: "Zapisz profil", exact: true }).click();
  18  |   await expect(second.getByRole("status")).toHaveText("Profil zapisany.");
> 19  |   expect((await readStoredState(page)).sessions).toHaveLength(1);
      |                                                  ^ Error: expect(received).toHaveLength(expected)
  20  | });
  21  | 
  22  | test("beta audit: default privacy, refusal, opt-in and withdrawal across reload", async ({ page }) => {
  23  |   const requests: unknown[] = [];
  24  |   await page.route("**/api/analytics.php", async route => {
  25  |     requests.push(route.request().postDataJSON());
  26  |     await route.fulfill({ status: 202, json: { ok: true } });
  27  |   });
  28  |   await page.goto("/settings");
  29  |   const consent = page.getByRole("checkbox", { name: "Zbieraj anonimowe dane o użyciu" });
  30  |   await expect(consent).not.toBeChecked();
  31  |   await beginTraining(page);
  32  |   await finishPointing(page);
  33  |   expect(requests).toEqual([]);
  34  |   await page.goto("/");
  35  |   await page.getByRole("button", { name: "Nie teraz", exact: true }).click();
  36  |   await page.goto("/settings");
  37  |   await consent.check();
  38  |   await page.goto("/history");
  39  |   await expect.poll(() => requests.length).toBeGreaterThan(0);
  40  |   await page.goto("/settings");
  41  |   await consent.uncheck();
  42  |   const count = requests.length;
  43  |   await page.goto("/history");
  44  |   await page.reload();
  45  |   await expect(page.getByRole("heading", { name: "Historia", exact: true })).toBeVisible();
  46  |   expect(requests).toHaveLength(count);
  47  |   expect(await page.evaluate(() => localStorage.getItem("jedna-kula-analytics-queue"))).toBeNull();
  48  | });
  49  | 
  50  | test("beta audit: failed analytics does not block saving a training", async ({ page }) => {
  51  |   await page.addInitScript(() => localStorage.setItem("jedna-kula-analytics-consent", "on"));
  52  |   await page.route("**/api/analytics.php", route => route.abort("failed"));
  53  |   await beginTraining(page);
  54  |   await finishPointing(page);
  55  |   expect((await readStoredState(page)).sessions[0].score).toBe(18);
  56  | });
  57  | 
  58  | test("beta audit: failed training write remains retryable", async ({ page }) => {
  59  |   await beginTraining(page);
  60  |   await page.evaluate(() => {
  61  |     const original = IDBObjectStore.prototype.put;
  62  |     IDBObjectStore.prototype.put = function (...args) {
  63  |       IDBObjectStore.prototype.put = original;
  64  |       if (this.name === "state") throw new DOMException("Full", "QuotaExceededError");
  65  |       return original.apply(this, args);
  66  |     };
  67  |   });
  68  |   const button = page.getByRole("button", { name: "0–30 cm +3 pkt", exact: true });
  69  |   await button.click();
  70  |   await expect(page.getByRole("alert")).toContainText("Nie udało się zapisać danych");
  71  |   await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  72  |   expect((await readStoredState(page)).draft?.results).toHaveLength(0);
  73  |   await button.click();
  74  |   await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  75  |   expect((await readStoredState(page)).draft?.results).toHaveLength(1);
  76  | });
  77  | 
  78  | test("beta audit: feedback retains text on server failure and sends no history", async ({ page, context }) => {
  79  |   let payload: Record<string, unknown> | undefined;
  80  |   await page.route("**/api/feedback.php", async route => {
  81  |     if (route.request().method() === "GET") await route.fulfill({ json: { csrf: "audit-token" } });
  82  |     else {
  83  |       payload = route.request().postDataJSON();
  84  |       await route.fulfill({ status: 503, json: { error: "Serwer nie mógł wysłać wiadomości." } });
  85  |     }
  86  |   });
  87  |   await page.goto("/feedback");
  88  |   const message = "Nie mogę znaleźć zapisanego treningu — test lokalny, bez wysyłki.";
  89  |   await page.getByLabel("Twoje zgłoszenie").fill(message);
  90  |   await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  91  |   await expect(page.getByRole("alert")).toContainText("Serwer nie mógł wysłać");
  92  |   await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  93  |   expect(Object.keys(payload!).sort()).toEqual(["csrf", "email", "kind", "message", "website"]);
  94  |   await context.setOffline(true);
  95  |   await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  96  |   await expect(page.getByRole("alert")).toContainText("potrzebujesz internetu");
  97  |   await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  98  | });
  99  | 
  100 | test("beta audit: actual October release updates to current build preserving history and draft", async ({ page, context }) => {
  101 |   test.setTimeout(60_000);
  102 |   const oldRoot = resolve("release/backup-cal-20261026T205920208989Z");
  103 |   const nextRoot = resolve("dist");
  104 |   let root = oldRoot;
  105 |   const types: Record<string, string> = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".pdf": "application/pdf" };
  106 |   const server = createServer(async (req, res) => {
  107 |     const pathname = new URL(req.url!, "http://localhost").pathname;
  108 |     const file = pathname === "/" || !extname(pathname) ? "/index.html" : pathname;
  109 |     if (file.includes("..")) { res.writeHead(403).end(); return; }
  110 |     res.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream");
  111 |     res.setHeader("Cache-Control", "no-cache");
  112 |     try { res.end(await readFile(resolve(root, `.${file}`))); }
  113 |     catch {
  114 |       try { res.end(await readFile(resolve(oldRoot, `.${file}`))); }
  115 |       catch { res.writeHead(404).end(); }
  116 |     }
  117 |   });
  118 |   await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  119 |   const address = server.address() as { port: number };
```