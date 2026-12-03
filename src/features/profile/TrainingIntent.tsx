import {
  playingStyles,
  trainingGoals,
  type PlayingStyle,
  type TrainingGoal,
} from "./intent";

export function IntentFields({
  style,
  goal,
  onStyle,
  onGoal,
}: {
  style: PlayingStyle | "";
  goal: TrainingGoal | "";
  onStyle: (value: PlayingStyle | "") => void;
  onGoal: (value: TrainingGoal | "") => void;
}) {
  return (
    <>
      <label>
        Jak dziś grasz?
        <select
          value={style}
          onChange={(e) => onStyle(e.target.value as typeof style)}
        >
          <option value="">Wybierz, jeśli chcesz</option>
          {Object.entries(playingStyles).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Co chcesz osiągnąć?
        <select
          value={goal}
          onChange={(e) => onGoal(e.target.value as typeof goal)}
        >
          <option value="">Wybierz, jeśli chcesz</option>
          {Object.entries(trainingGoals).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
