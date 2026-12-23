import { ProgressionInfo } from "../product/ProgressionInfo";
import { useEffect, useState } from "react";
import { Users, Trophy, RotateCcw } from "lucide-react";
import { useApp } from "../../app-context";
import { maxPoints, scoringChoices } from "../../domain";
import { addDuelScore, type Duel } from "./model";
import { AdventureBack, AdventureHeading } from "./ui";
import { useThrowInput } from "../../useThrowInput";
const totals = (d: Duel) =>
  [0, 1].map((player) =>
    d.scores
      .filter((s) => s.player === player)
      .reduce((a, b) => a + b.points, 0),
  );
export function DuelTraining() {
  const { state, save, busy } = useApp();
  const input = useThrowInput();
  const [first, setFirst] = useState("Gracz 1");
  const [second, setSecond] = useState("Gracz 2");
  const [kind, setKind] = useState<"versus" | "team">("versus");
  const [mode, setMode] = useState<"point" | "shoot">("point");
  const [distance, setDistance] = useState(6);
  const [rounds, setRounds] = useState(3);
  const [target, setTarget] = useState(12);
  const draft = state.adventure?.duelDraft;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [draft?.id]);
  const history = state.adventure?.duelHistory ?? [];
  const last = history.at(-1);
  const max = rounds * 2 * maxPoints(mode);
  const start = async () => {
    if (draft) return;
    await save({
      ...state,
      adventure: {
        ...state.adventure,
        duelDraft: {
          id: crypto.randomUUID(),
          startedAt: new Date().toISOString(),
          names: [first.trim(), second.trim()],
          kind,
          mode,
          ...(mode === "shoot" ? { shootScoring: "three-point" as const } : {}),
          distance,
          rounds,
          target: Math.min(max, Math.max(1, target)),
          scores: [],
        },
      },
    });
  };
  if (!draft)
    return (
      <div className="adventure-page">
        <AdventureBack />
        <AdventureHeading title="Trening w parze" />
        {last && (
          <section className="duel-result">
            <Trophy size={32} />
            <p className="eyebrow">TRENING W PARZE ZAPISANY</p>
            <h2>
              {last.kind === "team"
                ? totals(last).reduce((a, b) => a + b, 0) >= last.target
                  ? "Wspólny cel osiągnięty!"
                  : "Macie punkt wyjścia na rewanż."
                : totals(last)[0] === totals(last)[1]
                  ? "Remis!"
                  : `Wygrywa ${last.names[totals(last)[0] > totals(last)[1] ? 0 : 1]}`}
            </h2>
            <p>
              {last.names[0]}: {totals(last)[0]} pkt · {last.names[1]}:{" "}
              {totals(last)[1]} pkt
              {last.kind === "team"
                ? ` · wspólnie ${totals(last).reduce((a, b) => a + b, 0)} / ${last.target}`
                : ""}
            </p>
            <button
              className="secondary"
              disabled={busy || input.cooling}
              onClick={(event) => {
                if (event.detail > 1) return;
                void input.record(() =>
                  save({
                    ...state,
                    adventure: {
                      ...state.adventure,
                      duelDraft: {
                        ...last,
                        completedAt: undefined,
                        scores: last.scores.slice(0, -1),
                      },
                    },
                  }),
                );
              }}
            >
              <RotateCcw size={18} /> Popraw ostatni wynik
            </button>
          </section>
        )}
        <section className="card">
          <Users size={28} />
          <h2>Ustaw trening w parze</h2>
          <div className="two-col">
            <label>
              Pierwsza osoba
              <input
                value={first}
                maxLength={30}
                onChange={(e) => setFirst(e.target.value)}
              />
            </label>
            <label>
              Druga osoba
              <input
                value={second}
                maxLength={30}
                onChange={(e) => setSecond(e.target.value)}
              />
            </label>
          </div>
          <fieldset className="adventure-switch">
            <legend>Jak gracie?</legend>
            <button
              aria-pressed={kind === "versus"}
              onClick={() => setKind("versus")}
            >
              Pojedynek
            </button>
            <button
              aria-pressed={kind === "team"}
              onClick={() => setKind("team")}
            >
              Wspólny cel
            </button>
          </fieldset>
          <label>
            Zadanie
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "point" | "shoot")}
            >
              <option value="point">Puenta</option>
              <option value="shoot">Strzał</option>
            </select>
          </label>
          <div className="two-col">
            <label>
              Dystans
              <select
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
              >
                {[6, 7, 8, 9].map((n) => (
                  <option key={n} value={n}>
                    {n} m
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rundy
              <select
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
              >
                <option value={3}>3 rundy</option>
                <option value={6}>6 rund</option>
              </select>
            </label>
          </div>
          {kind === "team" && (
            <label>
              Wspólny cel punktowy
              <input
                type="number"
                min={1}
                max={max}
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
              />
            </label>
          )}
          <p>
            Rzucajcie na zmianę po jednej kuli. Po każdym rzucie odtwórzcie ustawienie celu.
          </p>
          <button
            className="primary"
            disabled={
              busy ||
              !first.trim() ||
              !second.trim() ||
              !Number.isFinite(target)
            }
            onClick={start}
          >
            Rozpocznij trening w parze
          </button>
        </section>
        <details className="rules-notes">
          <summary>Historia treningów w parze ({history.length})</summary>
          {history.length ? (
            history
              .slice()
              .reverse()
              .map((d) => (
                <p key={d.id}>
                  {d.names[0]} {totals(d)[0]} : {totals(d)[1]} {d.names[1]} ·{" "}
                  {d.kind === "team" ? "wspólny cel" : "pojedynek"} ·{" "}
                  {d.distance} m
                </p>
              ))
          ) : (
            <p>Pierwszy zakończony trening w parze pojawi się tutaj.</p>
          )}
        </details>
        <ProgressionInfo fixedPlan="duel" />
      </div>
    );
  const player = draft.scores.length % 2;
  const scores = totals(draft);
  const record = async (points: number) => {
    const next = addDuelScore(draft, points);
    await save({
      ...state,
      adventure: {
        ...state.adventure,
        duelDraft: next.completedAt ? undefined : next,
        duelHistory: next.completedAt
          ? [
              ...history.filter((entry) => entry.id !== next.id),
              {
                ...next,
                completedAt:
                  history.find((entry) => entry.id === next.id)?.completedAt ??
                  next.completedAt,
              },
            ]
          : history,
      },
    });
  };
  return (
    <div className="adventure-page field-duel">
      <AdventureBack />
      <h1 className="sr-only" aria-live="polite">
        Teraz: {draft.names[player]}
      </h1>
      <p className="duel-round">
        Runda {Math.floor(draft.scores.length / 2) + 1}/{draft.rounds} ·{" "}
        {draft.mode === "point" ? "Puenta" : "Strzał"} · {draft.distance} m
      </p>
      <div className="duel-scoreboard">
        {draft.names.map((name, i) => (
          <div className={player === i ? "current" : ""} key={i}>
            <small>
              {player === i && <span aria-hidden="true">▶ </span>}
              {name}
            </small>
            <strong>{scores[i]} pkt</strong>
          </div>
        ))}
      </div>
      {draft.kind === "team" && (
        <p>
          Wspólnie: {scores.reduce((a, b) => a + b, 0)} / {draft.target} pkt
        </p>
      )}
      <progress
        value={draft.scores.length}
        max={draft.rounds * 2}
        aria-label="Postęp treningu w parze"
      />
      <div className="result-grid">
        {scoringChoices(draft.mode, draft.shootScoring).map((c) => (
          <button
            className="result-button"
            key={c.label}
            disabled={busy || input.cooling}
            onClick={(event) => {
              if (event.detail > 1) return;
              void input.record(() => record(c.points));
            }}
          >
            <span>{c.label}</span>
            <b>+{c.points} pkt</b>
          </button>
        ))}
      </div>
      <button
        className="secondary"
        disabled={busy || input.cooling || draft.scores.length === 0}
        onClick={(event) => {
          if (event.detail > 1) return;
          void input.record(() =>
            save({
              ...state,
              adventure: {
                ...state.adventure,
                duelDraft: { ...draft, scores: draft.scores.slice(0, -1) },
              },
            }),
          );
        }}
      >
        <RotateCcw size={18} /> Cofnij ostatni wynik
      </button>
      <ProgressionInfo fixedPlan="duel" />
    </div>
  );
}
