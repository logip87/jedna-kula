import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, extname, dirname } from "node:path";
import { gunzipSync } from "node:zlib";
import { beginTraining, finishPointing } from "../../support/training";
import { readStoredState } from "../../support/indexeddb";

test("@showcase beta readiness: a stale second tab must not erase a saved training", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dzisiaj", exact: true }),
  ).toBeVisible();
  const second = await context.newPage();
  await second.goto("/profile");
  await second.getByLabel("Jak masz na imię?").fill("Beta tester");
  await beginTraining(page);
  await finishPointing(page);
  expect((await readStoredState(page)).sessions).toHaveLength(1);
  await second
    .getByRole("button", { name: "Zapisz profil", exact: true })
    .click();
  await expect(second.getByRole("alert")).toContainText(
    "Dane zmieniły się w innej karcie",
  );
  await second
    .getByRole("button", { name: "Wczytaj aktualne dane", exact: true })
    .click();
  await second
    .getByLabel("Jak masz na imię?")
    .fill("Beta tester po odświeżeniu");
  await second
    .getByRole("button", { name: "Zapisz profil", exact: true })
    .click();
  await expect(second.getByRole("status")).toHaveText("Profil zapisany.");
  expect((await readStoredState(page)).sessions).toHaveLength(1);
});

test("@showcase beta readiness: default privacy, refusal, opt-in and withdrawal across reload", async ({
  page,
}) => {
  const requests: unknown[] = [];
  await page.route("**/api/analytics.php", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status: 202, json: { ok: true } });
  });
  await page.goto("/settings");
  const consent = page.getByRole("checkbox", { name: "Zbieraj dane o użyciu" });
  await expect(consent).not.toBeChecked();
  await beginTraining(page);
  await finishPointing(page);
  expect(requests).toEqual([]);
  await page.goto("/");
  await page.getByRole("button", { name: "Nie teraz", exact: true }).click();
  await page.goto("/settings");
  await consent.check();
  await page.goto("/history");
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  await page.goto("/settings");
  await consent.uncheck();
  const count = requests.length;
  await page.goto("/history");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Historia treningów", exact: true }),
  ).toBeVisible();
  expect(requests).toHaveLength(count);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("jedna-kula-analytics-queue"),
    ),
  ).toBeNull();
});

test("@showcase beta readiness: failed analytics does not block saving a training", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("jedna-kula-analytics-consent", "on"),
  );
  await page.route("**/api/analytics.php", (route) => route.abort("failed"));
  await beginTraining(page);
  await finishPointing(page);
  expect((await readStoredState(page)).sessions[0].score).toBe(18);
});

