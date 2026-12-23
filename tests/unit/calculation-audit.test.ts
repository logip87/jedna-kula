import { describe, expect, it } from "vitest";
import {
  choices,
  emptyState,
  isCompleteSession,
  isCompletedTraining,
  makePlan,
  maxPoints,
  currentChoices,
  stats,
  summarize,
  type Attempt,
  type Mode,
  type Session,
} from "../../src/domain";
import { drills } from "../../src/data";
import {
  conditionKey,
  personalBest,
  trainingRecommendations,
  trends,
  weaknesses,
  weeklyProgress,
} from "../../src/features/coaching/model";
import {
  awardDevelopment,
  goalProgress,
  xpLevel,
} from "../../src/features/development/model";
import {
  mentalRecommendation,
  progressResults,
} from "../../src/features/product/model";
import {
  addPrecisionScore,
  errorMap,
  precisionTime,
  precisionTotal,
  recommendedTraining,
  type PrecisionRound,
} from "../../src/features/adventure/model";
import { auditNow, trainingSeries } from "../support/long-term";

const series = (i: number, hits = 5, attempts = 10) =>
  trainingSeries(i, {
    mode: "shoot",
    distance: 6,
    hits,
    attempts,
    completedAt: new Date(
      auditNow.getTime() - (30 - i) * 3600000,
    ).toISOString(),
  });

