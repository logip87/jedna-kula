import { ScoringMeaning } from "./ScoringMeaning";
import { SeriesFields } from "./SeriesFields";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CircleDot,
  Crosshair,
  MoveUpRight,
  PanelLeft,
  Brain,
  Route,
} from "lucide-react";
import { useApp } from "../../app-context";
import { drills } from "../../data";
import {
  createSelectedTraining,
  trainingChoices,
  trainingSelection,
  type TrainingChoice,
  type TrainingSelection,
} from "./selection";
import { modeNames } from "./model";
import { LobSetup } from "../../LobSetup";

const icons = [CircleDot, Crosshair, MoveUpRight, PanelLeft];

export function TrainingPicker() {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const [selection, setSelection] = useState(() => trainingSelection(state));
  const [otherSelections, setOtherSelections] = useState<
    Partial<Record<TrainingChoice, TrainingSelection>>
  >({});
  const choose = (drillId: TrainingChoice) => {
    if (drillId === selection.drillId) return;
    setOtherSelections({ ...otherSelections, [selection.drillId]: selection });
    setSelection(otherSelections[drillId] ?? trainingSelection(state, drillId));
  };
  const drill = drills.find((d) => d.id === selection.drillId)!;
  return (
    <section className="card training-picker" aria-label="Wybór treningu">
      <div className="training-picker-heading">
        <h2>Gotowy trening</h2>
        <Link
          className="training-help-link"
          to="/start"
          aria-label="Pierwszy raz? Jak przygotować ćwiczenie"
        >
          Pierwszy raz?
        </Link>
      </div>
      <div
        className="training-choice-grid"
        role="group"
        aria-label="Rodzaj treningu"
      >
        {trainingChoices.map((choice, index) => {
          const Icon = icons[index];
          return (
            <button
              key={choice.id}
              type="button"
              className="training-choice"
              aria-label={choice.title}
              aria-describedby={`choice-${choice.id}`}
              aria-pressed={selection.drillId === choice.id}
              onClick={() => choose(choice.id)}
            >
              <Icon size={24} aria-hidden="true" />
              <span>
                <b>{choice.title}</b>
                <small id={`choice-${choice.id}`}>{choice.description}</small>
              </span>
            </button>
          );
        })}
      </div>
      <form
        className="training-setup"
        aria-label={`Ustawienia: ${modeNames[drill.mode]} ${selection.distance} m`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (state.draft) {
            navigate("/session");
            return;
          }
          if (
            await save({ ...state, draft: createSelectedTraining(selection) })
          )
            navigate("/session");
        }}
      >
        <SeriesFields
          distances={drill.distances}
          distance={selection.distance}
          attempts={selection.attempts}
          onDistance={(distance) => setSelection({ ...selection, distance })}
          onAttempts={(attempts) => setSelection({ ...selection, attempts })}
        />
        {(state.player?.audience ?? state.adventure?.config?.audience) ===
          "junior" &&
          selection.distance > 7 && (
            <p className="notice small">
              Ten dystans zapiszesz w historii. Rekomendacje w tym profilu
              obejmują 6–7 m, więc ta seria nie wpłynie na ich wybór.
            </p>
          )}
        <button className="button" disabled={busy}>
          ZACZNIJ TRENING <ArrowRight size={22} aria-hidden="true" />
        </button>
        {(state.player?.audience ?? state.adventure?.config?.audience) ===
          "junior" && (
          <p className="muted small">
            Rekomendacje w tym profilu obejmują 6–7 m. Dystans nadal wybierasz
            sam.
          </p>
        )}
        {!state.sessions.some((s) => s.completedAt) && (
          <p className="muted small">
            Na początek możesz zostawić ustawienia i od razu zacząć.
          </p>
        )}
        <details className="rules-notes" key={selection.drillId}>
          <summary>Ustawienie ćwiczenia i sposób zapisu</summary>
          <p className="muted small">
            Poziom: {selection.difficulty}. Zachowujemy ostatnie ustawienia tego
            ćwiczenia.
          </p>
          <p className="muted">
            {drill.mode === "lob"
              ? "Oceń miejsce pierwszego lądowania, a potem końcową odległość kuli od świnki."
              : drill.mode === "shoot"
                ? "Ustaw kulę do strzału i zapisuj rezultat każdej próby."
                : drill.mode === "boundary"
                  ? `Ustaw świnkę ${selection.boundary} cm od linii. Kula za linią daje 0 punktów; pozostałe oceń według odległości od świnki.`
                  : `Ustaw świnkę (małą kulkę celu) ${selection.distance} m od koła, w którym stoisz. Po każdym rzucie zmierz odległość swojej kuli od świnki.`}
          </p>
          <ScoringMeaning mode={drill.mode} targetSize={selection.targetSize} />
          {drill.mode === "lob" && <LobSetup distance={selection.distance} />}
          <label className="checkbox">
            <input
              type="checkbox"
              checked={selection.trackDirections}
              onChange={(e) =>
                setSelection({
                  ...selection,
                  trackDirections: e.target.checked,
                })
              }
            />
            Zapisuj kierunki rzutów
          </label>
          <p className="muted small">
            Wyniki porównujemy dla tego samego rodzaju treningu, dystansu i
            ustawienia celu.
          </p>
        </details>
      </form>
      <div
        className="training-extra-links"
        aria-label="Pozostałe rodzaje treningu"
      >
        <Link
          className="training-choice"
          to="/adventure/tactics"
          aria-label="Taktyka"
        >
          <Route size={24} aria-hidden="true" />
          <span>
            <b>Taktyka</b>
            <small>Decyzje w sytuacjach meczowych.</small>
          </span>
        </Link>
        <Link
          className="training-choice"
          to="/coach/practice/mental"
          aria-label="Trening mentalny"
        >
          <Brain size={24} aria-hidden="true" />
          <span>
            <b>Trening mentalny</b>
            <small>Rutyna, koncentracja i praca z presją.</small>
          </span>
        </Link>
      </div>
    </section>
  );
}