test("@showcase beta readiness: failed training write remains retryable", async ({
  page,
}) => {
  await beginTraining(page);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = original;
      if (this.name === "state")
        throw new DOMException("Full", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  const button = page.getByRole("button", {
    name: "0–30 cm +3 pkt",
    exact: true,
  });
  await button.click();
  await expect(page.getByRole("alert")).toContainText(
    "Nie udało się zapisać danych",
  );
  await expect(page.getByText("Rzut 1 / 6", { exact: true })).toBeVisible();
  expect((await readStoredState(page)).draft?.results).toHaveLength(0);
  await button.click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  expect((await readStoredState(page)).draft?.results).toHaveLength(1);
});

test("@showcase beta readiness: the actual downloaded file restores history and draft with a recovery copy", async ({
  page,
}) => {
  await beginTraining(page);
  await finishPointing(page);
  await beginTraining(page);
  await page
    .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
    .click();
  await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
  const before = await readStoredState(page);
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Pobierz kopię", exact: true })
    .click();
  const download = await downloading;
  const raw = await readFile((await download.path())!, "utf8");
  expect(JSON.parse(raw).data).toEqual(before);
  await page.goto("/profile");
  await page.getByLabel("Jak masz na imię?").fill("Zmiana po eksporcie");
  await page
    .getByRole("button", { name: "Zapisz profil", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText("Profil zapisany.");
  const changed = await readStoredState(page);
  await page.goto("/settings");
  await page
    .getByLabel("Wybierz kopię")
    .setInputFiles({
      name: download.suggestedFilename(),
      mimeType: "application/json",
      buffer: Buffer.from(raw),
    });
  await page
    .getByRole("button", { name: "Tak, zastąp dane kopią", exact: true })
    .click();
  await expect(page.getByText(/^Kopia przywrócona/)).toBeVisible();
  expect((await readStoredState(page)).sessions).toEqual(before.sessions);
  expect((await readStoredState(page)).draft).toEqual(before.draft);
  const recovering = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Pobierz stan sprzed importu", exact: true })
    .click();
  const recovery = await recovering;
  expect(
    JSON.parse(await readFile((await recovery.path())!, "utf8")).data,
  ).toEqual(changed);
  await page.reload();
  expect((await readStoredState(page)).sessions).toEqual(before.sessions);
  expect((await readStoredState(page)).draft).toEqual(before.draft);
});

test("@showcase beta readiness: feedback retains text on server failure and sends no history", async ({
  page,
  context,
}) => {
  let payload: Record<string, unknown> | undefined;
  await page.route("**/api/feedback.php", async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({ json: { csrf: "audit-token" } });
    else {
      payload = route.request().postDataJSON();
      await route.fulfill({
        status: 503,
        json: { error: "Serwer nie mógł wysłać wiadomości." },
      });
    }
  });
  await page.goto("/feedback");
  const message =
    "Nie mogę znaleźć zapisanego treningu — test lokalny, bez wysyłki.";
  await page.getByLabel("Twoje zgłoszenie").fill(message);
  await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Serwer nie mógł wysłać");
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
  expect(Object.keys(payload!).sort()).toEqual([
    "csrf",
    "email",
    "kind",
    "message",
    "website",
  ]);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("potrzebujesz internetu");
  await expect(page.getByLabel("Twoje zgłoszenie")).toHaveValue(message);
});

test("@showcase beta readiness: actual October release updates to current build preserving history and draft", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  const oldRoot = testInfo.outputPath("october-release");
  const oldFiles: Record<string, string> = JSON.parse(
    gunzipSync(
      await readFile("tests/fixtures/pwa-october-2026/static-files.json.gz"),
    ).toString("utf8"),
  );
  await Promise.all(
    Object.entries(oldFiles).map(async ([name, content]) => {
      const target = resolve(oldRoot, name);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, Buffer.from(content, "base64"));
    }),
  );
  const nextRoot = resolve("dist");
  let root = oldRoot;
  const types: Record<string, string> = {
    ".js": "text/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".pdf": "application/pdf",
  };
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, "http://localhost").pathname;
    const file =
      pathname === "/" || !extname(pathname) ? "/index.html" : pathname;
    if (file.includes("..")) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      types[extname(file)] ?? "application/octet-stream",
    );
    res.setHeader("Cache-Control", "no-cache");
    try {
      res.end(await readFile(resolve(root, `.${file}`)));
    } catch {
      try {
        res.end(await readFile(resolve(oldRoot, `.${file}`)));
      } catch {
        res.writeHead(404).end();
      }
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address() as { port: number };
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    await page.goto(`${origin}/training/point-basic`);
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    await finishPointing(page);
    const oldState = await readStoredState(page);
    await page.goto(`${origin}/training/point-basic`);
    await page.getByRole("button", { name: "Zaczynam", exact: true }).click();
    await page
      .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
      .click();
    await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const before = await readStoredState(page);
    root = nextRoot;
    await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistration())!.update(),
    );
    await expect
      .poll(() =>
        page.evaluate(
          async () =>
            !!(await navigator.serviceWorker.getRegistration())?.waiting,
        ),
      )
      .toBe(true);
    await page.reload();
    await expect(page.getByText("Rzut 2 / 6", { exact: true })).toBeVisible();
    expect(await readStoredState(page)).toEqual(before);
    await expect(
      page.getByRole("button", { name: "Odśwież aplikację", exact: true }),
    ).toHaveCount(0);
    for (let i = 0; i < 5; i++)
      await page
        .getByRole("button", { name: "0–30 cm +3 pkt", exact: true })
        .click();
    await page
      .getByRole("button", { name: "Zapisz wynik", exact: true })
      .click();
    await expect(
      page.getByText("ZAPISANY TRENING", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Odśwież aplikację", exact: true }),
    ).toBeVisible();
    const saved = await readStoredState(page);
    const oldEntry = await page
      .locator("script[type=module]")
      .getAttribute("src");
    await page
      .getByRole("button", { name: "Odśwież aplikację", exact: true })
      .click();
    await expect
      .poll(() => page.locator("script[type=module]").getAttribute("src"))
      .not.toBe(oldEntry);
    expect(await readStoredState(page)).toEqual(saved);
    expect(saved.sessions).toHaveLength(2);
    expect(
      saved.sessions.find((s) => s.id === oldState.sessions[0].id),
    ).toEqual(oldState.sessions[0]);
    await context.setOffline(true);
    await page.goto(`${origin}/history`);
    await expect(
      page.getByRole("link", { name: /Puenta podstawowa/ }),
    ).toHaveCount(2);
    expect((await readStoredState(page)).sessions).toEqual(saved.sessions);
  } finally {
    await context.setOffline(false);
    await page.goto("about:blank");
    server.closeAllConnections();
    await new Promise<void>((done, reject) =>
      server.close((error) => (error ? reject(error) : done())),
    );
  }
});
