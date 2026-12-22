# Archiwum badań i audytów — przekazanie projektu

Materiały historyczne przygotowane do przeniesienia pracy na inny komputer
i konto ChatGPT. Nie opisują automatycznie aktualnego stanu aplikacji.
Wyniki testów dotyczą przebiegów opisanych w poszczególnych raportach.
Zgłoszone problemy mogły zostać później naprawione; przed zmianą kodu trzeba
odtworzyć problem i sprawdzić obecną implementację.

## Mapa materiałów

| Folder | Zawartość | Od czego zacząć |
| --- | --- | --- |
| `audit-jedna-kula/` | Symulowane profile graczy, rekomendacje i progres, wyniki, skrypty generowania oraz weryfikacji raportu | [Raport](../audit-jedna-kula/report.html), [ustalenia](../audit-jedna-kula/findings.json) |
| `audit-uproszczenie/` | Audyt struktury produktu, przegląd ekranów, plan zmian i zrzuty | [Raport](../audit-uproszczenie/raport.html), [plan](../audit-uproszczenie/plan-wdrozenia.html) |
| `audit-boisko-2026-12-03/` | Ergonomia korzystania z telefonu na boisku, liczba operacji i pomiary interfejsu | [Dane audytu](../audit-boisko-2026-12-03/audit-data.json), [kontrole](../audit-boisko-2026-12-03/browser-checks.json) |
| `audit-beta-release-2026-12-07/` | Gotowość bety, trwałość danych, analityka, prywatność, aktualizacja PWA i celowane próby | [Raport](../audit-beta-release-2026-12-07/report.html), [metoda i ograniczenia](../audit-beta-release-2026-12-07/README.txt) |

Przebieg późniejszych uproszczeń opisuje
[SIMPLIFICATION_PROGRESS.md](SIMPLIFICATION_PROGRESS.md).
Dane profili i sesji w audytach są syntetyczne. Nie są badaniem zachowania
rzeczywistych użytkowników ani prywatną historią właściciela aplikacji.

## Zakres gałęzi archiwalnej

Gałąź `archive/research-migration-2026-12-21` dodaje materiały badawcze,
ten indeks i lokalne reguły ignorowania ciężkich dowodów. Nie zawiera
niezatwierdzonych poprawek aplikacji obecnych w katalogu roboczym podczas
pakowania. Pełny katalog roboczy jest zachowany w prywatnym archiwum migracji.

W Git zachowano raporty HTML, JSON, syntetyczne fixtures, skrypty, logi
tekstowe i małe zrzuty audytu uproszczenia. Przed przygotowaniem sprawdzono
poprawność 55 istniejących plików JSON oraz tekstowe materiały pod kątem
typowych formatów kluczy, tokenów i zapisanych haseł; nie znaleziono dopasowań.
Nie jest to gwarancja wykrycia każdego rodzaju danych wrażliwych.

Poza Git pozostają:

- `audit-jedna-kula/screenshots/` — około 101 MB pełnych zrzutów;
- binarne dowody audytu bety: PNG/JPG, ZIP z trace oraz WEBM/MP4;
- backupy `release/`, wygenerowane buildy i raporty testów.

Wszystkie powyższe pliki zachowano w prywatnym archiwum migracji.
Niektóre odnośniki i podglądy obrazów w historycznych raportach będą kompletne
dopiero po jego rozpakowaniu. Nie zmieniano oryginalnych ustaleń ani logów.
Ścieżki bezwzględne w dawnych skryptach lub logach mogą wymagać dostosowania.

Historyczne próby w `probes/` nie należą automatycznie do obecnego suite.
Nie kopiuj ich w ciemno do `tests/`: część z nich celowo dokumentowała błędy,
a ich nazwy mogą pokrywać się z istniejącymi testami.

## Publikacja gałęzi

Po sprawdzeniu commita można wysłać wyłącznie tę gałąź:

```sh
git push -u origin archive/research-migration-2026-12-21
```

Obecny workflow nie publikuje produkcji po pushu na tę gałąź.
Push lub merge do `main` uruchamia automatyczne wdrożenie po testach.
Do samego zachowania badań nie trzeba scalać tej gałęzi do `main`.

## Kontynuacja pracy

Najpierw przeczytaj `README.md`, `docs/ARCHITECTURE.md`,
`docs/TEST_STRATEGY.md` i `docs/CAL_DEPLOYMENT.md`.
Sprawdź `git status`, bieżący workflow i stan Actions.
Nie zakładaj, że lokalne poprawki aplikacji są już w repozytorium lub
na produkcji. Nie publikuj aplikacji tylko po to, aby sprawdzić połączenie.
