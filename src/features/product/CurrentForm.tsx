import { Info } from "lucide-react";
import type { State } from "../../domain";
import { drills } from "../../data";
import { currentForm } from "./model";

export function CurrentForm({ state }: { state: State }) {
  const areas = currentForm(state);
  const renderArea = (area: (typeof areas)[number]) => (
    <div className="current-form-area" key={area.key}>
      <h3>
        {drills.find((drill) => drill.id === area.drillId)?.name} ·{" "}
        {area.distance} m
      </h3>
      <p className="muted small">
        Poziom {area.difficulty}
        {area.mode === "target" || area.mode === "lob"
          ? ` · cel ${area.targetSize} cm`
          : ""}
        {area.mode === "boundary"
          ? ` · świnka ${area.boundary} cm od linii`
          : ""}
      </p>
      <p>
        <strong className="current-form-rate">{area.rate}%</strong> skuteczności
      </p>
      <ol className="form-chart" aria-label="Skuteczność od najstarszej sesji">
        {area.rates.map((rate, i) => (
          <li key={i}>
            <span>{rate}%</span>
            <div aria-hidden="true">
              <div style={{ height: rate + "%" }} />
            </div>
          </li>
        ))}
      </ol>
      <p className="small">
        {area.sessions} ostatnich porównywalnych sesji · {area.count} prób
      </p>
      <p className="muted small">
        {new Date(area.firstAt).toLocaleDateString("pl-PL")} –{" "}
        {new Date(area.lastAt).toLocaleDateString("pl-PL")}
        {area.stale
          ? " · Wynik sprzed przerwy — zapisz nową serię, aby sprawdzić obecną formę."
          : ""}
      </p>
    </div>
  );
  return (
    <section className="card current-form" aria-label="Aktualna forma">
      <h2>Aktualna forma</h2>
      {(state.player?.audience ?? state.adventure?.config?.audience) ===
        "junior" && (
        <p className="notice small">
          Rekomendacje w tym profilu obejmują 6–7 m. Ręczne serie na 8–10 m
          zostają w historii i średnich całej historii, ale nie wpływają na
          rekomendacje. Dystans nadal wybierasz sam.
        </p>
      )}
      <details className="form-info">
        <summary aria-label="Jak liczymy skuteczność?">
          <Info size={20} />
        </summary>
        <p className="muted small">
          Liczymy trafienia ze wszystkich prób w maksymalnie 5 ostatnich pełnych
          sesjach w tych samych warunkach. Przy lobie liczy się pierwsze
          lądowanie. Słupki pokazują kolejne sesje od najstarszej.
        </p>
      </details>
      {areas.length ? (
        <>
          {areas.slice(0, 3).map(renderArea)}
          {areas.length > 3 && (
            <details className="rules-notes">
              <summary>Pozostałe warianty ({areas.length - 3})</summary>
              {areas.slice(3).map(renderArea)}
            </details>
          )}
        </>
      ) : (
        <p>
          Potrzeba 20 prób z co najmniej 2 pełnych sesji w tych samych
          warunkach.
        </p>
      )}
    </section>
  );
}
