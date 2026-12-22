import type { State } from "../../domain";
import { appVersion } from "../../version";

export const eventNames = [
  "app_open",
  "today_view",
  "training_picker_view",
  "training_start",
  "training_complete",
  "training_abandon",
  "recommendation_view",
  "recommendation_click",
  "weakness_view",
  "adventure_view",
  "adventure_start",
  "mental_view",
  "mental_start",
  "physical_view",
  "physical_start",
  "rules_view",
  "tactics_view",
  "history_view",
  "feedback_open",
  "feedback_submit",
  "summary_view",
  "weekly_challenge_view",
  "personal_best_view",
  "recommended_training_start",
  "recommended_training_complete",
  "manual_training_start",
  "match_mode_start",
  "mental_module_start",
  "physical_module_start",
  "precision_shooting_start",
] as const;
export type ProductEvent = (typeof eventNames)[number];
export type AnalyticsContext = {
  module?:
    | "training"
    | "adventure"
    | "mental"
    | "physical"
    | "rules"
    | "tactics"
    | "feedback";
  source?: "recommendation" | "manual" | "adventure";
};
export type AnalyticsEvent = {
  eventId: string;
  eventName: ProductEvent;
  timestamp: string;
  clientId: string;
  appVersion: string;
  currentScreen: string;
  deviceType: "mobile" | "tablet" | "desktop";
  optionalContext?: AnalyticsContext;
};
const countersKey = "jedna-kula-product-counters";
const consentKey = "jedna-kula-analytics-consent";
const consentEpochKey = "jedna-kula-analytics-choice";
const clientKey = "jedna-kula-analytics-client-id";
const queueKey = "jedna-kula-analytics-queue";
const eventPrefix = "jedna-kula-analytics-event:";
const maxQueue = 100;
export const analyticsTimeoutMs = 10_000;
let sink: ((event: AnalyticsEvent) => void) | undefined;
let inFlight: Promise<void> | undefined;
let controller: AbortController | undefined;
let revoked = false;
const storage = () =>
  typeof localStorage === "undefined" ? undefined : localStorage;
