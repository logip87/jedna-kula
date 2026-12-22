import { afterEach, describe, expect, it, vi } from "vitest";
import {
  enableMeasurement,
  getClientId,
  queuedEvents,
  trackEvent,
  flushAnalytics,
  measurementEnabled,
  analyticsScreen,
  analyticsTimeoutMs,
} from "../../src/features/product/analytics";

function storage() {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  });
  return values;
}
afterEach(async () => {
  enableMeasurement(false);
  await Promise.resolve();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("anonymous beta analytics", () => {
  it("creates and retains one random client id", () => {
    storage();
    const first = getClientId();
    expect(first).toMatch(/^[a-f0-9-]{36}$/i);
    expect(getClientId()).toBe(first);
  });
  it("sends only the minimal approved payload", async () => {
    storage();
    enableMeasurement(true);
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetch);
    trackEvent("training_start", { module: "training", source: "manual" });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(Object.keys(body.events[0]).sort()).toEqual([
      "appVersion",
      "clientId",
      "currentScreen",
      "deviceType",
      "eventId",
      "eventName",
      "optionalContext",
      "timestamp",
    ]);
    expect(Object.keys(body.events[0])).not.toEqual(
      expect.arrayContaining([
        "name",
        "email",
        "score",
        "results",
        "history",
        "location",
      ]),
    );
  });
  it("buffers offline events and retries them when a later send succeeds", async () => {
    storage();
    enableMeasurement(true);
    vi.stubGlobal("navigator", { onLine: false });
    trackEvent("today_view");
    expect(queuedEvents()).toHaveLength(1);
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    await flushAnalytics();
    expect(queuedEvents()).toEqual([]);
  });
  it("contains analytics failures so the training flow can continue", () => {
    storage();
    enableMeasurement(true);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        throw new Error("offline");
      }),
    );
    expect(() =>
      trackEvent("training_complete", { module: "training" }),
    ).not.toThrow();
  });
});

it("keeps events enqueued during a send and never starts overlapping batches", async () => {
  storage();
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("today_view");
  let resolve!: (value: { ok: boolean }) => void;
  const fetch = vi.fn().mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("navigator", { onLine: true });
  const first = flushAnalytics();
  trackEvent("training_start");
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("training_complete");
  resolve({ ok: true });
  await first;
  expect(queuedEvents().map((event) => event.eventName)).toEqual([
    "training_start",
    "training_complete",
  ]);
  fetch.mockResolvedValue({ ok: true });
  vi.stubGlobal("navigator", { onLine: true });
  await flushAnalytics();
  expect(queuedEvents()).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(
    JSON.parse(fetch.mock.calls[0][1].body).events.map(
      (event: { eventName: string }) => event.eventName,
    ),
  ).toEqual(["today_view"]);
});

it("does not recreate storage or send after consent withdrawal and a late response", async () => {
  const values = storage();
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("today_view");
  let resolve!: (value: { ok: boolean }) => void;
  const fetch = vi.fn().mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("navigator", { onLine: true });
  const first = flushAnalytics();
  enableMeasurement(false);
  resolve({ ok: true });
  await first;
  trackEvent("training_complete");
  await flushAnalytics();
  expect(measurementEnabled()).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(
    [...values.keys()].filter(
      (key) =>
        key.includes("event:") ||
        key.includes("queue") ||
        key.includes("client-id") ||
        key.includes("counters"),
    ),
  ).toEqual([]);
});

it("does not let an old request acknowledge a newly consented event", async () => {
  storage();
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("today_view");
  let resolve!: (value: { ok: boolean }) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    ),
  );
  vi.stubGlobal("navigator", { onLine: true });
  const first = flushAnalytics();
  enableMeasurement(false);
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("training_complete");
  resolve({ ok: true });
  await first;
  expect(queuedEvents().map((event) => event.eventName)).toEqual([
    "training_complete",
  ]);
});

it("keeps the queue on timeout, releases the sender, and can retry", async () => {
  storage();
  enableMeasurement(true);
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("training_complete");
  const fetch = vi.fn().mockImplementation(
    (_url, options) =>
      new Promise((_resolve, reject) => {
        options.signal.addEventListener("abort", () =>
          reject(new DOMException("timeout", "AbortError")),
        );
      }),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("navigator", { onLine: true });
  const first = flushAnalytics();
  await vi.advanceTimersByTimeAsync(analyticsTimeoutMs);
  await first;
  expect(queuedEvents()).toHaveLength(1);
  fetch.mockResolvedValue({ ok: true });
  await flushAnalytics();
  expect(queuedEvents()).toEqual([]);
});

it("sends templates, strips unexpected context and omits cookies and referrers", async () => {
  storage();
  enableMeasurement(true);
  vi.stubGlobal("location", { pathname: "/history/private-training-123" });
  vi.stubGlobal("navigator", { onLine: true });
  const fetch = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetch);
  trackEvent("history_view", {
    module: "training",
    name: "Private name",
  } as never);
  await flushAnalytics();
  const options = fetch.mock.calls[0][1];
  const event = JSON.parse(options.body).events[0];
  expect(event.currentScreen).toBe("/history/:id");
  expect(event.optionalContext).toEqual({ module: "training" });
  expect(options).toMatchObject({
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  expect(options.body).not.toContain("private-training-123");
  expect(analyticsScreen("/unrecognized/private-value")).toBe("/other");
});

it("contains denied storage and cannot enable telemetry without persisting consent", () => {
  vi.stubGlobal("localStorage", {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("denied");
    },
    removeItem() {
      throw new Error("denied");
    },
  });
  expect(enableMeasurement(true)).toBe(false);
  expect(() => trackEvent("today_view")).not.toThrow();
});

it("contains a synchronous Web Locks failure when flushing at application startup", async () => {
  storage();
  enableMeasurement(true);
  vi.stubGlobal("navigator", { onLine: false });
  trackEvent("today_view");
  vi.stubGlobal("navigator", {
    onLine: true,
    locks: {
      request() {
        throw new Error("Unavailable lock manager");
      },
    },
  });
  await expect(flushAnalytics()).resolves.toBeUndefined();
  expect(queuedEvents()).toHaveLength(1);
});
