import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../../app-context";
import { drills } from "../../data";
import { modeNames } from "../coaching/model";
import { createGoalSession, goalProgress } from "./model";
import type { TrainingGoal } from "./types";

// Both entry points use the existing goal sample, threshold and session factory.
export function AccuracyGoalDetails({
  goal,
  nested = false,
}: {
  goal: TrainingGoal;
  nested?: boolean;
}) {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const progress = goalProgress(state, goal);
  const Heading = nested ? "h3" : "h2";
  return (
    <>
      <Heading>
        {modeNames[goal.mode!]} {goal.distance} m: {goal.baseline}% →{" "}
        {goal.target}%
      </Heading>
      <p>
        {progress.complete
          ? "Cel osiągnięty"
          : progress.ready
            ? `${progress.value}% / ${goal.target}%`
            : `Zbieramy dane: ${progress.samples} prób. Potrzeba 20 prób z 2 pełnych sesji po utworzeniu celu.`}
      </p>
      <progress
        aria-label={`Postęp celu ${modeNames[goal.mode!]} ${goal.distance} m`}
        value={progress.ready ? Math.min(progress.value, goal.target) : 0}
        max={goal.target}
      />
      <p className="muted">
        Liczą się nowe sesje w tych samych warunkach, w ćwiczeniu{" "}
        {drills.find((d) => d.id === goal.drillId)?.name}.
      </p>
      {createGoalSession(state, goal) ? (
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            if (state.draft) {
              navigate("/session");
              return;
            }
            const draft = createGoalSession(state, goal)!;
            if (await save({ ...state, draft })) navigate("/session");
          }}
        >
          Trenuj ten cel w tych samych warunkach
        </button>
      ) : (
        <Link
          className="secondary"
          to={goal.drillId ? `/training/${goal.drillId}` : "/coach/generator"}
        >
          Trenuj ten cel
        </Link>
      )}
    </>
  );
}
