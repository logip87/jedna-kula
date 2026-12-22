import { afterEach, expect, it, vi } from "vitest";
import { enableMeasurement, flushAnalytics, queuedEvents, trackEvent } from "../../src/features/product/analytics";
import { parseBackup } from "../../src/features/coaching/backup";
import { completedSession, cleanState } from "../support/data";

function prepare() {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  return values;
}
afterEach(() => vi.unstubAllGlobals());

it.each([2, 3, 4, 5, 6])("audit: reads a valid version %i backup without losing completed training", version => {
  const state = { ...cleanState(), sessions: [completedSession()] };
  expect(parseBackup(JSON.stringify({ format: "jedna-kula", version, data: state }))).toEqual(state);
});

it("audit: overlapping analytics flushes must not remove an unsent event", async () => {
  prepare();
  trackEvent("today_view");
  const complete: Array<(value: { ok: boolean }) => void> = [];
  const sent: string[][] = [];
  vi.stubGlobal("fetch", vi.fn().mockImplementation((_url, options) => {
    sent.push(JSON.parse(options.body).events.map((event: { eventName: string }) => event.eventName));
    return new Promise(resolve => complete.push(resolve));
  }));
  vi.stubGlobal("navigator", { onLine: true });
  const first = flushAnalytics();
  trackEvent("training_start");
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("training_complete");
  complete[0]({ ok: true });
  await first;
  complete[1]({ ok: true });
  await Promise.resolve();
  expect(sent).toEqual([["today_view"], ["today_view", "training_start"]]);
  expect(queuedEvents().map(event => event.eventName)).toContain("training_complete");
});

it("audit: withdrawing consent while an old request resolves must leave no queue", async () => {
  const values = prepare();
  trackEvent("today_view");
  let complete!: (value: { ok: boolean }) => void;
  vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise(resolve => { complete = resolve; })));
  vi.stubGlobal("navigator", { onLine: true });
  const request = flushAnalytics();
  enableMeasurement(false);
  complete({ ok: true });
  await request;
  expect(values.has("jedna-kula-analytics-queue")).toBe(false);
});

it("audit: analytics sends a screen template without training identifiers", async () => {
  prepare();
  vi.stubGlobal("location", { pathname: "/history/private-session-123" });
  trackEvent("history_view");
  expect(queuedEvents()[0].currentScreen).toBe("/history/:id");
});
