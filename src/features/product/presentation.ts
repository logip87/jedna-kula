import type { Session } from "../../domain";

// Only ordinary, non-beta training views share the simplified presentation.
// This does not change session eligibility, scoring or recommendation rules.
export function usesSimpleTrainingPresentation(session: Session) {
  return (
    [
      "point-basic",
      "shoot-basic",
      "lob",
      "boundary",
      "target",
      "shoot-series",
      "roles",
      "complete",
      "situation",
    ].includes(session.drillId) &&
    session.kind !== "test" &&
    !session.missionId &&
    !session.mastery &&
    !session.challenge &&
    !session.coach?.oneChance &&
    session.trainingPlan?.focus !== "presja"
  );
}
