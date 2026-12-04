import type { Mode, Session } from "../../domain";

export function ScoringMeaning({
  mode,
  targetSize,
}: {
  mode: Mode;
  targetSize: number;
}) {
  return (
    <p className="muted small scoring-meaning">
      {mode === "shoot"
        ? "Trafienie: wybicie kuli celu lub carreau (Twoja kula zostaje w jej miejscu). Samo dotknięcie daje 1 punkt, ale nie jest trafieniem."
        : mode === "lob"
          ? "Trafienie w lobie: pierwsze lądowanie w kole o średnicy 50 cm. Osobno oceniasz odległość końcową od świnki (małej kulki celu)."
          : mode === "target"
            ? `Trafienie: kula w wyznaczonym celu o średnicy ${targetSize} cm.`
            : `Zmierz odległość kuli od świnki (małej kulki celu). Trafienie: do 60 cm. Cel techniczny: do 30 cm.${mode === "boundary" ? " Kula za linią nie jest trafieniem i daje 0 punktów." : ""}`}
    </p>
  );
}

export function SessionScoringMeaning({ session }: { session: Session }) {
  const modes = [...new Set(session.results.map((a) => a.mode))];
  return (
    <>
      {modes.map((mode) => (
        <ScoringMeaning
          key={mode}
          mode={mode}
          targetSize={session.targetSize}
        />
      ))}
    </>
  );
}
