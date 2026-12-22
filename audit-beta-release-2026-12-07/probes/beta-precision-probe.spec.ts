import { test, expect } from "@playwright/test";
import { readStoredState } from "../../support/indexeddb";
test("beta audit: current shot buttons remain usable for sixty precision throws", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/adventure/precision");
  for (let series = 0; series < 3; series++) {
    await page.getByRole("button", { name: "Rozpocznij serię 20 strzałów", exact: true }).click();
    for (let shot = 1; shot <= 20; shot++) {
      await expect(page.getByText(`STRZAŁ ${shot} / 20`, { exact: true })).toBeVisible();
      const boxes = await page.locator(".precision-scores button").evaluateAll(elements => elements.map(element => {
        const box = element.getBoundingClientRect();
        const limit = document.querySelector(".bottom-nav")!.getBoundingClientRect().top;
        return { width: box.width, height: box.height, top: box.top, bottom: box.bottom, limit };
      }));
      expect(boxes.length).toBe(shot >= 17 ? 3 : 4);
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.top).toBeGreaterThanOrEqual(0);
        expect(box.bottom).toBeLessThanOrEqual(box.limit);
      }
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await page.getByRole("button", { name: "5 pkt", exact: true }).click();
    }
    await expect(page.getByRole("heading", { name: "100 / 100 pkt", exact: true })).toBeVisible();
  }
  const before = (await readStoredState(page)).adventure!.precisionHistory!;
  await page.getByRole("button", { name: "Popraw ostatni wynik", exact: true }).click();
  await expect(page.getByText("STRZAŁ 20 / 20", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "0 pkt", exact: true }).click();
  await expect(page.getByRole("heading", { name: "95 / 100 pkt", exact: true })).toBeVisible();
  const after = (await readStoredState(page)).adventure!.precisionHistory!;
  expect(after).toHaveLength(3);
  expect(after[2].id).toBe(before[2].id);
  expect(after[2].completedAt).toBe(before[2].completedAt);
  expect(after[2].scores).toHaveLength(20);
  expect(after[2].scores[19]).toBe(0);
});