describe("calculation audit: confirmed regressions", () => {
  it.each([0, 1, 2, 3])(
    "does not complete timed phase %i just because throw counts match",
    (phase) => {
      const timed = {
        ...series(1, 6, 12),
        drillId: "complete",
        timedPhase: phase,
      };
      expect(isCompleteSession(timed)).toBe(false);
      expect(isCompletedTraining(timed)).toBe(false);
      expect(stats({ ...emptyState, sessions: [timed] }).count).toBe(0);
      expect(
        weeklyProgress({ ...emptyState, sessions: [timed] }, auditNow).count,
      ).toBe(0);
      expect(
        awardDevelopment(
          emptyState,
          { ...emptyState, sessions: [timed] },
          auditNow,
        ).coaching?.xpEvents,
      ).toEqual([]);
      expect(
        isCompletedTraining({
          ...timed,
          timedPhase: 3,
          mentalExerciseDone: true,
        }),
      ).toBe(true);
      expect(
        personalBest(timed, [
          {
            ...timed,
            id: "old",
            results: timed.results.map((a) => ({
              ...a,
              hit: false,
              points: 0,
              carreau: false,
            })),
          },
        ]),
      ).toBeNull();
    },
  );

  it("uses the chronologically latest five sessions for a micro-goal", () => {
    const sessions = Array.from({ length: 6 }, (_, i) =>
      series(i + 1, i === 5 ? 10 : 0),
    );
    const goal = {
      id: "goal",
      kind: "accuracy" as const,
      createdAt: "2026-12-01T00:00:00Z",
      mode: "shoot" as const,
      distance: 6,
      target: 20,
      baseline: 0,
      conditionKey: conditionKey(sessions[0], "shoot", 6),
    };
    for (const history of [sessions, [...sessions].reverse()])
      expect(
        goalProgress({ ...emptyState, sessions: history }, goal, auditNow),
      ).toMatchObject({ value: 20, samples: 50, complete: true });
  });

  it("does not use a different distance as the second session required by a goal", () => {
    const source = series(1, 10, 20);
    const other = trainingSeries(2, {
      mode: "shoot",
      distance: 8,
      hits: 10,
      attempts: 10,
      completedAt: series(2).completedAt,
    });
    const goal = {
      id: "goal",
      kind: "accuracy" as const,
      createdAt: "2026-12-01T00:00:00Z",
      mode: "shoot" as const,
      distance: 6,
      target: 50,
      baseline: 0,
      conditionKey: conditionKey(source, "shoot", 6),
    };
    expect(
      goalProgress(
        { ...emptyState, sessions: [source, other] },
        goal,
        auditNow,
      ),
    ).toMatchObject({ samples: 20, ready: false, complete: false });
  });

  it("does not award the weakness bonus for a different exercise condition", () => {
    const lob = (i: number) =>
      trainingSeries(i, {
        mode: "lob",
        distance: 6,
        hits: 5,
        attempts: 10,
        completedAt: series(i).completedAt,
      });
    const previous = { ...emptyState, sessions: [lob(1), lob(2)] };
    const different = { ...lob(3), targetSize: 50 };
    const next = awardDevelopment(
      previous,
      { ...previous, sessions: [...previous.sessions, different] },
      auditNow,
    );
    expect(
      next.coaching?.xpEvents?.find((e) => e.kind === "session")?.points,
    ).toBe(35);
    const matching = lob(3);
    expect(
      awardDevelopment(
        previous,
        { ...previous, sessions: [...previous.sessions, matching] },
        auditNow,
      ).coaching?.xpEvents?.find((e) => e.kind === "session")?.points,
    ).toBe(45);
  });

  it("reports only the comparable recommendation sample", () => {
    const sessions = [
      series(1),
      series(2),
      { ...series(3), targetSize: 50 },
      { ...series(4), results: series(4).results.slice(0, 1), score: 5 },
    ];
    const r = recommendedTraining({ ...emptyState, sessions });
    expect(r).toMatchObject({
      count: 20,
      sessions: 2,
      rate: 0.5,
      personalized: true,
    });
  });

  it("does not pool different target sizes in the distance breakdown", () => {
    const large = trainingSeries(1, { mode: "target", hits: 10, attempts: 10 });
    const small = {
      ...trainingSeries(2, { mode: "target", hits: 0, attempts: 10 }),
      targetSize: 50,
    };
    const areas = progressResults(
      { ...emptyState, sessions: [large, small] },
      auditNow,
    ).areas;
    expect(areas).toHaveLength(2);
    expect(areas.map((a) => a.rate).sort((a, b) => a - b)).toEqual([0, 100]);
  });

  it("selects the most recent pressure evidence independently of storage order", () => {
    const sessions = Array.from({ length: 16 }, (_, i) => ({
      ...series(i + 1, i < 2 ? 0 : 10),
      drillId: i < 2 ? "pressure" : "shoot-basic",
    }));
    expect(
      mentalRecommendation({ ...emptyState, sessions }, auditNow),
    ).toBeNull();
    expect(
      mentalRecommendation(
        { ...emptyState, sessions: [...sessions].reverse() },
        auditNow,
      ),
    ).toBeNull();
  });

  it("does not declare a unique dominant direction when counts tie", () => {
    const s = series(1);
    s.results = s.results.map((a, i) => ({
      ...a,
      missDirection: i < 5 ? "left" : "right",
    }));
    expect(
      errorMap({ ...emptyState, sessions: [s] }, "shoot", "6"),
    ).toMatchObject({ total: 10, missing: 0, dominant: null });
  });

  it.each(["shoot", "lob"] as const)(
    "does not choose an arbitrary tied %s error for coaching",
    (mode) => {
      const sessions = [1, 2].map((i) => {
        const s = trainingSeries(i, {
          mode,
          distance: 6,
          hits: 0,
          attempts: 10,
          completedAt: series(i).completedAt,
        });
        return {
          ...s,
          results: s.results.map((a, index) => ({
            ...a,
            missDirection: index < 5 ? ("left" as const) : ("right" as const),
            ...(mode === "lob"
              ? {
                  landingDirection:
                    index < 5 ? ("left" as const) : ("right" as const),
                }
              : {}),
          })),
        };
      });
      expect(
        weaknesses({ ...emptyState, sessions }, auditNow)[0],
      ).toMatchObject({ direction: null, landingDirection: null });
    },
  );

  it.each(["point", "lob"] as const)(
    "keeps the promised distance in stable %s recommendations",
    (mode) => {
      const sessions = [1, 2].map((i) =>
        trainingSeries(i, {
          mode,
          distance: 6,
          hits: 10,
          attempts: 10,
          completedAt: series(i).completedAt,
        }),
      );
      const cards = trainingRecommendations(
        { ...emptyState, sessions },
        auditNow,
      );
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        const drill = drills.find((d) => d.id === card.drillId)!;
        expect(
          makePlan(
            drill,
            card.distance,
            drill.attempts,
            false,
            () => 0.9,
          ).every((p) => p.distance === card.distance),
        ).toBe(true);
      }
    },
  );
});

