import { InstallProvider, InstallShortcut } from "./InstallHelp";
import { ScreenBoundary } from "./ScreenBoundary";
import {
  Start,
  Library,
  Detail,
  Active,
  Summary,
  HistoryPage,
  HistoryDetail,
  LessonDetail,
  ProgressPage,
  Profile,
  More,
  SettingsPage,
  Missing,
  Generator,
  Weaknesses,
  SelfChallenge,
  LessonList,
  Feedback,
  MatchMode,
  Match,
  BossTests,
  ExtraChallenges,
  Development,
  Week,
  Goals,
  Mastery,
  PracticeLibrary,
  PracticeActive,
  Competition,
  RulesHome,
  RulesCategory,
  RuleDetail,
  QuickHelp,
  AdventureHome,
  MissionPath,
  MissionDetail,
  NextTraining,
  ErrorMap,
  Tactics,
  PrecisionTraining,
  DuelTraining,
} from "./route-components";
import { BeginnerGuide } from "./BeginnerGuide";
import { Today } from "./features/coaching/Today";
import { attachPendingMentalCue } from "./features/mental/cue";
import { ProfilePrompt } from "./features/profile/ProfilePrompt";
import {
  flushAnalytics,
  trackEvent,
  transitionEvents,
  syncAnalyticsConsent,
} from "./features/product/analytics";
import { AnalyticsConsent } from "./features/product/Product";
import { awardSituations } from "./features/situations/model";
import { Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Link,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  Home,
  Target,
  ChartNoAxesCombined,
  Ellipsis,
  CircleDot,
  WifiOff,
  User,
  Trophy,
} from "lucide-react";
import { registerSW } from "virtual:pwa-register";
import { awardAchievements, type State } from "./domain";
import { repository, StaleStateError } from "./storage";
import { DataRecovery } from "./DataRecovery";
import { awardDevelopment } from "./features/development/model";
import "./styles.css";
import { restoreTextSize } from "./textSize";
import { Context } from "./app-context";
function App() {
  const route = useLocation();
  useEffect(() => {
    if (!route.hash) window.scrollTo(0, 0);
    const event =
      route.pathname === "/"
        ? "today_view"
        : route.pathname === "/training"
          ? "training_picker_view"
          : route.pathname === "/summary"
            ? "summary_view"
            : route.pathname === "/coach/weaknesses"
              ? "weakness_view"
              : route.pathname === "/coach/week"
                ? "weekly_challenge_view"
                : route.pathname === "/adventure"
                  ? "adventure_view"
                  : route.pathname.startsWith("/adventure/tactics")
                    ? "tactics_view"
                    : route.pathname.startsWith("/lessons") ||
                        route.pathname.startsWith("/coach/practice/mental")
                      ? "mental_view"
                      : route.pathname.startsWith("/coach/practice/physical")
                        ? "physical_view"
                        : route.pathname.startsWith("/rules")
                          ? "rules_view"
                          : route.pathname.startsWith("/history")
                            ? "history_view"
                            : route.pathname === "/feedback"
                              ? "feedback_open"
                              : null;
    if (event) trackEvent(event);
  }, [route.pathname]);
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [update, setUpdate] = useState<
    ((reload?: boolean) => Promise<void>) | null
  >(null);
  useEffect(() => {
    trackEvent("app_open");
    void flushAnalytics();
    repository
      .load()
      .then(setState)
      .catch((error: unknown) =>
        setError(
          error instanceof Error
            ? error.message
            : "Nie udało się otworzyć danych. Sprawdź uprawnienia pamięci i odśwież aplikację.",
        ),
      );
    const on = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) void flushAnalytics();
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    const consentChanged = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith("jedna-kula-analytics-"))
        syncAnalyticsConsent();
    };
    window.addEventListener("storage", consentChanged);
    const updater: (reload?: boolean) => Promise<void> = registerSW({
      onNeedRefresh: () => {
        if (updater) setUpdate(() => updater!);
      },
    });
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
      window.removeEventListener("storage", consentChanged);
    };
  }, []);
  async function save(next: State, restoring = false) {
    if (lock.current || conflict) return false;
    lock.current = true;
    setBusy(true);
    try {
      if (!restoring && state) next = attachPendingMentalCue(state, next);
      const awarded = awardAchievements(
        restoring
          ? next
          : awardDevelopment(state!, awardSituations(state!, next)),
      );
      if (restoring) await repository.restore(awarded, state!);
      else await repository.save(awarded, state!);
      if (!restoring && state) transitionEvents(state, awarded);
      setState(awarded);
      setError("");
      return true;
    } catch (failure) {
      if (failure instanceof StaleStateError) {
        setConflict(true);
        setError(failure.message);
        return false;
      }
      setError(
        "Nie udało się zapisać danych. Zwolnij miejsce i spróbuj ponownie. Twoja praca pozostaje otwarta; spróbuj zapisać ponownie.",
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!state)
    return (
      <div className="loading" role={error ? "alert" : "status"}>
        <CircleDot size={40} />
        <h1>Jedna kula</h1>
        <p>{error || "Przygotowujemy Twój trening…"}</p>
        {error && <DataRecovery />}
      </div>
    );
  const nav = [
    ["/", Home, "Dzisiaj"],
    ["/training", Target, "Trening"],
    ["/match", Trophy, "Licznik meczu"],
    ["/progress", ChartNoAxesCombined, "Postęp"],
    ["/more", Ellipsis, "Więcej"],
  ] as const;
  const activeSession = route.pathname === "/session";
  const afterTrainingScreen =
    ["/", "/more", "/settings"].includes(route.pathname) ||
    route.pathname.startsWith("/history");
  return (
    <Context.Provider
      value={{
        state,
        save,
        restore: (next) => save(next, true),
        busy: busy || conflict,
      }}
    >
      <div className="app-shell">
        <a className="skip-link" href="#main-content">
          Przejdź do treści
        </a>
        <aside className="sidebar">
          <Link className="brand" to="/">
            <div className="brand-mark">
              <CircleDot size={26} />
            </div>
            <span>
              jedna kula<small>TRENING PÉTANQUE</small>
            </span>
          </Link>
          <nav>
            {nav.map(([path, Icon, label]) => (
              <NavLink key={path} end={path === "/"} to={path}>
                <Icon size={21} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="local-indicator">
              <span /> Twoje dane są na urządzeniu
            </div>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <Link className="brand mobile-brand" to="/">
              <CircleDot size={23} />
              <b>jedna kula</b>
            </Link>
            <div className="header-actions">
              {offline && (
                <span className="offline">
                  <WifiOff size={16} /> Offline
                </span>
              )}
              {!activeSession && <InstallShortcut />}
              <Link className="avatar" aria-label="Twój profil" to="/profile">
                {state.player?.name.charAt(0).toUpperCase() || (
                  <User size={19} />
                )}
              </Link>
            </div>
          </header>
          {error && (
            <div className="error" role="alert">
              {error}
              {conflict && (
                <button className="secondary" onClick={() => location.reload()}>
                  Wczytaj aktualne dane
                </button>
              )}
            </div>
          )}
          {update &&
            !busy &&
            !state.draft &&
            !state.coaching?.practiceDraft &&
            !state.adventure?.precisionDraft &&
            !state.adventure?.duelDraft &&
            !state.situations?.matchDraft && (
              <div className="notice">
                Nowa wersja jest gotowa.{" "}
                <button className="secondary" onClick={() => void update(true)}>
                  Odśwież aplikację
                </button>
              </div>
            )}
          <main id="main-content" tabIndex={-1}>
            <ScreenBoundary key={route.pathname}>
              <Suspense fallback={<p role="status">Wczytywanie ekranu…</p>}>
                <Routes>
                  <Route
                    path="/"
                    element={<Today guide={<BeginnerGuide />} />}
                  />
                  <Route path="/start" element={<Start />} />
                  <Route path="/match" element={<Match />} />
                  <Route path="/coach/match" element={<MatchMode />} />
                  <Route path="/coach/boss" element={<BossTests />} />
                  <Route path="/coach/extras" element={<ExtraChallenges />} />
                  <Route path="/coach/development" element={<Development />} />
                  <Route path="/coach/week" element={<Week />} />
                  <Route path="/coach/goals" element={<Goals />} />
                  <Route path="/coach/mastery" element={<Mastery />} />
                  <Route
                    path="/coach/practice/mental"
                    element={<PracticeLibrary kind="mental" />}
                  />
                  <Route
                    path="/coach/practice/physical"
                    element={<PracticeLibrary kind="physical" />}
                  />
                  <Route
                    path="/coach/practice/session"
                    element={<PracticeActive />}
                  />
                  <Route path="/coach/competition" element={<Competition />} />
                  <Route path="/coach/generator" element={<Generator />} />
                  <Route path="/coach/weaknesses" element={<Weaknesses />} />
                  <Route path="/coach/challenge" element={<SelfChallenge />} />
                  <Route path="/training" element={<Library />} />
                  <Route path="/training/:id" element={<Detail />} />
                  <Route path="/session" element={<Active />} />
                  <Route path="/summary" element={<Summary />} />
                  <Route path="/lessons" element={<LessonList />} />
                  <Route path="/lessons/:id" element={<LessonDetail />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/history/:id" element={<HistoryDetail />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/more" element={<More />} />
                  <Route path="/feedback" element={<Feedback />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/adventure" element={<AdventureHome />} />
                  <Route path="/adventure/missions" element={<MissionPath />} />
                  <Route
                    path="/adventure/mission/:number"
                    element={<MissionDetail />}
                  />
                  <Route path="/adventure/next" element={<NextTraining />} />
                  <Route path="/adventure/map" element={<ErrorMap />} />
                  <Route path="/adventure/tactics" element={<Tactics />} />
                  <Route
                    path="/adventure/precision"
                    element={<PrecisionTraining />}
                  />
                  <Route path="/adventure/duel" element={<DuelTraining />} />
                  <Route path="/rules" element={<RulesHome />} />
                  <Route path="/rules/quick" element={<QuickHelp />} />
                  <Route
                    path="/rules/quiz"
                    element={<Navigate to="/rules" replace />}
                  />
                  <Route
                    path="/rules/category/:category"
                    element={<RulesCategory />}
                  />
                  <Route path="/rules/rule/:id" element={<RuleDetail />} />
                  <Route path="*" element={<Missing />} />
                </Routes>
              </Suspense>
            </ScreenBoundary>
            {afterTrainingScreen &&
              !state.draft &&
              state.sessions.some((s) => s.completedAt) && <AnalyticsConsent />}
            <ProfilePrompt key={`profile-${route.pathname}`} />
          </main>
          <footer className="desktop-footer">
            <span>Jedna kula · lokalnie, bez konta</span>
          </footer>
        </div>
        {!activeSession && (
          <nav className="bottom-nav" aria-label="Nawigacja główna">
            {nav.map(([path, Icon, label]) => (
              <NavLink key={path} end={path === "/"} to={path}>
                <span className="bottom-nav-icon" aria-hidden="true">
                  <Icon size={21} strokeWidth={2} />
                </span>
                <span className="bottom-nav-label">{label}</span>
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </Context.Provider>
  );
}
restoreTextSize();
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <InstallProvider>
      <App />
    </InstallProvider>
  </BrowserRouter>,
);
