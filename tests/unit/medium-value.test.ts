import { describe, expect, it } from "vitest";
import {
  achievements,
  emptyState,
  isCompletedTraining,
  stats,
} from "../../src/domain";
import { trainingSelection } from "../../src/features/coaching/selection";
import { progressEvidence } from "../../src/features/product/model";
import {
  recommendation,
  weeklyProgress,
} from "../../src/features/coaching/model";
import { awardDevelopment } from "../../src/features/development/model";
import { auditNow, trainingSeries } from "../support/long-term";

describe("medium-value product corrections", () => {
  const shooter = {
    id: "player",
    name: "",
    preferredRole: "strzelec",
    preferredHand: "prawa",
    createdAt: "2026-10-01",
  };

  it("uses role or goal only before a saved manual choice, with explicit choices taking priority", () => {
    expect(trainingSelection({ ...emptyState, player: shooter }).drillId).toBe(
      "shoot-basic",
    );
    expect(
      trainingSelection({
        ...emptyState,
        player: { ...shooter, preferredRole: "puenter", trainingGoal: "shoot" },
      }).drillId,
    ).toBe("shoot-basic");
    const previous = trainingSeries(100, {
      mode: "point",
      distance: 9,
      attempts: 10,
      hits: 0,
    });
    const state = { ...emptyState, player: shooter, sessions: [previous] };
    expect(trainingSelection(state)).toMatchObject({
      drillId: "point-basic",
      distance: 9,
      attempts: 10,
    });
    expect(trainingSelection(state, "lob").drillId).toBe("lob");
  });

  it("explains the actual comparable sample before baseline and trend thresholds", () => {
    const sessions = Array.from({ length: 4 }, (_, i) =>
      trainingSeries(97 + i, {
        mode: "point",
        distance: 6,
        attempts: 6,
        hits: 2,
      }),
    );
    const varied = {
      ...trainingSeries(95, { mode: "shoot", distance: 9 }),
      id: "other",
    };
    const small = progressEvidence(
      { ...emptyState, sessions: sessions.slice(0, 2) },
      auditNow,
    );
    expect(small).toContain("Puenta 6 m");
    expect(small).toContain("2 porównywalnych sesji · 12/20 prób");
    const baseline = progressEvidence(
      { ...emptyState, sessions: [varied, ...sessions] },
      auditNow,
    );
    expect(baseline).toContain("24 prób · 4 porównywalnych sesji");
    expect(baseline).toContain("5 + 5 porównywalnych sesji");
    expect(baseline).toContain("20 prób w każdej piątce");
  });

  it("retains manually selected junior distance while keeping recommendation evidence at 6–7 m", () => {
    const player = { ...shooter, audience: "junior" as const };
    const sessions = [
      trainingSeries(99, { distance: 9 }),
      trainingSeries(100, { distance: 9 }),
    ];
    expect(
      trainingSelection({ ...emptyState, player, sessions }).distance,
    ).toBe(9);
    expect(
      recommendation({ ...emptyState, player, sessions }, auditNow),
    ).toMatchObject({ distance: 6, count: 0 });
  });

  it("keeps partial throws in history averages but not full-training counts, goals, XP or training badges", () => {
    const full = trainingSeries(101, { attempts: 6, hits: 6 });
    const partial = {
      ...full,
      results: full.results.slice(0, 1),
      score: full.results[0].points,
    };
    const state = { ...emptyState, sessions: [partial] };
    expect(stats(state)).toMatchObject({
      count: 0,
      partialCount: 1,
      shoot: 100,
    });
    expect(weeklyProgress(state, auditNow).count).toBe(0);
    expect(
      awardDevelopment(emptyState, state, auditNow).coaching!.xpEvents,
    ).toEqual([]);
    expect(
      achievements(state).find((a) => a.name === "Pierwszy trening")?.unlocked,
    ).toBe(false);
    const completed = { ...emptyState, sessions: [full] };
    expect(stats(completed)).toMatchObject({ count: 1, partialCount: 0 });
    expect(weeklyProgress(completed, auditNow).count).toBe(1);
    expect(
      awardDevelopment(emptyState, completed, auditNow).coaching!.xpEvents,
    ).toMatchObject([{ kind: "session", points: 35 }]);
    expect(
      achievements(completed).find((a) => a.name === "Pierwszy trening")
        ?.unlocked,
    ).toBe(true);
  });

  it("counts completed timed training consistently without treating an ordinary partial series as timed", () => {
    const session = trainingSeries(101);
    const timed = {
      ...session,
      drillId: "complete",
      timedPhase: 3,
      mentalExerciseDone: true,
      results: session.results.slice(0, 6),
      score: session.results.slice(0, 6).reduce((sum, a) => sum + a.points, 0),
    };
    const state = { ...emptyState, sessions: [timed] };
    expect(isCompletedTraining(timed)).toBe(true);
    expect(isCompletedTraining({ ...timed, drillId: "shoot-basic" })).toBe(
      false,
    );
    expect(stats(state).count).toBe(1);
    expect(weeklyProgress(state, auditNow).count).toBe(1);
    expect(
      awardDevelopment(emptyState, state, auditNow).coaching!.xpEvents,
    ).toMatchObject([{ kind: "session", points: 35 }]);
  });
});
