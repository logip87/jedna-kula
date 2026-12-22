import type { TacticCase } from "../adventure/data";
export function TacticBoard({ scenario }: { scenario: TacticCase }) {
  const jack = scenario.jack ?? { x: 150, y: 220 };
  return (
    <div className="tactic-field">
      <svg
        className="tactic-board"
        viewBox="0 160 300 176"
        role="img"
        aria-label={scenario.description}
      >
        <rect
          x="1"
          y="161"
          width="298"
          height="174"
          rx="14"
          fill="#ede4ce"
          stroke="#c9b895"
        />
        {scenario.id === "terrain" && (
          <rect x="30" y="270" width="240" height="30" fill="#af9a76" />
        )}
        {scenario.balls.map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y})`}>
            <ellipse cy="5" rx="13" ry="10" fill="#60472d" opacity=".22" />
            <circle
              r="11"
              fill={b.team === "own" ? "#fffdf7" : "#28251e"}
              stroke="#1d1c18"
              strokeWidth="1.5"
            />
            <path
              d="M -7 -3 Q -5 -8 1 -8"
              fill="none"
              stroke={b.team === "own" ? "#c5b899" : "#aaa395"}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        ))}
        <circle
          cx={jack.x}
          cy={jack.y}
          r="5"
          fill="#e45615"
          stroke="#722d10"
          strokeWidth="1.5"
        />
        <path
          d="M150 326v-14m-5 5 5-5 5 5"
          stroke="#69583f"
          strokeWidth="2"
          fill="none"
        />
      </svg>
      <p className="tactic-key small">
        <span>Twoje</span>
        <span>Rywala</span>
        <span>Świnka</span>
      </p>
      <p className="small">
        {scenario.distance ?? 7} m · {scenario.surface ?? "Drobny żwir"} ·
        Ryzyko strzału: {scenario.shotRisk ?? "zależne od wejścia"}
      </p>
    </div>
  );
}
export function TacticalFeedback({
  scenario,
  choice,
}: {
  scenario: TacticCase;
  choice: number;
}) {
  const option = scenario.options[choice];
  if (!option) return null;
  return (
    <section className="tactic-feedback" role="status">
      <p className="eyebrow">TWÓJ PLAN: {option.title}</p>
      <p>{option.explanation}</p>
      {option.benefit && (
        <p>
          <b>Korzyść:</b> {option.benefit}
        </p>
      )}
      {option.risk && (
        <p>
          <b>Ryzyko:</b> {option.risk}
        </p>
      )}
      <p>
        <b>Alternatywa:</b>{" "}
        {option.alternative ??
          scenario.options[(choice + 1) % scenario.options.length].title}
      </p>
      <p>
        Porównaj warianty ze swoimi wynikami i terenem. Nie ma jednej
        gwarantowanej odpowiedzi dla każdego zawodnika.
      </p>
    </section>
  );
}