describe("calculation audit: score matrix and mathematical invariants", () => {
  it("preserves the published point scales and success definitions", () => {
    expect(
      Object.fromEntries(
        Object.entries(choices).map(([mode, options]) => [
          mode,
          options.map((c) => [c.points, c.hit]),
        ]),
      ),
    ).toEqual({
      point: [
        [3, true],
        [2, true],
        [1, false],
        [0, false],
      ],
      shoot: [
        [5, true],
        [3, true],
        [1, false],
        [0, false],
      ],
      lob: [
        [3, true],
        [2, true],
        [1, false],
        [0, false],
      ],
      target: [
        [1, true],
        [0, false],
      ],
      boundary: [
        [3, true],
        [2, true],
        [1, false],
        [0, false],
        [0, false],
      ],
    });
  });

  it("keeps mixed points, hit rate and lob landing as different measurements", () => {
    const results: Attempt[] = [
      {
        ...series(1).results[0],
        mode: "point",
        points: 3,
        hit: true,
        carreau: false,
      },
      {
        ...series(1).results[0],
        mode: "shoot",
        points: 3,
        hit: true,
        carreau: false,
      },
      {
        ...series(1).results[0],
        mode: "lob",
        points: 0,
        hit: false,
        landingHit: true,
        carreau: false,
      },
      {
        ...series(1).results[0],
        mode: "target",
        points: 1,
        hit: true,
        carreau: false,
      },
      {
        ...series(1).results[0],
        mode: "boundary",
        points: 0,
        hit: false,
        outside: true,
        carreau: false,
      },
    ];
    expect(summarize({ ...series(1), results })).toMatchObject({
      points: 7,
      percentage: 47,
      hits: 4,
      misses: 1,
      landing: 100,
      carreaux: 0,
      outside: 1,
    });
  });
  const cases = (Object.keys(currentChoices) as Mode[]).flatMap((mode) =>
    currentChoices[mode].flatMap((choice, index) =>
      [1, 6, 10, 20].map((n) => ({ mode, choice, index, n })),
    ),
  );
  it.each(cases)("$mode choice $index × $n", ({ mode, choice, n }) => {
    const s = trainingSeries(1, { mode, attempts: n });
    s.results = s.results.map((a) => ({
      ...a,
      result: choice.label,
      ...(mode === "shoot" ? { shootScoring: "three-point" as const } : {}),
      points: choice.points,
      hit: choice.hit,
      carreau: !!choice.carreau,
      outside: !!choice.outside,
      ...(mode === "lob" ? { landingHit: false } : {}),
    }));
    const result = summarize(s);
    expect(result.points).toBe(choice.points * n);
    expect(result.percentage).toBe(
      Math.round((choice.points / maxPoints(mode)) * 100),
    );
    expect(result.hits).toBe(mode === "lob" ? 0 : Number(choice.hit) * n);
    expect(result.hits + result.misses).toBe(n);
    expect(result.carreaux).toBe(Number(!!choice.carreau) * n);
    expect(result.outside).toBe(Number(!!choice.outside) * n);
  });

  it.each(drills)(
    "produces valid plans and exact maximum scores for $id",
    (drill) => {
      for (const all of [false, true]) {
        const plan = makePlan(
          drill,
          drill.distances[0],
          drill.attempts,
          all,
          () => 0.25,
        );
        expect(plan.length).toBeGreaterThan(0);
        expect(plan.every((p) => drill.distances.includes(p.distance))).toBe(
          true,
        );
        if (drill.random)
          expect(
            plan.every((p, i) => !i || p.distance !== plan[i - 1].distance),
          ).toBe(true);
        const results: Attempt[] = plan.map((p, i) => ({
          ...p,
          id: String(i),
          result: currentChoices[p.mode][0].label,
          ...(p.mode === "shoot" ? { shootScoring: "three-point" as const } : {}),
          points: maxPoints(p.mode),
          hit: true,
          carreau: p.mode === "shoot",
          outside: false,
          ...(p.mode === "lob" ? { landingHit: true } : {}),
        }));
        const s: Session = { ...series(1), drillId: drill.id, plan, results };
        expect(summarize(s)).toMatchObject({
          percentage: 100,
          hits: plan.length,
          misses: 0,
        });
        expect(summarize({ ...s, results: [] })).toMatchObject({
          points: 0,
          percentage: 0,
          hits: 0,
        });
      }
    },
  );

  it("weights accuracy by attempts instead of averaging percentages", () => {
    expect(
      stats({ ...emptyState, sessions: [series(1, 1, 1), series(2, 0, 9)] })
        .shoot,
    ).toBe(10);
  });

  it.each([0, 10])(
    "keeps the median stable after one outlier with %i hits",
    (outlier) => {
      const sessions = Array.from({ length: 5 }, (_, i) =>
        series(i + 1, i === 4 ? outlier : 6),
      );
      expect(
        weaknesses({ ...emptyState, sessions }, auditNow)[0].stableRate,
      ).toBe(60);
    },
  );

  it("averages the middle two rates for an even median", () => {
    const sessions = [2, 4, 6, 8].map((hits, i) => series(i + 1, hits));
    expect(
      weaknesses({ ...emptyState, sessions }, auditNow)[0].stableRate,
    ).toBe(50);
  });

  it("computes a pooled trend over five plus five comparable sessions", () => {
    const sessions = Array.from({ length: 10 }, (_, i) =>
      series(i + 1, i < 5 ? 0 : 10),
    );
    const key = conditionKey(sessions[0], "shoot", 6);
    expect(trends(sessions, "shoot", 6, key, auditNow)).toMatchObject({
      previous: 0,
      recent: 100,
      delta: 100,
    });
    expect(trends(sessions.slice(1), "shoot", 6, key, auditNow)).toBeNull();
    expect(
      trends(
        sessions.map((s, i) => (i < 5 ? { ...s, targetSize: 50 } : s)),
        "shoot",
        6,
        key,
        auditNow,
      ),
    ).toBeNull();
  });

  it("does not create records for partial series or ties", () => {
    const s = series(2);
    expect(personalBest(s, [series(1)])).toBeNull();
    expect(
      personalBest({ ...s, results: s.results.slice(0, 9) }, [series(1)]),
    ).toBeNull();
  });

  it("compares distance records by accuracy when attempt counts differ", () => {
    expect(personalBest(series(2, 9, 20), [series(1, 6, 10)])).toBeNull();
    const record = personalBest(series(2, 8, 10), [series(1, 12, 20)]);
    expect(record?.records).toMatchObject([{ value: 80, previous: 60 }]);
    expect(
      personalBest({ ...series(2, 10), drillId: "shoot-covered" }, [series(1)]),
    ).toBeNull();
  });

  it.each([0, 99, 100, 299, 300, 599, 600])(
    "keeps XP within the level interval at %i",
    (points) => {
      const result = xpLevel([
        { id: "xp", kind: "session", earnedAt: auditNow.toISOString(), points },
      ]);
      expect(result.progress).toBeGreaterThanOrEqual(0);
      expect(result.progress).toBeLessThan(result.needed);
      expect(
        (100 * (result.level - 1) * result.level) / 2 + result.progress,
      ).toBe(points);
    },
  );
});

