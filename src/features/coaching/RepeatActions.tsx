import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../../app-context";
import type { Session } from "../../domain";
import { selfChallenge } from "./model";
import { lastRepeatableTraining, repeatTraining } from "./repeat";

export function RepeatActions({ session }: { session: Session }) {
  const { state, save, busy } = useApp();
  const navigate = useNavigate();
  if (!lastRepeatableTraining({ ...state, sessions: [session] })) return null;
  const comparison = selfChallenge(state, session.id);
  async function start(compare: boolean) {
    if (state.draft) {
      navigate("/session");
      return;
    }
    const draft = compare
      ? selfChallenge(state, session.id)
      : repeatTraining(state, session);
    if (draft && (await save({ ...state, draft }))) navigate("/session");
  }
  return (
    <section className="card">
      <h2>Wróć do tych warunków</h2>
      <p>Ten sam plan, dystanse, cel i poziom.</p>
      {state.draft ? (
        <Link className="button" to="/session">
          Wznów otwartą sesję
        </Link>
      ) : (
        <>
          <button
            className="button"
            disabled={busy}
            onClick={() => void start(false)}
          >
            Powtórz ten trening
          </button>
          {comparison && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void start(true)}
            >
              Pokonaj siebie w tych warunkach
            </button>
          )}
        </>
      )}
    </section>
  );
}
