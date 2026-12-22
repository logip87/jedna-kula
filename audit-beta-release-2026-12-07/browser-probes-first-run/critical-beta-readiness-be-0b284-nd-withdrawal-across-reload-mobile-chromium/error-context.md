# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: critical/beta-readiness.spec.ts >> beta audit: default privacy, refusal, opt-in and withdrawal across reload
- Location: tests/e2e/critical/beta-readiness.spec.ts:22:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Historia', exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: 'Historia', exact: true }) with timeout 5000ms
  - waiting for getByRole('heading', { name: 'Historia', exact: true })

```

```yaml
- link "Przejdź do treści":
  - /url: "#main-content"
- banner:
  - link "jedna kula":
    - /url: /
    - img
    - text: jedna kula
  - link "Twój profil":
    - /url: /profile
    - img
- main:
  - paragraph: KAŻDY TRENING SIĘ LICZY
  - heading "Historia treningów" [level=1]
  - paragraph: Twoje wyniki zapisane na tym urządzeniu.
  - status: Pokazano 1 z 1 zapisów.
  - region "grudzień 2026":
    - heading "grudzień 2026" [level=2]
    - link "Puenta podstawowa 7 grudnia 2026 · 7 m · TRENING 6/6 trafień · 100% skuteczności 18 pkt":
      - /url: /history/c4486404-aea6-4f0b-bab8-d7cc7cf59fb9
      - img
      - heading "Puenta podstawowa" [level=3]
      - paragraph: 7 grudnia 2026 · 7 m · TRENING
      - paragraph: 6/6 trafień · 100% skuteczności
      - text: 18 pkt
      - img
- navigation "Nawigacja główna":
  - link "Dzisiaj":
    - /url: /
  - link "Trening":
    - /url: /training
  - link "Licznik meczu":
    - /url: /match
  - link "Postęp":
    - /url: /progress
  - link "Więcej":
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
  19  |   expect((await readStoredState(page)).sessions).toHaveLength(1);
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
> 45  |   await expect(page.getByRole("heading", { name: "Historia", exact: true })).toBeVisible();
      |                                                                              ^ Error: expect(locator).toBeVisible() failed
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
  120 |   const origin = `http://127.0.0.1:${address.port}`;
  121 |   try {
  122 |     await page.goto(`${origin}/training/point-basic`);
  123 |     await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
  124 |     await finishPointing(page);
  125 |     const oldState = await readStoredState(page);
  126 |     await page.goto(`${origin}/training/point-basic`);
  127 |     await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
  128 |     await page.getByRole("button", { name: "0–30 cm +3 pkt", exact: true }).click();
  129 |     await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  130 |     await page.evaluate(() => navigator.serviceWorker.ready);
  131 |     await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  132 |     const before = await readStoredState(page);
  133 |     root = nextRoot;
  134 |     await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
  135 |     await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
  136 |     await page.reload();
  137 |     await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  138 |     expect(await readStoredState(page)).toEqual(before);
  139 |     await expect(page.getByRole("button", { name: "Odśwież aplikację", exact: true })).toHaveCount(0);
  140 |     for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "0–30 cm +3 pkt", exact: true }).click();
  141 |     await page.getByRole("button", { name: "Zapisz wynik", exact: true }).click();
  142 |     await expect(page.getByText("ZAPISANY TRENING", { exact: true })).toBeVisible();
  143 |     await expect(page.getByRole("button", { name: "Odśwież aplikację", exact: true })).toBeVisible();
  144 |     const saved = await readStoredState(page);
  145 |     const oldEntry = await page.locator("script[type=module]").getAttribute("src");
```