describe("calculation audit: precision shooting", () => {
  const round: PrecisionRound = {
    id: "precision",
    startedAt: auditNow.toISOString(),
    scores: [],
    elapsedMs: 0,
    timed: true,
    phase: "score",
  };

  it.each(
    [1, 2, 3, 4, 5].flatMap((figure) =>
      [0, 1, 3, 5].map((points) => ({ figure, points })),
    ),
  )("validates $points points for figure $figure", ({ figure, points }) => {
    const current = { ...round, scores: Array((figure - 1) * 4).fill(0) };
    if (figure === 5 && points === 1)
      expect(() => addPrecisionScore(current, points)).toThrow();
    else
      expect(precisionTotal(addPrecisionScore(current, points))).toBe(points);
  });

  it.each([-1, 2, 4, 6, NaN, Infinity])(
    "rejects invalid score %s",
    (points) => {
      expect(() => addPrecisionScore(round, points)).toThrow();
    },
  );

  it.each([899999, 900000, 900001])(
    "checks the time limit at %i ms",
    (elapsedMs) => {
      const current = { ...round, elapsedMs };
      if (elapsedMs > 900000)
        expect(() => addPrecisionScore(current, 5)).toThrow();
      else expect(precisionTotal(addPrecisionScore(current, 5))).toBe(5);
    },
  );

  it("preserves elapsed preparation time through resume and pauses while entering scores", () => {
    const current = {
      ...round,
      phase: "aim" as const,
      elapsedMs: 2500,
      shotStartedAt: new Date(auditNow.getTime() - 1500).toISOString(),
    };
    expect(precisionTime(current, auditNow.getTime())).toBe(4000);
    expect(
      precisionTime({ ...current, phase: "score" }, auditNow.getTime()),
    ).toBe(2500);
    expect(precisionTime(current, auditNow.getTime() - 2000)).toBe(2500);
  });
});
