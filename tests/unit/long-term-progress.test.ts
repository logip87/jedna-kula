import { describe, expect, it } from "vitest";
import { emptyState } from "../../src/domain";
import {
  currentForm,
  historyMonths,
  historySessions,
  progressEvidence,
  trainingReturn,
  trainingAlternative,
  createAlternativeSession,
} from "../../src/features/product/model";
import {
  auditNow,
  decliningShooter,
  trainingSeries,
} from "../support/long-term";
import { recommendation } from "../../src/features/coaching/model";

describe("return and training variety", () => {
  const flat = () => ({
    ...structuredClone(emptyState),
    sessions: Array.from({ length: 10 }, (_, i) =>
      trainingSeries(91 + i, { hits: 6 }),
    ),
  });
  const beforeBreak = () => {
    const state = flat();
    state.sessions = state.sessions.map((session, index) => ({
      ...trainingSeries(91 + index, { hits: index < 5 ? 2 : 6 }),
      completedAt: new Date(
        Date.parse(session.completedAt!) - 32 * 86400000,
      ).toISOString(),
    }));
    return state;
  };

  it("recognizes 30 days without a full session and ignores partial or future activity", () => {
    const at = (days: number) =>
      trainingSeries(1, {
        completedAt: new Date(
          auditNow.getTime() - days * 86400000,
        ).toISOString(),
      });
    expect(trainingReturn(emptyState, auditNow)).toBeNull();
    expect(
      trainingReturn({ ...emptyState, sessions: [at(29)] }, auditNow),
    ).toBeNull();
    const old = at(30);
    const partial = { ...at(0), id: "partial", results: [] };
    expect(
      trainingReturn(
        { ...emptyState, sessions: [old, partial, at(-1)] },
        auditNow,
      ),
    ).toEqual({ lastAt: old.completedAt });
  });

  it("dates old progress and suggestions, then removes the break after a fresh comparable series", () => {
    const state = beforeBreak();
    const original = structuredClone(state);
    expect(progressEvidence(state, auditNow)).toContain("Wynik sprzed przerwy");
    expect(recommendation(state, auditNow).reason).toContain(
      "To wynik historyczny, nie ocena obecnej formy",
    );
    expect(recommendation(state, auditNow).reason).not.toContain(
      "Utrwal widoczną poprawę",
    );
    expect(trainingAlternative(state, auditNow)).toBeNull();
    const fresh = {
      ...state,
      sessions: [...state.sessions, trainingSeries(101)],
    };
    expect(trainingReturn(fresh, auditNow)).toBeNull();
    expect(progressEvidence(fresh, auditNow)).not.toContain(
      "Wynik sprzed przerwy",
    );
    expect(state).toEqual(original);
  });

  it.each([
    ["point", "point-behind", 7],
    ["shoot", "shoot-series", 8],
    ["lob", "lob-obstacle", 7],
    ["target", "point-corridor", 6],
  ] as const)(
    "offers an existing %s variant without changing its distance",
    (mode, drillId, distance) => {
      const state = {
        ...emptyState,
        sessions: Array.from({ length: 5 }, (_, i) =>
          trainingSeries(96 + i, { mode, distance, hits: 6 }),
        ),
      };
      expect(trainingAlternative(state, auditNow)).toMatchObject({
        drillId,
        distance,
      });
      const session = createAlternativeSession(state, auditNow)!;
      expect(session.drillId).toBe(drillId);
      expect(
        session.plan.every((a) => a.mode === mode && a.distance === distance),
      ).toBe(true);
      expect(session.results).toEqual([]);
      expect(session).toMatchObject({
        difficulty: "łatwy",
        targetSize: 100,
        boundary: 60,
      });
    },
  );

  it("does not label sparse, improving, varied or interrupted training as stagnation", () => {
    const state = flat();
    expect(
      trainingAlternative(
        { ...state, sessions: state.sessions.slice(-4) },
        auditNow,
      ),
    ).toBeNull();
    expect(
      trainingAlternative(
        {
          ...state,
          sessions: state.sessions.map((s, i) =>
            trainingSeries(91 + i, { hits: i < 5 ? 2 : 6 }),
          ),
        },
        auditNow,
      ),
    ).toBeNull();
    expect(
      trainingAlternative(
        {
          ...state,
          sessions: [
            ...state.sessions.slice(0, -1),
            trainingSeries(100, { mode: "point" }),
          ],
        },
        auditNow,
      ),
    ).toBeNull();
    expect(
      trainingAlternative(
        {
          ...state,
          draft: { ...state.sessions[0], completedAt: undefined, results: [] },
        },
        auditNow,
      ),
    ).toBeNull();
    const alternative = createAlternativeSession(state, auditNow)!;
    expect(
      trainingAlternative(
        {
          ...state,
          sessions: [
            ...state.sessions,
            {
              ...alternative,
              completedAt: auditNow.toISOString(),
              results: state.sessions[0].results.slice(
                0,
                alternative.plan.length,
              ),
            },
          ],
        },
        auditNow,
      ),
    ).toBeNull();
  });
});

