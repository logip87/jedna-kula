import { revealConfirmation } from "../../revealConfirmation";
import { AccuracyGoalDetails } from "./AccuracyGoalDetails";
import { MentalFilters } from "../mental/Filters";
import { mentalCueText } from "../mental/cue";
import {
  mentalLevels,
  mentalLessons,
  type MentalCompetency,
  type MentalLevel,
} from "../mental/catalog";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Target,
  Trophy,
  CalendarDays,
  Wind,
  Activity,
  ArrowRight,
  Check,
  LockKeyhole,
  Info,
} from "lucide-react";
import { useApp } from "../../app-context";
import { localDay } from "../../domain";
import { drills } from "../../data";
import { changeWeeklyGoal, weeklyProgress } from "../coaching/model";
import {
  audience,
  chooseChallenge,
  competitionTraining,
  createMastery,
  createMicroGoal,
  createRoutineGoal,
  daysUntilCompetition,
  exerciseProgress,
  goalProgress,
  masteryDrills,
  skillScores,
  weeklyChallenge,
  xpLevel,
} from "./model";
import {
  advancePractice,
  physicalModuleHistory,
  practiceModules,
  practiceSteps,
  recommendedPhysicalModule,
  startPractice,
  selectPracticeCue,
  timeSincePractice,
} from "./practices";
import type { WeeklyChallenge } from "./types";

const stressLevels = [
  "Brak stresu",
  "Mały stres",
  "Umiarkowany stres",
  "Duży stres",
  "Bardzo duży stres",
];

