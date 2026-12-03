# Uproszczenia przed betą — etapy 6–15

Zakres wynika z `audit-uproszczenie/plan-wdrozenia.json`. Etapy wykonano kolejno,
z lokalną kontrolą po każdym etapie. Zmiany uzupełniają istniejące lokalne wdrożenia etapów 4–5.

## Zrealizowane zmiany

- **6:** usunięto surową diagnostykę z ustawień, zapowiedzi konsultacji,
  powtarzane slogany i niemontowany `TrainingIntent`. Zgoda na pomiar i
  współdzielone `IntentFields` pozostały.
- **7:** ocena stresu przed i po module mentalnym nie ma domyślnej odpowiedzi.
  Można zapisać moduł bez ocen, tylko z jedną albo z obiema. Stare oceny są
  zachowane, a kopia danych obsługuje brak odpowiedzi. Samoocena treningu bez zmian.
- **8:** `/start` pokazuje istniejące podstawy i wejście do pierwszej serii,
  zamiast drugiego pulpitu. Adres i link z Więcej działają.
- **9:** eksport, import i informacja o pamięci są zebrane w „Twoje dane”.
  Odzysk i wersje kopii oraz kasowanie historii są w szczegółach. Podgląd,
  anulowanie, potwierdzenie i logika zastępowania danych pozostają.
- **10:** Postęp prowadzi bezpośrednio do historii i mapy. Wykres ostatnich
  wyników jest w szczegółach. Stare wejścia i obliczenia są zachowane.
- **11:** opis przypomnienia odpowiada jego stanowi; ponowne włączenie jest
  dostępne po pominięciu. Nadal obowiązuje 30 dni od pełnego testu.
- **12:** ustawienie zwykłego lobu jest rozwinięte na początku i po zmianie
  dystansu. Między próbami można je rozwinąć. Oba pomiary nadal są wymagane.
- **13a–c:** zapisano kontrakt ustawień, następnie współdzielono pola i start
  pojedynczego dystansu kolejno dla puenty podstawowej, strzału i lobu.
  Różnice domyślnych ustawień wejść są zachowane i opisane w
  [kontrakcie konfiguracji](TRAINING_CONFIGURATION.md).
- **14:** szczegóły zapisanej, zwykłej pełnej serii pozwalają odtworzyć jej
  warunki dla powtórzenia i „Pokonaj siebie”. Mechanizmy współdzielą odtwarzanie
  parametrów; kryteria kwalifikacji pozostają odrębne. Otwarty szkic jest
  wznawiany. `/coach/challenge` zachowuje dotychczasowe działanie.
- **15a–b:** Postęp prowadzi do „Do poprawy”. Istniejący mikrocel trafień jest
  pokazany przy dokładnie odpowiadających mu warunkach, ze wspólnym odczytem
  postępu i startem sesji celu. Nie powstaje obowiązkowy cel. Cele rutyny i
  wyzwania tygodniowe pozostają w obecnym przepływie.

## Granice zmian

Nie migrowano historii ani nie przeliczano punktów, rekordów, XP, odznak czy
zaliczeń. Dotychczasowe adresy i pięć zakładek pozostają. Zmiany prezentacji
zwykłych sesji omijają testy, misje, presję i warianty VALIDATE.

Pozycje VALIDATE oraz kolejka „później” z planu nadal czekają na betę.
Nie wdrożono czterech zakładek, likwidacji centrów rozwoju i przygody,
przebudowy generatora ani porządkowania specjalistycznych protokołów.

## Kontrola

Znaczące scenariusze są w `tests/e2e/critical/simplification.spec.ts`:
cztery kombinacje ocen stresu, zachowany adres wprowadzenia, operacje kopii,
wejścia do analizy, przypomnienie testowe, ustawienie lobu, zgodność sesji z
obu wejść dla trzech technik, powtórzenie i porównanie wybranego zapisu,
ochrona szkicu oraz mikrocele bez danych, bez celu, aktywne i osiągnięte.

Zmiany kontraktu sprawdzają też testy jednostkowe modułów mentalnych,
kopii danych i odtwarzania treningu. Końcowa kontrola obejmuje lint,
TypeScript, build, testy jednostkowe, kontraktowe i zestaw przeglądarkowy
`playwright.showcase.config.ts`.

Wynik końcowy: lint, TypeScript, build z kontrolą rozmiaru paczek oraz
`qa:generate:check` przeszły. Vitest: 528 zaliczonych, 52 wcześniej wyłączone;
kontrakty showcase: 16 zaliczonych, 1 wcześniej wyłączony. Pełny zestaw
przeglądarkowy showcase: **64/64 zaliczone**. W pierwszym przebiegu znaleziono
wyścig w istniejącym teście taktyki; dodano oczekiwanie na potwierdzony zapis
przed odświeżeniem i ponowiono cały zestaw. Mechanika taktyki nie zmieniła się.
