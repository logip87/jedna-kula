import {
  choices,
  emptyState,
  type Mode,
  type Session,
  type State,
} from "../../src/domain";

export const auditNow = new Date("2026-12-02T11:00:00Z");

export function trainingSeries(
  index: number,
  {
    mode = "shoot",
    distance = 8,
    hits = 17,
    attempts = 20,
    completedAt,
  }: {
    mode?: Mode;
    distance?: number;
    hits?: number;
    attempts?: number;
    completedAt?: string;
  } = {},
): Session {
  const date =
    completedAt ??
    new Date(auditNow.getTime() - (101 - index) * 2 * 86400000).toISOString();
  const results = Array.from({ length: attempts }, (_, i) => {
    const choice = choices[mode].find((c) => c.hit === i < hits)!;
    return {
      id: `series-${index}-throw-${i}`,
      mode,
      distance,
      result: choice.label,
      points: choice.points,
      hit: choice.hit,
      carreau: !!choice.carreau,
      outside: !!choice.outside,
      ...(mode === "lob" ? { landingHit: choice.hit } : {}),
    };
  });
  return {
    id: `series-${index}`,
    drillId:
      mode === "shoot"
        ? "shoot-basic"
        : mode === "point"
          ? "point-basic"
          : mode === "target"
            ? "target"
            : mode,
    kind: "training",
    startedAt: date,
    completedAt: date,
    difficulty: "łatwy",
    targetSize: 100,
    boundary: 60,
    plan: results.map(({ mode, distance }) => ({ mode, distance })),
    results,
    score: results.reduce((sum, a) => sum + a.points, 0),
  };
}

export function decliningShooter(): State {
  return {
    ...structuredClone(emptyState),
    sessions: Array.from({ length: 100 }, (_, i) =>
      trainingSeries(i + 1, { hits: i >= 95 ? 5 : 17 }),
    ),
  };
}
