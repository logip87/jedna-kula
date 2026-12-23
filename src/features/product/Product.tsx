import { SessionScoringMeaning } from "../coaching/ScoringMeaning";
import { attemptMaxPoints, summarize } from "../../domain";
import { usesSimpleTrainingPresentation } from "./presentation";
import { TestSummary } from "../coaching/TestSummary";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../app-context";
import type { Session } from "../../domain";
import { summaryEvidence } from "./model";
import {
  enableMeasurement,
  measurementChoiceMade,
  measurementEnabled,
  recordEvent,
  trackEvent,
} from "./analytics";
export function AnalyticsConsent() {
  const [visible, setVisible] = useState(() => !measurementChoiceMade());
  if (!visible) return null;
  return (
    <section className="notice" aria-label="Opcjonalny pomiar użycia">
      <p>
        Czy chcesz pomóc w testach, udostępniając zdarzenia o użyciu aplikacji?
        Losowy identyfikator pozwala połączyć aktywność tej samej instalacji.
        Nie wysyłamy profilu, wyników ani identyfikatorów treningów. Zdarzenia
        przechowujemy do 30 dni. Wybór zmienisz w ustawieniach.
      </p>
      <button
        className="secondary"
        onClick={() => {
          enableMeasurement(true);
          trackEvent("app_open");
          setVisible(false);
        }}
      >
        Włącz pomiar użycia
      </button>
      <button
        className="text-link"
        onClick={() => {
          enableMeasurement(false);
          setVisible(false);
        }}
      >
        Nie teraz
      </button>
    </section>
  );
}
export function TrainingSummary({
  session,
  actions,
}: {
  session: Session;
  actions?: ReactNode;
}) {
  return session.kind === "test" ? (
    <TestSummary session={session} />
  ) : (
    <PracticeSummary session={session} actions={actions} />
  );
}
function PracticeSummary({
  session,
  actions,
}: {
  session: Session;
  actions?: ReactNode;
}) {
  const { state } = useApp(),
    e = summaryEvidence(session, state);
  const simplePresentation = usesSimpleTrainingPresentation(session);
  const points = summarize(session);
  const maximum = session.results.reduce(
    (total, a) => total + attemptMaxPoints(a),
    0,
  );
  const firstResult = !state.sessions.some(
    (s) => s.id !== session.id && s.completedAt && s.kind !== "test",
  );
  useEffect(() => {
    if (e.record) recordEvent("personal_best_view");
  }, [session.id, !!e.record]);
  const singleMode = [...new Set(session.results.map((a) => a.mode))];
  const pointOnly =
    singleMode.length === 1 &&
    (singleMode[0] === "point" || singleMode[0] === "boundary");
  const closeCount = session.results.filter(
    (a) =>
      (a.mode === "point" || a.mode === "boundary") &&
      a.points === 3 &&
      !a.outside,
  ).length;
  return (
    <section className="product-summary" aria-label="Podsumowanie treningu">
      {simplePresentation ? (
        <div
          className="summary-hero compact-result"
          role="region"
          aria-label="Wynik serii"
        >
          <p className="eyebrow">WYNIK SERII</p>
          <p className="result-main">
            <b>
              {e.hits}/{session.results.length}
            </b>{" "}
            {pointOnly
              ? "do 60 cm"
              : singleMode.length === 1 && singleMode[0] === "lob"
                ? "lądowań w kole 50 cm"
                : "trafień"}{" "}
            <span>({e.rate}%)</span>
          </p>
          {pointOnly && (
            <p>
              Cel 30 cm:{" "}
              <b>
                {closeCount}/{session.results.length}
              </b>{" "}
              kul
            </p>
          )}
          <p>
            Punkty:{" "}
            <b>
              {points.points}/{maximum}
            </b>{" "}
            · {points.percentage}% możliwych punktów
          </p>
          {singleMode.length === 1 && singleMode[0] === "shoot" && (
            <p className="small">
              Samo dotknięcie: 1 pkt, bez zaliczenia trafienia.
            </p>
          )}
          {singleMode.includes("boundary") && (
            <p className="small">
              Kula za linią: 0 pkt, bez zaliczenia trafienia.
            </p>
          )}
        </div>
      ) : (
        <div className="summary-hero">
          <p className="eyebrow">
            WYNIK ·{" "}
            {session.results.some((a) => a.mode === "lob")
              ? "LOB: PIERWSZE LĄDOWANIE"
              : "TRAFIENIA"}
          </p>
          <strong>
            {e.hits} / {session.results.length}
          </strong>
          <p>
            {e.rate}% skuteczności · {e.hits} z {session.results.length} trafień
          </p>
          <SessionScoringMeaning session={session} />
          {session.results.some(
            (a) => a.mode === "point" || a.mode === "boundary",
          ) && (
            <p className="small">
              Do celu 30 cm:{" "}
              {
                session.results.filter(
                  (a) =>
                    (a.mode === "point" || a.mode === "boundary") &&
                    a.points === 3 &&
                    !a.outside,
                ).length
              }{" "}
              z{" "}
              {
                session.results.filter(
                  (a) => a.mode === "point" || a.mode === "boundary",
                ).length
              }{" "}
              kul.
            </p>
          )}
          <p>
            Punkty: {points.points}/{maximum} · {points.percentage}% możliwych
            punktów
          </p>
        </div>
      )}
      {actions}
      {simplePresentation && (
        <details className="rules-notes result-explanation">
          <summary>Jak rozumieć wynik?</summary>
          <SessionScoringMeaning session={session} />
          <p className="muted small">
            Skuteczność to udział trafień we wszystkich próbach. Procent punktów
            porównuje zdobyte punkty z ich maksymalną liczbą.
          </p>
        </details>
      )}
      <div className="product-summary-grid">
        <section className="card">
          <h2>{firstResult ? "Twój punkt startowy" : "Porównanie wyniku"}</h2>
          {session.results.length === session.plan.length &&
          e.baseline !== null ? (
            <p>
              Poprzednie porównywalne treningi: {e.baseline}% → teraz {e.rate}%
              ·{" "}
              <b>
                {e.rate - e.baseline > 0 ? "+" : ""}
                {e.rate - e.baseline} pp
              </b>
            </p>
          ) : (
            <p>
              {session.drillId === "complete"
                ? "Trening na czas ma zmienną liczbę rzutów. Nie porównujemy go z seriami o stałej liczbie prób."
                : session.results.length !== session.plan.length
                  ? "Niepełna seria — nie porównujemy jej z pełnymi wynikami."
                  : firstResult
                    ? "Masz punkt startowy. Powtórz ten trening na tym samym dystansie i z takim samym celem, aby zbierać porównywalne wyniki."
                    : "Każda zapisana seria buduje punkt odniesienia. Powtórz trening w tych samych warunkach; porównanie pokażemy, gdy zbierzesz wystarczająco dużo prób."}
            </p>
          )}
          {e.baseline === null &&
            session.drillId !== "complete" &&
            session.results.length === session.plan.length && (
              <details className="rules-notes">
                <summary>Kiedy zobaczę porównanie i trend?</summary>
                <p>
                  Porównanie tej serii wymaga 20 prób z co najmniej 2
                  wcześniejszych pełnych sesji w tych samych warunkach. Trend
                  długoterminowy porównuje dwie grupy po 5 sesji, z co najmniej
                  20 próbami w każdej grupie. Krótsze serie także się liczą;
                  zbierzesz potrzebne próby w kolejnych treningach.
                </p>
              </details>
            )}
        </section>
        {e.best &&
          (!simplePresentation ||
            e.best.samples !== session.results.length) && (
            <section className="card">
              <h2>Najlepiej</h2>
              <p>
                {e.best.label} · {e.best.rate}% · {e.best.samples} prób
              </p>
              {e.weakest && (
                <>
                  <h3>Do poprawy</h3>
                  <p>
                    {e.weakest.label} · {e.weakest.rate}% · {e.weakest.samples}{" "}
                    prób
                  </p>
                </>
              )}
            </section>
          )}
      </div>
      {e.self && session.results.length === session.plan.length && (
        <section className="notice">
          <h2>Pokonaj siebie</h2>
          <p>
            Poprzednio: {e.self.before}/{session.results.length} · teraz{" "}
            {e.hits}/{session.results.length} ·{" "}
            <b>
              {e.self.delta > 0 ? "+" : ""}
              {e.self.delta} względem poprzedniego wyniku.
            </b>
          </p>
        </section>
      )}
      {e.record && (
        <section className="success">
          <b>Personal Best</b>
          <span>
            {e.record.records[0].label}: {e.record.records[0].previous} →{" "}
            {e.record.records[0].value}.
            {!simplePresentation
              ? " Szczegóły poniżej."
              : e.record.records.length > 1
                ? " Pozostałe rekordy w szczegółach."
                : ""}
          </span>
        </section>
      )}
    </section>
  );
}
export function MeasurementSettings() {
  const [enabled, setEnabled] = useState(measurementEnabled);
  return (
    <section className="card config">
      <h2>Opcjonalny pomiar użycia w becie</h2>
      <p>
        Opcjonalne zdarzenia o otwarciach i użyciu modułów. Bez imienia, wieku,
        profilu, wyników, historii, e-maila, lokalizacji i fingerprintingu.
        Losowy identyfikator pozwala połączyć aktywność tej samej instalacji.
        Wysyłamy nazwę ekranu, czas, wersję aplikacji, typ urządzenia i rodzaj
        użytej funkcji. Zdarzenia wysyłamy do Jednej Kuli po odzyskaniu sieci i
        przechowujemy do 30 dni. Lokalne liczniki obejmują do 90 dni. Logi
        hostingu są odrębne od tego pomiaru.
      </p>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setEnabled(enableMeasurement(e.target.checked));
          }}
        />
        Zbieraj dane o użyciu
      </label>
      <p className="muted small">
        Wyłączenie usuwa lokalną kolejkę, identyfikator i liczniki. Wcześniej
        wysłane zdarzenia wygasają po okresie przechowywania. Nie są częścią
        kopii treningów.
      </p>
      <Link className="secondary" to="/">
        Wróć do treningu
      </Link>
    </section>
  );
}