function PageTitle({ title }: { title: string }) {
  return (
    <>
      <Link className="back" to="/">
        ← Dzisiaj
      </Link>
      <h1 className="sr-only">{title}</h1>
    </>
  );
}
export function Development() {
  const { state } = useApp();
  const scores = skillScores(state);
  const level = xpLevel(state.coaching?.xpEvents);
  const physicalDraft =
    state.coaching?.practiceDraft?.kind === "physical"
      ? state.coaching.practiceDraft
      : undefined;
  const draftModule = physicalDraft
    ? practiceModules.find((module) => module.id === physicalDraft.moduleId)
    : undefined;
  return (
    <div className="coach-page">
      <PageTitle title="Mój rozwój" />
      <section className="card development-xp">
        <p className="eyebrow">POZIOM AKTYWNOŚCI · {level.name}</p>
        <h2>
          Poziom {level.level} · {level.xp} XP
        </h2>
        <progress
          aria-label="XP do kolejnego poziomu"
          value={level.progress}
          max={level.needed}
        />
        <p>{level.needed - level.progress} XP do kolejnego poziomu.</p>
        <details>
          <summary>Za co dostaję XP?</summary>
          <p>
            XP nie mierzy umiejętności. Pełna seria minimum 6 rzutów: 35 XP,
            test: 50 XP. Bonus za rekord, powrót do priorytetu lub misję.
            Maksymalnie dwie serie nagradzane dziennie. Mental i ciało: po 20
            XP, najwyżej raz dziennie dla każdego rodzaju. Nowe lekcje też mają
            limit. Import i ponowne otwarcie wyniku nie dodają XP.
          </p>
        </details>
      </section>
      {physicalDraft && draftModule && (
        <section
          className="notice practice-resume"
          aria-label="Rozpoczęty moduł ruchowy"
        >
          <p className="eyebrow">ROZPOCZĘTY MODUŁ</p>
          <h2>Wznów: {draftModule.category}</h2>
          <p>
            Krok {physicalDraft.step + 1}/{practiceSteps(physicalDraft).length}
          </p>
          <Link className="button" to="/coach/practice/session">
            Wznów
          </Link>
        </section>
      )}
      <section className="card skill-panel">
        <h2>Umiejętności</h2>
        <details className="form-info">
          <summary aria-label="Jak liczymy poziomy umiejętności?">
            <Info size={20} />
          </summary>
          <p className="muted">
            Poziomy puenty, strzału i lobu wymagają 2 pełnych testów kontrolnych
            w tych samych warunkach. Zwykłe treningi zapisują wyniki i XP, ale
            nie zastępują testów. Kreska oznacza brak wystarczających danych.
          </p>
          {scores
            .filter((s) => !["point", "shoot", "lob"].includes(s.id))
            .map((s) => (
              <p key={s.id}>
                <b>{s.name}</b> {s.evidence}
              </p>
            ))}
        </details>
        <div className="development-skills">
          {scores.map((s) => (
            <article key={s.id}>
              <div className="development-skill-title">
                <h3>{s.name}</h3>
                <strong>
                  {s.level ?? "—"}
                  <small> / 10</small>
                </strong>
              </div>
              <progress
                aria-label={`Poziom: ${s.name}`}
                value={s.level ?? 0}
                max={10}
              />
              {s.level !== null && ["point", "shoot", "lob"].includes(s.id) && (
                <p>{s.evidence}</p>
              )}
              {["point", "shoot", "lob"].includes(s.id) && (
                <Link
                  className="text-link"
                  to={`/training/test-${s.id === "point" ? "target" : s.id}`}
                >
                  Wykonaj test <ArrowRight size={16} />
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>
      <div className="development-menu">
        {[
          ["/coach/week", "Mój tydzień", CalendarDays],
          ["/coach/goals", "Mikrocele", Target],
          ["/coach/mastery", "Próby mistrzowskie", Trophy],
          ["/coach/practice/mental", "Mental", Wind],
          ["/coach/practice/physical", "Ciało do gry", Activity],
          ["/coach/competition", "Mam zawody", CalendarDays],
          ["/coach/match", "Trening decyzji", Target],
          ["/coach/boss", "Sprawdziany rozdziałów", Trophy],
          ["/coach/extras", "Wyzwania własne", Target],
        ].map(([path, title, Icon]) => {
          const I = Icon as typeof Target;
          return (
            <Link className="card" key={String(path)} to={String(path)}>
              <I size={24} />
              <h3>{String(title)}</h3>
              <ArrowRight size={19} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
export function Week() {
  const { state, save, busy } = useApp();
  const week = weeklyProgress(state);
  const challenge = weeklyChallenge(state);
  return (
    <div className="coach-page">
      <PageTitle title="Mój tydzień" />
      <section className="card config compact-controls week-card">
        <h2>
          <strong>
            {week.count}/{week.target}
          </strong>{" "}
          sesji w tym tygodniu
        </h2>
        <progress
          aria-label="Sesje w tygodniu"
          value={Math.min(week.count, week.target)}
          max={week.target}
        />
        {week.perfect && (
          <p>
            <Check size={18} /> Cel tygodnia osiągnięty
          </p>
        )}
        <fieldset disabled={busy}>
          <legend>Cel tygodnia</legend>
          <div className="week-target">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                aria-pressed={week.target === n}
                onClick={() => void save(changeWeeklyGoal(state, n))}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>
        <p>
          Pełny tydzień · seria: <b>{week.streak}</b>
        </p>
        <div className="development-milestones week-badges">
          {[2, 4, 8, 12].map((n) => {
            const earned = state.awards?.some((a) => a.id === `perfect:${n}`);
            return (
              <span key={n} className={earned ? "earned" : ""}>
                {earned && <Check size={14} aria-label="Zdobyto" />}×{n}
              </span>
            );
          })}
        </div>
      </section>
      <section className="card config compact-controls">
        <h2>Wyzwanie tygodnia</h2>
        <p>
          {challenge.count} / {challenge.target}
          {challenge.complete ? " · wykonane" : ""}
        </p>
        <progress
          aria-label="Postęp wyzwania tygodniowego"
          value={Math.min(challenge.count, challenge.target)}
          max={challenge.target}
        />
        <label>
          <span className="sr-only">Wyzwanie tego tygodnia</span>
          <select
            value={challenge.kind}
            disabled={busy}
            onChange={(e) =>
              void save(
                chooseChallenge(
                  state,
                  e.target.value as WeeklyChallenge["kind"],
                ),
              )
            }
          >
            <option value="distances">3 różne dystanse</option>
            <option value="point-hits">100 celnych puent</option>
            <option value="shoot-attempts">
              50 strzałów z {audience(state) === "junior" ? 7 : 8} m
            </option>
            <option value="routine">3 pełne sesje z rutyną</option>
          </select>
        </label>
        <p className="muted small">
          Jedna nagroda za wyzwanie w tygodniu, także gdy zmienisz wybór.
        </p>
        <Link className="button" to="/coach/generator">
          Zaplanuj trening
        </Link>
      </section>
    </div>
  );
}
export function Goals() {
  const { state, save, busy } = useApp();
  const goals = state.coaching?.goals ?? [];
  const proposal = createMicroGoal(state);
  const goal =
    proposal !== state ? proposal.coaching?.goals?.at(-1) : undefined;
  const labels = {
    point: "puentę",
    shoot: "strzał",
    lob: "lob",
    boundary: "puentę przy linii",
    target: "celność",
  };
  return (
    <div className="coach-page">
      <PageTitle title="Mikrocele" />
      <section className="card config compact-controls">
        <h2>Wybierz następny krok</h2>
        {goal && (
          <p>
            Skuteczność: <b>{goal.baseline}%</b> → cel: <b>{goal.target}%</b>
          </p>
        )}
        <button
          className="button"
          disabled={busy || !goal}
          onClick={() => void save(createMicroGoal(state))}
        >
          {goal?.mode
            ? `Popraw ${labels[goal.mode]} na ${goal.distance} m`
            : "Cel skuteczności"}
        </button>
        {!goal && (
          <p className="muted">
            Potrzebujemy próbek do rekomendacji albo ten wariant ma już aktywny
            cel.
          </p>
        )}
        <button
          className="secondary"
          disabled={busy || createRoutineGoal(state) === state}
          onClick={() => void save(createRoutineGoal(state))}
        >
          Rutyna w 3 pełnych sesjach
        </button>
      </section>
      {goals.map((g) => {
        if (g.kind === "accuracy")
          return (
            <section className="card" key={g.id}>
              <AccuracyGoalDetails goal={g} />
            </section>
          );
        const p = goalProgress(state, g);
        return (
          <section className="card" key={g.id}>
            <h2>3 pełne sesje z rutyną</h2>
            <p>
              {p.complete
                ? "Cel osiągnięty"
                : p.ready
                  ? `${p.value} / ${g.target}`
                  : `Zbieramy dane: ${p.samples} prób. Potrzeba 20 prób z 2 pełnych sesji po utworzeniu celu.`}
            </p>
            <progress
              aria-label="Postęp celu rutyna"
              value={p.ready ? Math.min(p.value, g.target) : 0}
              max={g.target}
            />
            <Link
              className="secondary"
              to={g.drillId ? `/training/${g.drillId}` : "/coach/generator"}
            >
              Trenuj ten cel
            </Link>
          </section>
        );
      })}
    </div>
  );
}
export function Mastery() {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [tiers, setTiers] = useState<
    Record<string, "mastery" | "legendary" | "training">
  >({});
  return (
    <div className="coach-page">
      <PageTitle title="Próby mistrzowskie" />
      <details className="rules-notes mastery-help">
        <summary>Jak odblokować?</summary>
        <p>
          W dwóch ostatnich pełnych seriach w tych samych warunkach uzyskaj po
          min. 60% trafień, łącznie min. 20 prób. W lobie liczy się pierwsze
          lądowanie.
        </p>
        <p>
          Mistrz: 8/10 na stałym dystansie. Legenda: 8/10 na losowych dystansach
          po zdobyciu Mistrza. Możesz poprawić ostatni wpis.
        </p>
      </details>
      {error && <p role="alert">{error}</p>}
      {masteryDrills.map((id) => {
        const p = exerciseProgress(state, id);
        const d = drills.find((d) => d.id === id)!;
        const previous = p.qualifyingSession;
        const tier = p.unlocked
          ? (tiers[id] ?? (p.mastery ? "legendary" : "mastery"))
          : "training";
        return (
          <section
            className="card config compact-controls mastery-card"
            key={id}
          >
            <h2>{d.name}</h2>
            <div className="development-milestones">
              <span className={p.mastery ? "earned" : ""}>
                {!p.unlocked && (
                  <LockKeyhole size={14} aria-label="Zablokowane" />
                )}{" "}
                Mistrz {p.mastery && "✓"}
              </span>
              <span className={p.legendary ? "earned" : ""}>
                {!p.mastery && (
                  <LockKeyhole size={14} aria-label="Zablokowane" />
                )}{" "}
                Legenda {p.legendary && "✓"}
              </span>
            </div>
            {!p.unlocked ? (
              <p>
                {previous
                  ? `Jeszcze 1 seria na ${previous.plan[0].distance} m w tych samych warunkach. Ostatnio: ${previous.results.length} prób. Łącznie potrzeba 20 prób i min. 60% w każdej serii.`
                  : "Brakuje 2 serii po min. 60% trafień."}
              </p>
            ) : (
              <label>
                Wybierz trening
                <select
                  value={tier}
                  onChange={(e) =>
                    setTiers({ ...tiers, [id]: e.target.value as typeof tier })
                  }
                >
                  <option value="training">Zwykły trening</option>
                  <option value="mastery">Mistrz · 8/10</option>
                  {p.mastery && (
                    <option value="legendary">Legenda · 8/10</option>
                  )}
                </select>
              </label>
            )}
            {tier === "training" ? (
              <Link className="secondary" to={`/training/${id}`}>
                Trenuj i utrwal
              </Link>
            ) : (
              <button
                className="button"
                disabled={busy || !!state.draft}
                onClick={async () => {
                  try {
                    const session = createMastery(state, id, tier);
                    if (await save({ ...state, draft: session }))
                      navigate("/session");
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Nie udało się przygotować próby.",
                    );
                  }
                }}
              >
                {tier === "mastery" ? "Próba Mistrza" : "Próba Legendy"}
              </button>
            )}
          </section>
        );
      })}
      {state.draft && (
        <Link className="button" to="/session">
          Wznów otwartą sesję
        </Link>
      )}
    </div>
  );
}
export function PracticeLibrary({ kind }: { kind: "mental" | "physical" }) {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const [variant, setVariant] = useState<"junior" | "adult">(
    audience(state) === "junior" ? "junior" : "adult",
  );
  const [minutes, setMinutes] = useState<5 | 10>(5);
  const [before, setBefore] = useState<number | "">("");
  const [competency, setCompetency] = useState<MentalCompetency | "all">("all");
  const [mentalLevel, setMentalLevel] = useState<MentalLevel | "all">("all");
  const [search] = useSearchParams();
  const selectedLesson = search.get("lesson");
  const completedId = search.get("completed");
  const draft = state.coaching?.practiceDraft;
  const physicalDraft = draft?.kind === "physical" ? draft : undefined;
  const recommended =
    kind === "physical" ? recommendedPhysicalModule(state) : undefined;
  const physicalHistory =
    kind === "physical" ? physicalModuleHistory(state) : [];
  const completedPractice = state.coaching?.practiceHistory?.find(
    (practice) => practice.id === completedId && practice.kind === "physical",
  );
  const otherPhysicalPracticeToday = (
    state.coaching?.practiceHistory ?? []
  ).some(
    (practice) =>
      practice.kind === "physical" &&
      practice.id !== completedId &&
      practice.completedAt &&
      localDay(new Date(practice.completedAt)) === localDay(new Date()),
  );
  const xpWasAlreadyEarned =
    otherPhysicalPracticeToday &&
    state.coaching?.xpEvents?.some(
      (event) =>
        event.kind === "physical" &&
        localDay(new Date(event.earnedAt)) === localDay(new Date()),
    );
  const last = state.coaching?.practiceHistory
    ?.filter((p) => p.kind === kind)
    .at(-1);
  return (
    <div className="coach-page">
      <PageTitle
        title={kind === "mental" ? "Mental w praktyce" : "Ciało do gry"}
      />
      {completedPractice && (
        <section
          className="notice practice-complete"
          aria-label="Ukończony moduł ruchowy"
        >
          <p className="eyebrow">MODUŁ UKOŃCZONY</p>
          <h2>Dobre przygotowanie do gry.</h2>
          <p>Możesz teraz przejść do spokojnego treningu z kulą.</p>
          {xpWasAlreadyEarned && (
            <p className="muted small">
              Dzisiejsze punkty za przygotowanie ruchowe zostały już przyznane.
            </p>
          )}
          <div className="notice-actions">
            <Link className="button" to="/">
              Przejdź do dzisiejszego treningu
            </Link>
            <Link className="secondary" to="/coach/practice/physical">
              Wybierz kolejny moduł
            </Link>
          </div>
        </section>
      )}
      {physicalDraft && (
        <section
          className="notice practice-resume"
          aria-label="Rozpoczęty moduł ruchowy"
        >
          <p className="eyebrow">ROZPOCZĘTY MODUŁ</p>
          <h2>
            Wznów:{" "}
            {
              practiceModules.find(
                (module) => module.id === physicalDraft.moduleId,
              )?.category
            }
          </h2>
          <p>
            Krok {physicalDraft.step + 1}/{practiceSteps(physicalDraft).length}
          </p>
          <Link className="button" to="/coach/practice/session">
            Wznów
          </Link>
        </section>
      )}
      {last && (
        <p className="success">
          Ostatni moduł zapisany:{" "}
          {practiceModules.find((m) => m.id === last.moduleId)?.title}
          {last.checkin
            ? ` · stres przed: ${last.checkin.before === undefined ? "brak odpowiedzi" : `${last.checkin.before}/5`}, po: ${last.checkin.after === undefined ? "brak odpowiedzi" : `${last.checkin.after}/5`}`
            : ""}
          .
        </p>
      )}
      {kind === "mental" && state.coaching?.pendingMentalCueLessonId && (
        <section className="notice" aria-label="Wskazówka do następnej serii">
          <p>
            Na następną serię: „
            {mentalCueText(state.coaching.pendingMentalCueLessonId)}”
          </p>
          <div className="notice-actions">
            <Link className="button" to="/training">
              Przejdź do treningu technicznego
            </Link>
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void save({
                  ...state,
                  coaching: {
                    ...state.coaching!,
                    pendingMentalCueLessonId: undefined,
                  },
                })
              }
            >
              Usuń wskazówkę
            </button>
          </div>
        </section>
      )}
      <section
        className={
          kind === "physical"
            ? "card config compact-controls physical-picker"
            : "card config"
        }
      >
        {kind === "physical" ? (
          <>
            {recommended && !physicalDraft && (
              <h2>{recommended.module.category}</h2>
            )}
            <label>
              Wariant
              <select
                value={variant}
                onChange={(e) =>
                  setVariant(e.target.value as "junior" | "adult")
                }
              >
                <option value="junior">Junior</option>
                <option value="adult">Dorosły</option>
              </select>
            </label>
            <fieldset>
              <legend>Czas orientacyjny</legend>
              <div className="filters">
                {([5, 10] as const).map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === minutes}
                    className={n === minutes ? "selected" : ""}
                    onClick={() => setMinutes(n)}
                  >
                    {n} min
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="small">
              {variant === "junior" && "Ćwicz z dorosłym. "}Ruszaj się
              spokojnie, w wygodnym zakresie. Przerwij, jeśli poczujesz ból.
            </p>
            {recommended && !physicalDraft && (
              <button
                className="button"
                disabled={busy || !!draft}
                onClick={async () => {
                  if (
                    await save(
                      startPractice(
                        state,
                        recommended.module.id,
                        minutes,
                        variant,
                      ),
                    )
                  )
                    navigate("/coach/practice/session");
                }}
              >
                Zacznij: {recommended.module.category.toLowerCase()}
              </button>
            )}
            <details>
              <summary>Jak wygląda moduł?</summary>
              <p>
                To rozgrzewka, nie leczenie urazów. Czas jest orientacyjny i
                obejmuje instrukcje oraz spokojne przejścia. Wersja około 10 min
                dodaje proste, spokojne ruchy. Możesz przerwać moduł bez
                zaliczenia i wrócić do niego później.
              </p>
            </details>
          </>
        ) : (
          <label>
            Jak duży stres czujesz przed ćwiczeniem?
            <select
              value={before}
              onChange={(e) =>
                setBefore(e.target.value === "" ? "" : Number(e.target.value))
              }
            >
              <option value="">Bez odpowiedzi</option>
              {stressLevels.map((label, index) => (
                <option key={index + 1} value={index + 1}>
                  {index + 1} — {label}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
      {draft && !physicalDraft && (
        <Link className="button" to="/coach/practice/session">
          Wznów rozpoczęty moduł
        </Link>
      )}
      {kind === "mental" && (
        <MentalFilters
          competency={competency}
          level={mentalLevel}
          onCompetency={setCompetency}
          onLevel={setMentalLevel}
        />
      )}
      {kind === "mental" && selectedLesson && (
        <p>
          Wybrane ćwiczenie z lekcji.{" "}
          <Link to="/coach/practice/mental">Pokaż wszystkie ćwiczenia</Link>
        </p>
      )}
      <div className="development-skills">
        {practiceModules
          .filter(
            (m) =>
              m.kind === kind &&
              (kind !== "mental" ||
                ((competency === "all" || m.competency === competency) &&
                  (mentalLevel === "all" || m.level === mentalLevel) &&
                  (!selectedLesson || m.lessonId === selectedLesson))),
          )
          .map((m) => (
            <section className="card config" key={m.id}>
              <p className="eyebrow">
                {m.category} ·{" "}
                {kind === "mental"
                  ? `${mentalLevels.find((l) => l.id === m.level)?.name} · 2`
                  : `około ${minutes}`}{" "}
                min
              </p>
              <h2>{m.title}</h2>
              <p>{m.description}</p>
              <details>
                <summary>Zobacz ćwiczenia</summary>
                <ol className="coach-blocks">
                  {(variant === "junior"
                    ? (m.juniorSteps ?? m.steps)
                    : m.steps
                  ).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </details>
              <button
                className="button"
                disabled={busy || !!state.coaching?.practiceDraft}
                onClick={async () => {
                  if (
                    await save(
                      startPractice(
                        state,
                        m.id,
                        kind === "mental" ? 2 : minutes,
                        variant,
                        before === "" ? undefined : before,
                      ),
                    )
                  )
                    navigate("/coach/practice/session");
                }}
              >
                Zacznij moduł
              </button>
            </section>
          ))}
      </div>
      {kind === "physical" && (
        <section className="card practice-history">
          <h2>Twoje moduły ruchowe</h2>
          {physicalHistory.map((item) => (
            <div key={item.module.id}>
              <h3>{item.module.category}</h3>
              <p>
                Ostatnio: {timeSincePractice(item.lastCompletedAt)} ·
                Ukończenia: {item.completed}
              </p>
            </div>
          ))}
        </section>
      )}
      {kind === "mental" && (
        <Link className="secondary" to="/lessons">
          Lekcje pięciu kompetencji mentalnych
        </Link>
      )}
    </div>
  );
}
export function PracticeActive() {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const [after, setAfter] = useState<number | "">("");
  const [confirm, setConfirm] = useState(false);
  const draft = state.coaching?.practiceDraft;
  if (!draft)
    return (
      <div className="coach-page">
        <PageTitle title="Wybierz moduł" />
        <Link className="button" to="/coach/practice/mental">
          Mental
        </Link>
        <Link className="secondary" to="/coach/practice/physical">
          Ciało do gry
        </Link>
      </div>
    );
  const module = practiceModules.find((m) => m.id === draft.moduleId)!;
  const steps = practiceSteps(draft);
  const last = draft.step === steps.length - 1;
  return (
    <div className="active coach-guided">
      <p className="eyebrow">
        {draft.kind === "physical"
          ? `Około ${draft.minutes} min · krok ${draft.step + 1} / ${steps.length}`
          : `${draft.minutes} MIN · KROK ${draft.step + 1} / ${steps.length}`}
      </p>
      <h1>{module.title}</h1>
      <p className="development-practice-step">{steps[draft.step]}</p>
      {last && draft.kind === "mental" && (
        <label>
          Wskazówka do następnej serii (opcjonalnie)
          <select
            disabled={busy}
            value={draft.cueLessonId ?? ""}
            onChange={(e) =>
              void save(selectPracticeCue(state, e.target.value || undefined))
            }
          >
            <option value="">Bez nowej wskazówki</option>
            {[...new Set([module.lessonId, "routine", "mistake"])].map((id) => {
              const lesson = mentalLessons.find((l) => l.id === id);
              return lesson ? (
                <option key={id} value={id}>
                  {mentalCueText(lesson.id)}
                </option>
              ) : null;
            })}
          </select>
          <span className="muted small">
            Pojawi się przy rzutach w następnym nowym treningu. Testy i wyzwania
            ją zachowają na później.
          </span>
        </label>
      )}
      {last && draft.kind === "mental" && (
        <label>
          Jak duży stres czujesz po ćwiczeniu?
          <select
            value={after}
            onChange={(e) =>
              setAfter(e.target.value === "" ? "" : Number(e.target.value))
            }
          >
            <option value="">Bez odpowiedzi</option>
            {stressLevels.map((label, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1} — {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="action-group action-stack">
        <button
          className="button"
          disabled={busy}
          onClick={async () => {
            if (
              await save(
                advancePractice(
                  state,
                  last && draft.kind === "mental" && after !== ""
                    ? after
                    : undefined,
                ),
              )
            ) {
              if (last)
                navigate(
                  draft.kind === "physical"
                    ? `/coach/practice/physical?completed=${draft.id}`
                    : `/coach/practice/${draft.kind}`,
                );
            }
          }}
        >
          {last ? "Zakończ i zapisz moduł" : "Wykonane · następny krok"}
        </button>
        {draft.step > 0 && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void save({
                ...state,
                coaching: {
                  weeklyGoals: [],
                  ...state.coaching,
                  practiceDraft: { ...draft, step: draft.step - 1 },
                },
              })
            }
          >
            Wróć do poprzedniego kroku
          </button>
        )}
        <Link className="secondary" to="/">
          Przerwa · wróć do Dzisiaj
        </Link>
        <button className="secondary" onClick={() => setConfirm(true)}>
          Przerwij moduł
        </button>
      </div>
      {confirm && (
        <div className="notice" ref={revealConfirmation} tabIndex={-1} role="alert">
          <p>
            Przerwany moduł nie zostanie zaliczony. Możesz wrócić do tego modułu
            później.
          </p>
          <div className="action-group">
            <button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  await save({
                    ...state,
                    coaching: {
                      weeklyGoals: [],
                      ...state.coaching,
                      practiceDraft: undefined,
                    },
                  })
                )
                  navigate(`/coach/practice/${draft.kind}`);
              }}
            >
              Tak, przerwij moduł
            </button>
            <button className="secondary" onClick={() => setConfirm(false)}>
              Wróć do ćwiczenia
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
export function Competition() {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  const [date, setDate] = useState(
    state.coaching?.competition?.date ?? localDay(new Date()),
  );
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(!state.coaching?.competition);
  const formatDate = (iso: string) => iso.split("-").reverse().join(".");
  const days = daysUntilCompetition(state);
  const session = competitionTraining(state);
  const quickDate = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return localDay(d);
  };
  return (
    <div className="coach-page">
      <PageTitle title="Mam zawody" />
      {state.coaching?.competition && !editing ? (
        <div className="competition-date">
          <b role="status">
            {saved ? "Termin zapisany" : "Termin zawodów"} ·{" "}
            {formatDate(state.coaching.competition.date)}
          </b>
          <button className="secondary" onClick={() => setEditing(true)}>
            Zmień
          </button>
        </div>
      ) : (
        <form
          className="card config compact-controls competition-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await save({
                ...state,
                coaching: {
                  weeklyGoals: [],
                  ...state.coaching,
                  competition: { date },
                },
              })
            ) {
              setSaved(true);
              setEditing(false);
            }
          }}
        >
          <label>
            Data zawodów
            <span className="date-control">
              <input
                type="date"
                required
                min={localDay(new Date())}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSaved(false);
                }}
              />
              <span aria-hidden="true">
                {date ? formatDate(date) : "dd.mm.rrrr"}{" "}
                <CalendarDays size={20} />
              </span>
            </span>
          </label>
          <fieldset>
            <legend>Zawody za…</legend>
            <div className="filters">
              {[1, 3, 7, 14].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={date === quickDate(n)}
                  onClick={() => {
                    setDate(quickDate(n));
                    setSaved(false);
                  }}
                >
                  {n} {n === 1 ? "dzień" : "dni"}
                </button>
              ))}
            </div>
          </fieldset>
          <button className="button" disabled={busy}>
            Zapisz termin zawodów
          </button>
          {state.coaching?.competition && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() =>
                void save({
                  ...state,
                  coaching: {
                    weeklyGoals: [],
                    ...state.coaching,
                    competition: undefined,
                  },
                })
              }
            >
              Usuń termin
            </button>
          )}
        </form>
      )}
      {session && (
        <section className="card config compact-controls competition-plan">
          <h2>
            {days === 0
              ? "Dzień zawodów"
              : `Do zawodów: ${days} ${days === 1 ? "dzień" : "dni"}`}
          </h2>
          <p>
            {session.trainingPlan!.minutes} min · {session.plan.length} rzutów ·{" "}
            {session.plan[0].distance} m. Znany dystans, stała rutyna, krótki
            reset.
          </p>
          <ol className="coach-blocks">
            {session.trainingPlan!.blocks.map((b, i) => (
              <li key={i}>
                <b>
                  {b.minutes} min · {b.title}
                </b>
                <p>{b.instruction}</p>
              </li>
            ))}
          </ol>
          {state.draft ? (
            <Link className="button" to="/session">
              Wznów otwartą sesję
            </Link>
          ) : (
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                if (await save({ ...state, draft: session }))
                  navigate("/session");
              }}
            >
              Zacznij przygotowanie
            </button>
          )}
          <Link className="secondary" to="/adventure/tactics">
            Krótka sytuacja meczowa
          </Link>
        </section>
      )}
      {days !== null && days > 14 && (
        <p className="notice">
          Termin jest jeszcze odległy. Kontynuuj zwykły trening; plan
          przygotowania pojawi się 14 dni przed zawodami.
        </p>
      )}
      {days !== null && days < 0 && (
        <p className="notice">Ten termin już minął. Zapisz następne zawody.</p>
      )}
    </div>
  );
}