describe("current form after months of training", () => {
  it("reacts to a sustained decline instead of keeping a lifetime average", () => {
    const state = decliningShooter();
    expect(currentForm(state, auditNow)).toMatchObject([
      {
        mode: "shoot",
        distance: 8,
        rate: 25,
        count: 100,
        sessions: 5,
        stale: false,
      },
    ]);
    expect(state.sessions).toHaveLength(100);
  });

  it("shows sustained improvement on the chosen distance without advancing it", () => {
    const sessions = Array.from({ length: 100 }, (_, i) =>
      trainingSeries(i + 1, {
        mode: "point",
        distance: 7,
        hits: i >= 95 ? 18 : 10,
      }),
    );
    expect(currentForm({ ...emptyState, sessions }, auditNow)).toMatchObject([
      { mode: "point", distance: 7, rate: 90, count: 100, sessions: 5 },
    ]);
  });

  it("weights actual attempts when comparable series have different lengths", () => {
    const sessions = [
      trainingSeries(99, { hits: 3, attempts: 10 }),
      trainingSeries(100, { hits: 15, attempts: 20 }),
    ];
    expect(currentForm({ ...emptyState, sessions }, auditNow)).toMatchObject([
      { rate: 60, count: 30, sessions: 2 },
    ]);
  });

  it("separates conditions and excludes partial, test, mastery, challenge and future sessions", () => {
    const recent = "2026-12-01T10:00:00Z";
    const ordinary = [1, 2].map((i) =>
      trainingSeries(i, { hits: 8, completedAt: recent }),
    );
    const other = [3, 4].map((i) => ({
      ...trainingSeries(i, { hits: 16, completedAt: recent }),
      difficulty: "trudny" as const,
    }));
    const partial = {
      ...trainingSeries(5, { completedAt: recent }),
      results: [],
    };
    const test = {
      ...trainingSeries(6, { completedAt: recent }),
      kind: "test" as const,
      benchmarkVersion: 1,
    };
    const mastery = {
      ...trainingSeries(7, { completedAt: recent }),
      mastery: { tier: "mastery" as const, version: 1 as const },
    };
    const future = trainingSeries(8, { completedAt: "2027-01-01T10:00:00Z" });
    const challenge = {
      ...trainingSeries(9, { completedAt: recent }),
      challenge: { id: "daily", kind: "daily" as const, version: 1 as const },
    };
    const result = currentForm(
      {
        ...emptyState,
        sessions: [
          ...ordinary,
          ...other,
          partial,
          test,
          mastery,
          future,
          challenge,
        ],
      },
      auditNow,
    );
    expect(result).toHaveLength(2);
    expect(result.map((a) => [a.difficulty, a.rate, a.count])).toEqual(
      expect.arrayContaining([
        ["trudny", 80, 40],
        ["łatwy", 40, 40],
      ]),
    );
  });

  it("measures lob by the first landing and dates evidence from before a break", () => {
    const sessions = [1, 2].map((i) => {
      const session = trainingSeries(i, {
        mode: "lob",
        hits: 6,
        completedAt: `2026-10-${20 + i}T10:00:00Z`,
      });
      return {
        ...session,
        results: session.results.map((a) => ({ ...a, hit: !a.landingHit })),
      };
    });
    expect(currentForm({ ...emptyState, sessions }, auditNow)).toMatchObject([
      {
        rate: 30,
        stale: true,
        firstAt: "2026-10-21T10:00:00Z",
        lastAt: "2026-10-22T10:00:00Z",
      },
    ]);
  });

  it("does not imply a form assessment from one series or too few recent attempts", () => {
    expect(currentForm(emptyState, auditNow)).toEqual([]);
    expect(
      currentForm({ ...emptyState, sessions: [trainingSeries(1)] }, auditNow),
    ).toEqual([]);
    const sessions = Array.from({ length: 10 }, (_, i) =>
      trainingSeries(i + 1, { attempts: i < 5 ? 20 : 1, hits: 1 }),
    );
    expect(currentForm({ ...emptyState, sessions }, auditNow)).toEqual([]);
  });
});

describe("readable history groups", () => {
  it("groups paged history by local month and year without changing the saved order", () => {
    const december = trainingSeries(1, { completedAt: "2026-12-12T10:00:00Z" });
    const january = trainingSeries(2, { completedAt: "2027-01-02T10:00:00Z" });
    const nextDecember = trainingSeries(3, {
      completedAt: "2027-12-12T10:00:00Z",
    });
    const state = {
      ...emptyState,
      sessions: [december, january, nextDecember],
    };
    expect(
      historyMonths(historySessions(state)).map((group) => group.label),
    ).toEqual(["grudzień 2027", "styczeń 2027", "grudzień 2026"]);
    expect(state.sessions).toEqual([december, january, nextDecember]);
    expect(historyMonths([])).toEqual([]);
  });
});
