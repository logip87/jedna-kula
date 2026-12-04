import type { Session } from "../../domain";

export function canUndoLastThrow(session: Session): boolean {
  // Correcting a mistyped result does not add another sporting attempt.
  return session.results.length > 0 && !session.completedAt;
}

export function undoLastThrow(session: Session): Session {
  if (!canUndoLastThrow(session)) return session;
  const results = session.results.slice(0, -1);
  const index = session.trainingPlan?.blocks.findIndex(
    (block) =>
      block.kind === "throws" &&
      results.length >= block.start &&
      results.length < block.end,
  );
  return {
    ...session,
    situationChoice: undefined,
    results,
    score: results.reduce((sum, attempt) => sum + attempt.points, 0),
    ...(session.trainingPlan && index !== undefined && index >= 0
      ? { trainingPlan: { ...session.trainingPlan, index } }
      : {}),
  };
}