const safeGet = (key: string) => {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
};
const safeSet = (key: string, value: string) => {
  try {
    storage()?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};
const safeRemove = (key: string) => {
  try {
    storage()?.removeItem(key);
  } catch {
    /* Optional storage. */
  }
};
function eventKeys() {
  try {
    const store = storage();
    return Array.from({ length: store?.length ?? 0 }, (_, i) =>
      store!.key(i),
    ).filter((key): key is string => !!key?.startsWith(eventPrefix));
  } catch {
    return [];
  }
}
export function measurementEnabled() {
  return !revoked && safeGet(consentKey) === "on";
}
export function measurementChoiceMade() {
  return ["on", "off"].includes(safeGet(consentKey) ?? "");
}
export function syncAnalyticsConsent() {
  if (safeGet(consentKey) !== "on") {
    controller?.abort();
    for (const key of eventKeys()) safeRemove(key);
    safeRemove(queueKey);
    safeRemove(countersKey);
    safeRemove(clientKey);
  }
}
export function enableMeasurement(value: boolean) {
  controller?.abort();
  safeSet(consentEpochKey, crypto.randomUUID());
  revoked = !value;
  if (!value) safeRemove(consentKey);
  const saved = safeSet(consentKey, value ? "on" : "off");
  if (!saved) revoked = true;
  if (!value || !saved) syncAnalyticsConsent();
  return measurementEnabled();
}
export function getClientId() {
  const existing = safeGet(clientKey);
  if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
  const id = crypto.randomUUID();
  safeSet(clientKey, id);
  return id;
}
export function deviceType(): AnalyticsEvent["deviceType"] {
  const width = typeof window === "undefined" ? 1024 : window.innerWidth;
  return width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}
// Templates only: no arbitrary pathname, record identifiers, query or hash.
export function analyticsScreen(path: string) {
  if (/^\/history\/[^/]+\/?$/.test(path)) return "/history/:id";
  if (/^\/training\/[^/]+\/?$/.test(path)) return "/training/:id";
  if (/^\/lessons\/[^/]+\/?$/.test(path)) return "/lessons/:id";
  if (/^\/adventure\/mission\/[^/]+\/?$/.test(path))
    return "/adventure/mission/:id";
  if (/^\/rules\/category\/[^/]+\/?$/.test(path)) return "/rules/category/:id";
  if (/^\/rules\/rule\/[^/]+\/?$/.test(path)) return "/rules/rule/:id";
  return [
    "/",
    "/start",
    "/training",
    "/session",
    "/summary",
    "/history",
    "/progress",
    "/profile",
    "/more",
    "/settings",
    "/feedback",
    "/match",
    "/lessons",
    "/adventure",
    "/adventure/missions",
    "/adventure/next",
    "/adventure/map",
    "/adventure/tactics",
    "/adventure/precision",
    "/adventure/duel",
    "/rules",
    "/rules/quick",
    "/rules/quiz",
    "/coach/match",
    "/coach/boss",
    "/coach/extras",
    "/coach/development",
    "/coach/week",
    "/coach/goals",
    "/coach/mastery",
    "/coach/practice/mental",
    "/coach/practice/physical",
    "/coach/practice/session",
    "/coach/competition",
    "/coach/generator",
    "/coach/weaknesses",
    "/coach/challenge",
  ].includes(path)
    ? path
    : "/other";
}
function cleanContext(
  context?: AnalyticsContext,
): AnalyticsContext | undefined {
  if (!context) return undefined;
  const safe: AnalyticsContext = {};
  if (
    [
      "training",
      "adventure",
      "mental",
      "physical",
      "rules",
      "tactics",
      "feedback",
    ].includes(context.module ?? "")
  )
    safe.module = context.module;
  if (["recommendation", "manual", "adventure"].includes(context.source ?? ""))
    safe.source = context.source;
  return Object.keys(safe).length ? safe : undefined;
}
export function productCounters(): Record<
  string,
  Partial<Record<ProductEvent, number>>
> {
  try {
    const value = JSON.parse(safeGet(countersKey) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}
export function queuedEvents(): AnalyticsEvent[] {
  const events: AnalyticsEvent[] = [];
  for (const key of eventKeys()) {
    try {
      const value = JSON.parse(safeGet(key) ?? "null") as AnalyticsEvent;
      if (
        !value ||
        !eventNames.includes(value.eventName) ||
        key !== eventPrefix + value.eventId ||
        !/^[a-f0-9-]{36}$/i.test(value.clientId) ||
        !Number.isFinite(Date.parse(value.timestamp)) ||
        !["mobile", "tablet", "desktop"].includes(value.deviceType) ||
        typeof value.appVersion !== "string"
      ) {
        safeRemove(key);
        continue;
      }
      if (Date.parse(value.timestamp) < Date.now() - 30 * 86400000) {
        safeRemove(key);
        continue;
      }
      events.push({
        eventId: value.eventId,
        eventName: value.eventName,
        timestamp: value.timestamp,
        clientId: value.clientId,
        appVersion: value.appVersion.slice(0, 30),
        currentScreen: analyticsScreen(value.currentScreen),
        deviceType: value.deviceType,
        ...(cleanContext(value.optionalContext)
          ? { optionalContext: cleanContext(value.optionalContext) }
          : {}),
      });
    } catch {
      safeRemove(key);
    }
  }
  return events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
function addCounter(name: ProductEvent) {
  const day = new Date().toLocaleDateString("sv-SE"),
    counts = productCounters();
  counts[day] = {
    ...counts[day],
    [name]: Math.min(10000, (counts[day]?.[name] ?? 0) + 1),
  };
  safeSet(
    countersKey,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(counts)
          .filter(([date]) => Date.parse(date) >= Date.now() - 90 * 86400000)
          .slice(-90),
      ),
    ),
  );
}
export function flushAnalytics(): Promise<void> {
  if (
    !measurementEnabled() ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    return Promise.resolve();
  if (inFlight) return inFlight;
  const send = async () => {
    while (
      measurementEnabled() &&
      (typeof navigator === "undefined" || navigator.onLine !== false)
    ) {
      const events = queuedEvents().slice(0, maxQueue);
      if (!events.length || typeof fetch === "undefined") return;
      const epoch = safeGet(consentEpochKey);
      const requestController = new AbortController();
      controller = requestController;
      const timer = setTimeout(
        () => requestController.abort(),
        analyticsTimeoutMs,
      );
      try {
        const response = await fetch("/api/analytics.php", {
          method: "POST",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: requestController.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ events }),
        });
        if (
          !response.ok ||
          requestController.signal.aborted ||
          !measurementEnabled() ||
          safeGet(consentEpochKey) !== epoch
        )
          return;
        // Independent keys make concurrent enqueue safe across tabs. Acknowledge
        // only this batch; truncation or later events cannot shift a cursor.
        for (const event of events) safeRemove(eventPrefix + event.eventId);
      } catch {
        return;
      } finally {
        clearTimeout(timer);
        if (controller === requestController) controller = undefined;
      }
    }
  };
  // One sender for all tabs when Web Locks are available. Failures are optional
  // telemetry failures and must never reject a training save.
  let task: Promise<void>;
  try {
    task =
      typeof navigator !== "undefined" && navigator.locks
        ? navigator.locks.request("jedna-kula-analytics-send", send)
        : send();
  } catch {
    return Promise.resolve();
  }
  inFlight = task
    .catch(() => undefined)
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}
export function setEventSink(next: typeof sink) {
  sink = next;
}
export function trackEvent(name: ProductEvent, context?: AnalyticsContext) {
  if (!eventNames.includes(name) || !measurementEnabled()) return;
  try {
    // Old array queues are intentionally discarded when upgrading: they can
    // contain raw record paths. Losing optional telemetry never loses training.
    safeRemove(queueKey);
    addCounter(name);
    const event: AnalyticsEvent = {
      eventId: crypto.randomUUID(),
      eventName: name,
      timestamp: new Date().toISOString(),
      clientId: getClientId(),
      appVersion,
      currentScreen: analyticsScreen(
        typeof location === "undefined" ? "/" : location.pathname,
      ),
      deviceType: deviceType(),
      ...(cleanContext(context)
        ? { optionalContext: cleanContext(context) }
        : {}),
    };
    safeSet(eventPrefix + event.eventId, JSON.stringify(event));
    const events = queuedEvents();
    for (const old of events.slice(0, Math.max(0, events.length - maxQueue)))
      safeRemove(eventPrefix + old.eventId);
    sink?.(event);
    void flushAnalytics();
  } catch {
    /* Optional analytics never interrupts the product. */
  }
}
export const recordEvent = trackEvent;

export function transitionEvents(previous: State, next: State) {
  if (
    next.draft &&
    next.draft.plan.length >= 6 &&
    next.draft.id !== previous.draft?.id
  ) {
    const recommended = ["recommended", "adaptive"].includes(
      next.draft.coach?.source ?? "",
    );
    trackEvent("training_start", {
      module: "training",
      source: recommended ? "recommendation" : "manual",
    });
    trackEvent(
      recommended ? "recommended_training_start" : "manual_training_start",
    );
  }
  const completed = next.sessions.filter(
    (s) =>
      s.completedAt &&
      !previous.sessions.some((p) => p.id === s.id && p.completedAt) &&
      s.results.length === s.plan.length &&
      s.plan.length >= 6,
  );
  completed.forEach((s) => {
    trackEvent("training_complete", { module: "training" });
    if (["recommended", "adaptive"].includes(s.coach?.source ?? ""))
      trackEvent("recommended_training_complete");
  });
  if (
    previous.draft &&
    previous.draft.plan.length >= 6 &&
    !next.draft &&
    !next.sessions.some((s) => s.id === previous.draft!.id && s.completedAt)
  )
    trackEvent("training_abandon", { module: "training" });
  if (
    next.situations?.matchDraft &&
    next.situations.matchDraft.id !== previous.situations?.matchDraft?.id
  )
    trackEvent("match_mode_start");
  if (
    next.coaching?.practiceDraft &&
    next.coaching.practiceDraft.id !== previous.coaching?.practiceDraft?.id
  ) {
    const mental = next.coaching.practiceDraft.kind === "mental";
    trackEvent(mental ? "mental_start" : "physical_start", {
      module: mental ? "mental" : "physical",
    });
    trackEvent(mental ? "mental_module_start" : "physical_module_start");
  }
  if (
    next.adventure?.precisionDraft &&
    next.adventure.precisionDraft.id !== previous.adventure?.precisionDraft?.id
  )
    trackEvent("adventure_start", { module: "adventure", source: "adventure" });
}
