import { useState } from "react";
import { repository } from "./storage";
import { downloadBackup } from "./features/coaching/backup";

export function DataRecovery() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="card config">
      <h2>Odzyskiwanie danych</h2>
      <p>
        Nie usuwaj danych witryny. Możesz zachować surową kopię do odzyskania
        treningów. Plik może zawierać profil i wyniki — przechowuj go prywatnie
        i nie dołączaj do publicznych zgłoszeń.
      </p>
      <button
        className="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const data = await repository.loadRaw();
            if (data === undefined)
              setMessage("Brak zapisanych danych w tej przeglądarce.");
            else {
              downloadBackup(
                JSON.stringify(
                  {
                    format: "jedna-kula-recovery",
                    createdAt: new Date().toISOString(),
                    data,
                  },
                  null,
                  2,
                ),
                "jedna-kula-odzyskiwanie.json",
              );
              setMessage(
                "Pobrano surową kopię. Zachowaj oryginalny plik; nie jest przeznaczony do zwykłego importu.",
              );
            }
          } catch {
            setMessage(
              "Nie udało się odczytać pamięci. Zachowaj dane witryny i skontaktuj się z pomocą.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        Pobierz surową kopię danych
      </button>
      {message && <p role="status">{message}</p>}
      <a href="mailto:p.logasz@gmail.com">
        Napisz do pomocy: p.logasz@gmail.com
      </a>
      <button className="secondary" onClick={() => location.reload()}>
        Odśwież aplikację
      </button>
    </section>
  );
}
