import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { Download } from "lucide-react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
const InstallContext = createContext<{
  available: boolean;
  installed: boolean;
  pending: boolean;
  message: string;
  install: () => Promise<void>;
}>({
  available: false,
  installed: false,
  pending: false,
  message: "",
  install: async () => {},
});

export function InstallProvider({ children }: { children: ReactNode }) {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const prompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setMessage("");
    };
    const completed = () => {
      setInstalled(true);
      setEvent(null);
      setMessage(
        "Aplikacja została dodana. Otwórz ją z ikony na ekranie telefonu.",
      );
    };
    const changed = () =>
      setInstalled(
        display.matches ||
          (navigator as Navigator & { standalone?: boolean }).standalone ===
            true,
      );
    window.addEventListener("beforeinstallprompt", prompt);
    window.addEventListener("appinstalled", completed);
    display.addEventListener("change", changed);
    return () => {
      window.removeEventListener("beforeinstallprompt", prompt);
      window.removeEventListener("appinstalled", completed);
      display.removeEventListener("change", changed);
    };
  }, []);
  async function install() {
    if (!event || lock.current) return;
    lock.current = true;
    setPending(true);
    // A browser prompt can only be used once, including after dismissal.
    setEvent(null);
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      setMessage(
        outcome === "accepted"
          ? "Instalacja została zaakceptowana. Gdy pojawi się ikona, otwórz z niej Jedną Kulę."
          : "Możesz dodać aplikację później. Instrukcje poniżej pozostają dostępne.",
      );
    } catch {
      setMessage(
        "Przeglądarka nie otworzyła instalacji. Skorzystaj z instrukcji poniżej.",
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <InstallContext.Provider
      value={{ available: !!event, installed, pending, message, install }}
    >
      {children}
    </InstallContext.Provider>
  );
}

export function InstallShortcut() {
  const { available, installed } = useContext(InstallContext);
  return available && !installed ? (
    <Link className="install" to="/settings#install">
      <Download size={16} /> Dodaj aplikację
    </Link>
  ) : null;
}

export function InstallHelp() {
  const { hash } = useLocation();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (hash === "#install") {
      title.current?.scrollIntoView({ block: "start" });
      title.current?.focus({ preventScroll: true });
    }
  }, [hash]);
  const { available, installed, pending, message, install } =
    useContext(InstallContext);
  return (
    <section
      className="card install-help"
      id="install"
      aria-labelledby="install-title"
    >
      <h2 id="install-title" ref={title} tabIndex={-1}>
        Dodaj do ekranu telefonu
      </h2>
      {installed ? (
        <p>
          Jedna Kula jest już uruchomiona jako aplikacja lub została dodana do
          urządzenia.
        </p>
      ) : (
        <>
          {available && (
            <button
              className="button"
              disabled={pending}
              onClick={() => void install()}
            >
              <Download size={18} />{" "}
              {pending ? "Otwieranie instalacji…" : "Zainstaluj aplikację"}
            </button>
          )}
          <details
            className="rules-notes"
            open={hash === "#install" || !!message || undefined}
          >
            <summary>Ikona na telefonie · instrukcja instalacji</summary>
            <p>
              Otwieraj trening z własnej ikony, bez szukania strony. Instalacja
              jest opcjonalna i nie wymaga konta.
            </p>
            <h3>iPhone · Safari</h3>
            <ol>
              <li>
                Otwórz tę stronę w Safari i wybierz Udostępnij (czasem w menu
                Więcej).
              </li>
              <li>
                Wybierz „Do ekranu początkowego”. Jeśli tej akcji nie ma,
                poszukaj jej w „Edytuj czynności”.
              </li>
              <li>
                Jeśli widzisz „Otwórz jako aplikację internetową”, włącz tę
                opcję. Wybierz „Dodaj”.
              </li>
            </ol>
            <h3>Android · Chrome</h3>
            <ol>
              <li>
                Otwórz tę stronę w Chrome i rozwiń menu z trzema kropkami.
              </li>
              <li>
                Wybierz „Dodaj do ekranu głównego”, a następnie „Zainstaluj”,
                jeśli ta opcja jest dostępna.
              </li>
              <li>Otwórz Jedną Kulę z nowej ikony.</li>
            </ol>
            <p className="muted small">
              Jeśli stronę otwarto wewnątrz innej aplikacji, użyj jej menu
              „Otwórz w przeglądarce” i wybierz Safari lub Chrome. Nazwy opcji
              zależą od wersji przeglądarki. Jeśli widzisz tylko utworzenie
              skrótu, sprawdź tę stronę w aktualnej przeglądarce.
            </p>
            <p className="muted small">
              Wyniki są lokalne. Po dodaniu sprawdź historię w aplikacji; przed
              zmianą przeglądarki lub urządzenia pobierz kopię w Ustawieniach.
              Tryb offline jest gotowy po pobraniu plików aplikacji.
            </p>
          </details>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
