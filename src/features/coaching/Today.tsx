import { TestReminders } from "./TestReminders";
import { TrainingPicker } from "./TrainingPicker";
import { goalStep, trainingGoals } from "../profile/intent";
import { lastRepeatableTraining, repeatLastTraining } from "./repeat";
import { RoutineGuide } from "../mental/RoutineGuide";
import {
  historySessions,
  dailyTraining,
  mentalRecommendation,
  progressEvidence,
  trainingReturn,
  trainingAlternative,
  createAlternativeSession,
} from "../product/model";
import {
  competitionTraining,
  daysUntilCompetition,
} from "../development/model";
import { type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, RotateCcw } from "lucide-react";
import { useApp } from "../../app-context";
import { drills } from "../../data";
import { recommendation, weeklyProgress } from "./model";
import { practiceModules, practiceSteps } from "../development/practices";
export function Today({ guide }: { guide?: ReactNode }) {
  const { state, save, busy } = useApp(),
    navigate = useNavigate();
  const r = recommendation(state),
    competition = competitionTraining(state),
    week = weeklyProgress(state),
    mental = mentalRecommendation(state),
    lastTraining = lastRepeatableTraining(state);
  const lastResult = historySessions(state).find(
    (session) =>
      Date.parse(session.completedAt!) <= Date.now() &&
      session.kind !== "test" &&
      !session.mastery &&
      !session.challenge,
  );
  const returning = trainingReturn(state);
  const alternative = !competition ? trainingAlternative(state) : null;
  const practice = state.coaching?.practiceDraft;
  const practiceModule = practiceModules.find(
    (module) => module.id === practice?.moduleId,
  );
  const precision = state.adventure?.precisionDraft;
  const duel = state.adventure?.duelDraft;
  const decisions = state.situations?.matchDraft;
  const resumableModules = [
    ...(practice && practiceModule
      ? [
          {
            title: practiceModule.title,
            progress: `Krok ${practice.step + 1} / ${practiceSteps(practice).length}`,
            to: "/coach/practice/session",
          },
        ]
      : []),
    ...(precision
      ? [
          {
            title: "Strzał precyzyjny",
            progress: `Zapisane strzały: ${precision.scores.length} / 20`,
            to: "/adventure/precision",
          },
        ]
      : []),
    ...(duel
      ? [
          {
            title: "Trening w parze",
            progress: `Zapisane rzuty: ${duel.scores.length} / ${duel.rounds * 2}`,
            to: "/adventure/duel",
          },
        ]
      : []),
    ...(decisions
      ? [
          {
            title: "Trening decyzji",
            progress: `Zapisane rozgrywki: ${decisions.ends.length} / ${decisions.scenarios.length}`,
            to: "/coach/match",
          },
        ]
      : []),
  ];
  const startSuggestion = async () => {
    if (state.draft) {
      navigate("/session");
      return;
    }
    const session = competition ?? dailyTraining(state);
    if (await save({ ...state, draft: session })) navigate("/session");
  };
  const repeat = async () => {
    const session = repeatLastTraining(state);
    if (session && (await save({ ...state, draft: session })))
      navigate("/session");
  };
  const startAlternative = async () => {
    const session = createAlternativeSession(state);
    if (session && (await save({ ...state, draft: session })))
      navigate("/session");
  };
  return (
    <div className="coach-page product-today">
      <div className="greeting">
        <div>
          <p className="eyebrow">TRENING PÉTANQUE NA BOISKU</p>
          <h1>Dzisiaj</h1>
          <p className="muted">
            Dla początkujących i graczy klubowych. Zapisuj rzuty.
          </p>
        </div>
      </div>
      {resumableModules.map(({ title, progress, to }) => (
        <section
          key={to}
          className="notice practice-resume"
          aria-label={`Rozpoczęty moduł: ${title}`}
        >
          <p className="eyebrow">ROZPOCZĘTY MODUŁ</p>
          <h2>{title}</h2>
          <p>{progress}</p>
          <Link className="button" to={to}>
            Wznów
          </Link>
        </section>
      ))}
      {!state.draft && lastTraining && (
        <button
          className="secondary quick-repeat"
          disabled={busy}
          onClick={() => void repeat()}
        >
          <RotateCcw size={18} /> Powtórz ostatni trening:{" "}
          {drills.find((d) => d.id === lastTraining.drillId)?.name}
        </button>
      )}
      {state.draft ? (
        <section className="coach-main">
          <p className="eyebrow">TRENING W TOKU</p>
          <h2>Dokończ rozpoczętą sesję</h2>
          <p>
            {state.draft.results.length} z {state.draft.plan.length} rzutów
            zapisanych. Twoje ustawienia i wyniki czekają.
          </p>
          <button
            className="button cream"
            disabled={busy}
            onClick={() => navigate("/session")}
          >
            Wznów trening <ArrowRight size={22} />
          </button>
        </section>
      ) : (
        <TrainingPicker />
      )}
      {returning && (
        <section className="notice" aria-label="Powrót po przerwie">
          <h2>Wracasz po przerwie</h2>
          <p>
            Ostatni pełny trening:{" "}
            {new Date(returning.lastAt).toLocaleDateString("pl-PL")}. Wyniki
            sprzed przerwy zostają punktem odniesienia. Wybierz znane warunki i
            zapisz nową serię, aby sprawdzić obecną formę.
          </p>
        </section>
      )}
      {alternative && (
        <section className="card" aria-label="Urozmaicenie treningu">
          <h2>Chcesz zmienić zadanie?</h2>
          <p>{alternative.reason}</p>
          <p>
            <b>
              {drills.find((d) => d.id === alternative.drillId)?.name} ·{" "}
              {alternative.distance} m
            </b>
          </p>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void startAlternative()}
          >
            Spróbuj innego wariantu
          </button>
          <p className="muted small">
            Możesz też powtórzyć ostatnią serię lub wybrać dowolny trening i
            dystans powyżej.
          </p>
        </section>
      )}
      <TestReminders />
      {!state.draft && (
        <details className="rules-notes card">
          <summary>Podpowiedzi do treningu · opcjonalnie</summary>
          <RoutineGuide expanded={false} />
          <h2>
            {competition
              ? "Przed zawodami: jakość i rutyna"
              : "Propozycja na podstawie wyników"}
          </h2>
          <p>
            {competition
              ? `Zawody ${daysUntilCompetition(state) === 0 ? "dzisiaj" : `za ${daysUntilCompetition(state)} dni`}. Krótka seria na znanym dystansie i spokojny reset.`
              : r.reason}
          </p>
          {mental && <p>{mental.reason}</p>}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void startSuggestion()}
          >
            {competition
              ? "Zacznij trening przed zawodami"
              : "Zacznij proponowany trening"}
          </button>
          <Link className="text-link" to="/coach/generator">
            Ułóż dłuższy trening →
          </Link>
        </details>
      )}
      {lastResult && (
        <>
          <section className="card" aria-labelledby="today-progress-title">
            <h2 id="today-progress-title">Czy robię postęp?</h2>
            {(state.player?.audience ?? state.adventure?.config?.audience) ===
              "junior" && (
              <p className="notice small">
                Rekomendacje w tym profilu obejmują 6–7 m. Ręczne serie na 8–10
                m zostają w historii i średnich całej historii, ale nie wpływają
                na rekomendacje. Dystans nadal wybierasz sam.
              </p>
            )}
            <p>{progressEvidence(state)}</p>
            <p>
              <b>
                {week.count} / {week.target}
              </b>{" "}
              treningi w tym tygodniu · {week.streak} tygodni regularności
              {week.perfect ? " · Perfect Week" : ""}.
            </p>
            <Link className="text-link" to="/progress">
              Mój postęp →
            </Link>
          </section>
          <section className="card" aria-labelledby="today-last-training-title">
            <h2 id="today-last-training-title">Ostatni trening</h2>
            {lastResult ? (
              <Link className="text-link" to={`/history/${lastResult.id}`}>
                {drills.find((d) => d.id === lastResult.drillId)?.name} ·{" "}
                {new Date(lastResult.completedAt!).toLocaleDateString("pl-PL")}
              </Link>
            ) : (
              <p>Zapisz trening, aby zobaczyć wyniki.</p>
            )}
          </section>
        </>
      )}
      <section className="card product-optional">
        <p className="eyebrow">KRÓTKIE ZADANIE · OPCJONALNE</p>
        <h2>Jedna kula dnia</h2>
        <p>Jedna próba, bez presji codziennego treningu.</p>
        <Link className="secondary" to="/coach/extras">
          Wybierz krótkie zadanie
        </Link>
      </section>
      {lastResult && (
        <section className="card">
          <h2>
            {state.player?.trainingGoal
              ? trainingGoals[state.player.trainingGoal]
              : "Twój kolejny krok"}
          </h2>
          <p>{goalStep(state.player?.trainingGoal).reason}</p>
          <Link
            className="text-link"
            to={goalStep(state.player?.trainingGoal).to}
          >
            {goalStep(state.player?.trainingGoal).title} →
          </Link>
          <p className="muted small">
            Cel możesz zmienić w <Link to="/profile">profilu</Link>. To
            podpowiedź; rodzaj treningu i dystans wybierasz sam.
          </p>
        </section>
      )}
      <div className="coach-links">
        <Link to="/coach/week">Mój tydzień</Link>
        <Link to="/coach/weaknesses">Do poprawy</Link>
        <Link to="/lessons/routine">Rutyna przed rzutem</Link>
        <Link to="/coach/competition">Mam zawody</Link>
      </div>
      <details className="rules-notes">
        <summary>Poznaj pozostałe możliwości</summary>
        <div className="coach-links">
          <Link to="/adventure">Plan treningowy · misje krok po kroku</Link>
          <Link to="/coach/development">
            Mój rozwój · poziomy techniczne z testów
          </Link>
          <Link to="/coach/match">Trening decyzji</Link>
        </div>
        {guide}
      </details>
      <details className="rules-notes">
        <summary>Zaawansowane warianty i sprawdziany</summary>
        <p>
          Spróbuj, gdy masz już punkt odniesienia z regularnych serii. Wyniki
          porównujesz z własnymi treningami.
        </p>
        <div className="coach-links">
          <Link to="/training?category=Testy">Testy kontrolne</Link>
          <Link to="/coach/mastery">Próby mistrzowskie</Link>
          <Link to="/coach/challenge">Pokonaj siebie</Link>
          <Link to="/coach/generator?focus=presja">Trening z presją</Link>
        </div>
      </details>
    </div>
  );
}
