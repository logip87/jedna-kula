import { seriesLengths, type SeriesLength } from "./selection";

export function SeriesFields({
  distances,
  distance,
  attempts,
  onDistance,
  onAttempts,
  attemptsLabel = "Liczba rzutów",
}: {
  distances: number[];
  distance: number;
  attempts: SeriesLength;
  onDistance: (distance: number) => void;
  onAttempts: (attempts: SeriesLength) => void;
  attemptsLabel?: string;
}) {
  return (
    <div className="training-fields">
      <label>
        Odległość
        <select
          aria-label="Odległość"
          value={distance}
          onChange={(e) => onDistance(Number(e.target.value))}
        >
          {distances.map((d) => (
            <option key={d} value={d}>
              {d} m
            </option>
          ))}
        </select>
      </label>
      <label>
        {attemptsLabel}
        <select
          aria-label={attemptsLabel}
          value={attempts}
          onChange={(e) => onAttempts(Number(e.target.value) as SeriesLength)}
        >
          {seriesLengths.map((n) => (
            <option key={n} value={n}>
              {n} rzutów
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
