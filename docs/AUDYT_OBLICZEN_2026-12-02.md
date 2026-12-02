# Audyt obliczeń Jednej Kuli — 2 grudnia 2026

## Wynik i metoda

Potwierdzono i naprawiono 9 błędów dotyczących kwalifikowania sesji, porównywalności danych, mikrocelów, rekomendacji, bonusu XP oraz interpretacji kierunków. Skale punktowe i poprawne algorytmy średnich, median, trendów i poziomów XP pozostały bez zmian.

Podstawą były przegląd kodu oraz testy jednostkowe i parametryzowane. Każdy z dziewięciu błędów odtworzono testem, który przed odpowiednią poprawką nie przechodził. Przypadki punktacji sprawdzono dla wszystkich pięciu trybów, wszystkich ich odpowiedzi i 1/6/10/20 prób. Plany sprawdzono dla całego katalogu ćwiczeń. Osobne testy integracyjne obejmują IndexedDB, cofanie, wznowienie, ponowny zapis, eksport/import i zmianę profilu.

Stan początkowy: 348 testów zaliczonych, 52 pominięte. Stan końcowy: **522 zaliczone, 52 pominięte**; dodano **174 testy jednostkowe i integracyjne** oraz **2 testy E2E**. Wykonano łącznie 10 wybranych krytycznych testów E2E w mobilnym Chromium, wszystkie przeszły. Lint, kontrola typów, build produkcyjny i kontrola rozmiaru paczek przeszły.

52 pominięte testy należą do wcześniej wyłączonych zestawów usuniętej automatycznej progresji dystansu (`describe.skip("removed distance progression")`). Nie są dowodem działania tej funkcji: aktualne `adaptation()` zwraca `null`, a przyjęcie adaptacji jest zablokowane. Aktywne Mastery/Legendary i poziomy z testów są odrębnymi mechanizmami, objętymi działającymi testami.

## B1. Przypadkowe zaliczenie treningu czasowego

- **Wejście:** zapisany `complete`, plan początkowy 12 rzutów, dokładnie 12 wyników, faza 1 lub 2, bez zakończenia części mentalnej. Test obejmuje również fazy 0 i 3 bez potwierdzenia mentalnego.
- **Oczekiwane:** sesja pozostaje w historii, ale nie jest ukończonym treningiem; licznik pełnych treningów i celu tygodniowego wynosi 0, brak XP za ukończenie. Zmienna liczba rzutów nie stanowi dowodu porównywalnej serii.
- **Rzeczywiste przed naprawą:** `isCompleteSession()` i `isCompletedTraining()` zwracały `true`; licznik wynosił 1 i możliwe było przyznanie 35 XP za sesję. Przypadkowe zrównanie liczby wyników z planem otwierało też drogę do porównań i rekordów.
- **Przyczyna:** alternatywa `isCompleteSession(s) || ukończoneEtapy` pozwalała ominąć warunek ukończenia etapów. Plan treningu czasowego jest szablonem, a nie wymaganą liczbą prób.
- **Naprawa:** trening czasowy kwalifikuje się według fazy 3, potwierdzonego ćwiczenia mentalnego i minimum 6 rzutów. Nie jest porównywany jako seria o stałej liczbie prób; nie przyznaje się mu takiego Personal Best.
- **Powiązany błąd prezentacji:** poprawnie ukończone 20 rzutów przy planie początkowym 12 było opisane jako „NIEPEŁNA SERIA 20/12”. Historia pokazuje teraz „UKOŃCZONE ETAPY”, a podsumowanie wyjaśnia zmienną liczbę prób.
- **Regresja:** macierz faz w `tests/unit/calculation-audit.test.ts` i krytyczny test zapisu treningu czasowego w `tests/e2e/critical/calculation-audit.spec.ts`.

## B2. Mikrocel korzystał z niewłaściwych „ostatnich pięciu” sesji

- **Wejście:** sześć kolejnych chronologicznie serii na 6 m, każda po 10 prób; trafienia `[0, 0, 0, 0, 0, 10]`. Cel utworzony przed sesjami, próg 20%. Historia zapisana w kolejności od najnowszej do najstarszej, co jest dozwolone przy imporcie.
- **Oczekiwane:** ostatnie pięć sesji ma 10/50 trafień, czyli 20%; cel zaliczony niezależnie od kolejności tablicy.
- **Rzeczywiste przed naprawą:** 0/50, czyli 0%, cel niezaliczony. Przy chronologicznej kolejności tych samych danych wynik był poprawny.
- **Przyczyna:** `goalProgress()` wykonywał `slice(-5)` bez uprzedniego sortowania po `completedAt`.
- **Naprawa:** sesje kwalifikujące się do oceny rozwoju są sortowane chronologicznie przed wyborem okna.
- **Regresja:** identyczne oczekiwania dla historii zwykłej i odwróconej.

## B3. Bonus XP za słabość obejmował inne warunki

- **Wejście:** dwie serie loba na 6 m, po 5/10 trafień w lądowanie, średnica celu 100 cm; nowa seria ma również 5/10 na 6 m, ale cel 50 cm. Brak rekordu i misji.
- **Oczekiwane:** 35 XP za samą sesję. Próba w innym celu nie jest powrotem do tego samego rozpoznanego wariantu.
- **Rzeczywiste przed naprawą:** 45 XP za sesję, w tym niesłuszne 10 XP bonusu. Mowa o zdarzeniu XP sesji, niezależnym od ewentualnej nagrody tygodniowej.
- **Przyczyna:** warunek bonusu porównywał wyłącznie technikę i dystans, pomijając identyfikator ćwiczenia, cel i pozostałe warunki.
- **Naprawa:** bonus wymaga zgodności współdzielonego klucza warunków `conditionKey`.
- **Regresja:** nowy cel 50 cm daje 35 XP; kontrolna nowa sesja z zachowanym celem 100 cm nadal daje 45 XP.

## B4. Rekomendacja zawyżała liczbę porównywalnych sesji

- **Wejście:** dwie pełne serie strzału na 6 m z ustawieniem celu 100 cm, po 5/10 trafień; dodatkowo pełna seria z ustawieniem 50 cm i częściowa seria z jednym rzutem.
- **Oczekiwane:** „50% z 20 prób w 2 porównywalnych sesjach”.
- **Rzeczywiste przed naprawą:** odsetek i 20 prób pochodziły z właściwej grupy, ale liczba sesji wynosiła 4. Opis próbki był wewnętrznie sprzeczny. W stanie zbierania danych sumowano również próby różnych wariantów.
- **Przyczyna:** `recommendedTraining()` wyliczał liczbę sesji niezależnie od silnika rekomendacji, filtrując tylko technikę i dystans.
- **Naprawa:** gotowa rekomendacja przenosi liczbę sesji swojej grupy dowodowej. W stanie zbierania punktu odniesienia prezentowana jest jedna grupa pełnych porównywalnych sesji, a nie suma różnych warunków i serii częściowych.
- **Regresja:** test wymaga jednocześnie `count: 20`, `sessions: 2`, `rate: 0.5` i `personalized: true`.

## B5. Szczegóły postępu scalały różne cele

- **Wejście:** puenta do koła na tym samym dystansie: 10/10 w celu o średnicy 100 cm oraz 0/10 w celu 50 cm.
- **Oczekiwane:** dwa osobno opisane warianty: 100% oraz 0%.
- **Rzeczywiste przed naprawą:** jeden wiersz 50% z 20 prób, bez informacji o zmianie celu. Ten wynik jest średnią arytmetycznie poprawną, lecz łączy różne zadania i nie pozwala ocenić zawodnikowi danego wariantu.
- **Przyczyna:** grupowanie `progressResults()` uwzględniało tylko ćwiczenie, technikę i dystans.
- **Naprawa:** grupowanie po pełnym `conditionKey`; opis zawiera poziom, średnicę celu dla koła/loba oraz odległość świnki od linii w odpowiednim trybie.
- **Regresja:** oczekiwane są dwa wiersze z odsetkami `[0, 100]`, a nie jeden wiersz 50%.

## B6. Rekomendacja mentalna zależała od kolejności importu

- **Wejście:** 16 serii w oknie 30 dni: dwie najstarsze pod presją mają po 0/10, kolejnych 14 zwykłych ma po 10/10. Brak odpowiedzi o stresie i rutynie. Porównujemy chronologiczną i odwróconą tablicę tych samych sesji.
- **Oczekiwane:** ostatnich 12 sesji nie zawiera prób pod presją, więc brak podstaw do bieżącej rekomendacji o spadku pod presją w obu kolejnościach danych.
- **Rzeczywiste przed naprawą:** odwrócona historia dawała rekomendację „100% w zwykłych seriach, 0% pod presją”; zwykła kolejność nie dawała jej wcale.
- **Przyczyna:** wybór `slice(-12)` przed sortowaniem po czasie zakończenia.
- **Naprawa:** sortowanie chronologiczne przed wyborem ostatnich 12 sesji. Zachowano okno 30 dni i dotychczasowe progi próby, celności oraz różnicy.
- **Regresja:** ten sam brak rekomendacji dla obu kolejności historii.

## B7. Remis liczników przedstawiano jako dominujący błąd

- **Wejście mapy:** 5 oznaczeń w lewo i 5 w prawo. **Wejście coachingu:** dwie serie, łącznie 10 nietrafionych prób w lewo i 10 w prawo; także odpowiednik dla pierwszego lądowania loba.
- **Oczekiwane:** zachowane wszystkie liczniki i odsetki, bez wskazywania jednego najczęstszego kierunku.
- **Rzeczywiste przed naprawą:** wybierano „w lewo”, ponieważ po sortowaniu remis rozstrzygała kolejność tablicy. Coaching ogłaszał ten kierunek jako dominujący w 50% oznaczonych błędów, pomijając równorzędny drugi kierunek.
- **Przyczyna:** wybór pierwszego elementu sortowania bez sprawdzenia, czy maksimum jest jednoznaczne.
- **Naprawa:** unikalne maksimum jest wymagane zarówno na mapie, jak i dla kierunków końcowych oraz lądowania w rekomendacjach. Mapa wyjaśnia remis. Zachowano dotychczasowe progi coachingu: minimum 10 oznaczonych błędów i udział co najmniej 40%.
- **Regresja:** mapa i obie techniki nie wskazują arbitralnego kierunku przy remisie.

## B8. Rekomendacja zachowania dystansu uruchamiała losową zmianę

- **Wejście:** dwie stabilne serie puenty albo loba na 6 m, każda 10/10. Rekomendacja przedstawia wariant na 6 m, a dodatkowy opis obiecuje brak zmiany dystansu.
- **Oczekiwane:** plan proponowanego wariantu zachowuje 6 m.
- **Rzeczywiste przed naprawą:** dobierano `point-random` albo `lob-changing`; ich poprawnie działający generator ignoruje pojedynczy wybrany dystans i losuje z całej puli. Przy źródle losowym `0.9` pierwszy dystans wynosi odpowiednio 10 m albo 9 m.
- **Przyczyna:** lista wariantów rekomendacji była sprzeczna z obietnicą prezentacji i semantyką planów losowych.
- **Naprawa:** propozycje utrzymujące dystans korzystają z `point-behind` i `lob-obstacle`. Algorytmy treningów ze zmiennymi odległościami pozostały bez zmian i nadal są dostępne w katalogu.
- **Regresja:** dla obu technik wszystkie rzuty proponowanych planów muszą zachować wskazany dystans.

## B9. Inny dystans spełniał warunek drugiej sesji mikrocelu

- **Wejście:** mikrocel strzału na 6 m z progiem 50%; po utworzeniu celu zapisano jedną serię 10/20 na 6 m oraz jedną serię na 8 m, w tym samym ćwiczeniu i z tymi samymi ustawieniami.
- **Oczekiwane:** tylko jedna sesja odpowiada celowi. Jest 20 prób, ale warunek co najmniej dwóch porównywalnych sesji nie został spełniony; `ready: false`, `complete: false`.
- **Rzeczywiste przed naprawą:** `value: 50`, `ready: true`, `complete: true` — cel zaliczony przedwcześnie.
- **Przyczyna:** do `conditionKey()` przekazywano dystans celu bez uprzedniego sprawdzenia, czy sesja w ogóle zawierała próby na tym dystansie. Liczba sesji rosła, mimo że do mianownika nie trafiała z niej żadna próba.
- **Naprawa:** sesja musi faktycznie zawierać wyniki we właściwej technice i na właściwym dystansie, a następnie przejść sprawdzenie warunków.
- **Regresja:** test wymaga `samples: 20`, ale nie pozwala zaliczyć gotowości ani celu.

## Punktacja i skuteczność — sprawdzone reguły bez zmian

- **Puenta:** 3/2/1/0 punktów; trafieniem jest końcowa pozycja do 60 cm. Pozycja 61–100 cm daje punkt, ale nie jest trafieniem. Puenta przy linii ma tę samą skalę; poza linią 0 punktów i brak trafienia.
- **Strzał:** carreau 5, czyste usunięcie celu 3, dotknięcie 1, pudło 0. Dotknięcie nie jest trafieniem. Wskaźnik carreaux ma w mianowniku wszystkie strzały, nie tylko trafione.
- **Lob:** punkty opisują końcową pozycję według skali 3/2/1/0, natomiast skuteczność, trendy i zaliczenie Mastery odnoszą się do pierwszego lądowania. Kula daleko od świnki może mieć 0 punktów i udane lądowanie; to dwa różne pomiary.
- **Puenta do koła/korytarz:** 1/0 za spełnienie warunku ćwiczenia. Rozmiar celu jest średnicą, nie promieniem; test puenty ma średnicę 100 cm.
- **Trening mieszany:** procent punktów to suma punktów podzielona przez sumę maksimów poszczególnych trybów. Nie wolno dzielić wszystkich prób przez maksimum tylko jednego trybu. Przykład mieszanki: 7 punktów z 15 możliwych daje 47%, niezależnie od 4/5 trafień, czyli 80% skuteczności.
- **Brak danych:** brak dzielenia przez zero i `NaN`; funkcje liczbowe zwracają 0, a miejsca oceniające formę wymagają próbki i pokazują brak oceny. Zero po realnych próbach i brak oceny mają osobne znaczenia w prezentacji formy i średnich.
- **0%/100%:** odsetki pozostają w granicach dla prawidłowych danych. Maksimum jest osiągalne dla każdego trybu. Zestaw 1/1 i 0/9 daje 10%, nie 50%.

## Średnie, mediany, trendy i rekordy — sprawdzone reguły bez zmian

- Średnie skuteczności są ważone liczbą prób: `suma trafień / suma prób`. Oznaczone jako historyczne średnie całej historii celowo obejmują również serie częściowe. Nie służą do oceny zmiany formy.
- Aktualna forma dotyczy ostatnich maksymalnie pięciu porównywalnych pełnych sesji; wymaga co najmniej dwóch sesji i 20 prób. Nie porównuje różnych technik, celów i wariantów jako jednego trendu.
- Ranking słabości używa mediany odsetków ostatnich maksymalnie pięciu serii przy co najmniej trzech sesjach; przy dwóch korzysta z łącznego odsetka. Dla parzystej liczby wyników medianą jest średnia dwóch środkowych wartości. `[20, 40, 60, 80]` daje 50%; `[60, 60, 60, 60, 0]` i `[60, 60, 60, 60, 100]` dają 60%. Jedna skrajna sesja nie zmienia tego poziomu.
- Trend porównuje pięć ostatnich z pięcioma wcześniejszymi porównywalnymi sesjami, minimum 20 prób w każdej piątce. Zmiana jest wyrażana w punktach procentowych. Test 0% → 100% daje +100 pp; dziewięć sesji nie wystarcza do trendu.
- Personal Best wymaga pełnej serii, rozdziela testy, zwykłe ćwiczenia, Mastery i wyzwania oraz ignoruje remis. Rekord celności na dystansie porównuje odsetki przy różnych liczbach prób: 9/20 nie bije 6/10, a 8/10 bije 12/20 wynikiem 80% wobec 60%. Surowe liczby carreaux i najdłuższe serie porównuje się przy zgodnych planach.
- Zmiana poziomu, roli i celu tego samego profilu nie nadpisuje zapisanych wyników, XP ani odznak. Ograniczenia rekomendacji juniora nie usuwają ręcznych serii z historii; istniejące testy obejmują zachowanie dystansów 8–10 m w historii przy rekomendacjach 6–7 m.

## XP, odznaki i progresja — sprawdzone reguły bez zmian

- XP to aktywność, nie poziom techniczny. Progi poziomów wynikają z sumy 100 + 200 + 300 + …; sprawdzono granice 0/99/100/299/300/599/600 i nieujemny postęp mniejszy od kolejnego przedziału.
- Pełna sesja minimum 6 rzutów daje 35 XP, test 50, z istniejącymi bonusami i limitem dwóch nagradzanych sesji na dzień. Pięciorzutowe ćwiczenia katalogowe są krótkimi seriami i zgodnie z obecnym kontraktem nie spełniają progu XP ani pełnego treningu tygodniowego. Nie zmieniano tego progu.
- Ponowny zapis tego samego stanu nie tworzy drugiego zdarzenia XP, drugiej sesji ani drugiej odznaki. Sprawdzono to dla wszystkich pięciu trybów przez zapis i ponowne otwarcie IndexedDB oraz przez podwójne kliknięcie w E2E.
- Zachowano trwałość już zdobytych oznaczeń po usunięciu historii. Import jest osobną ścieżką i nie nalicza ponownie aktywności.
- Poziomy techniczne wymagają dwóch pełnych porównywalnych testów wersji 1, razem 40 rzutów. Mastery wymaga dwóch pełnych zwykłych serii o łącznej próbie minimum 20, każdej co najmniej 60%; zaliczenie próby to minimum 8/10. Legendary wymaga uprzedniego Mastery. W lobie liczy się lądowanie.
- Kontrole tygodni, celów, ograniczeń prób jednej szansy, quizu i odznak oparto również na istniejących testach `development`, `coaching`, `domain`, `situations`, `rule-scoring` i `session`.

## Strzał precyzyjny — sprawdzone reguły bez zmian

- 20 strzałów: pięć figur, po cztery odległości 6/7/8/9 m, maksimum 100 punktów. Każda figura ma maksimum 20.
- Figury 1–4 dopuszczają 0/1/3/5; figura świnki tylko 0/3/5. Testy obejmują każdą kombinację figury i wyniku oraz odrzucanie wartości -1, 2, 4, 6, `NaN` i nieskończoności.
- Dla limitu przygotowania sprawdzono 899999/900000/900001 ms. Wynik rzutu oddanego przy dokładnym limicie jest dopuszczalny; przekroczenie limitu blokuje jego naliczenie. To ręczny pomiar przygotowania opisany w aplikacji, nie pomiar całego czasu zawodów.
- Zapisana faza celowania zachowuje czas po wznowieniu; wpisywanie wyniku i oczekiwanie nie zwiększają mierzonego czasu. Częściowe serie nie trafiają do rekordu pełnych serii. Tryby z zegarem i bez zegara mają osobne rekordy.
- E2E wykonał całą serię 20 × 5 punktów ze wznowieniem po odświeżeniu i potwierdził jeden zapis 100/100. Wyniki precyzji pozostają w osobnej historii, nie są doliczane do zwykłych sesji.

## Weryfikacja i pliki

Nowe testy:

- `tests/unit/calculation-audit.test.ts` — 168 przypadków jednostkowych i parametryzowanych, w tym reprodukcje wszystkich dziewięciu błędów.
- `tests/integration/calculation-audit.test.ts` — 6 przypadków trwałości, cofania, wznowienia, powtórnego zapisu i zmiany profilu.
- `tests/e2e/critical/calculation-audit.spec.ts` — 2 krytyczne przepływy: trening czasowy i strzał precyzyjny.

Polecenia końcowej weryfikacji:

```sh
npm test -- --reporter=dot
npm run lint
npm run typecheck
npm run build
npx playwright test --config playwright.showcase.config.ts tests/e2e/critical/core.spec.ts tests/e2e/critical/calculation-audit.spec.ts tests/e2e/critical/result-summary.spec.ts tests/resilience/commit.spec.ts --workers=1
git diff --check
```

E2E wymagał uruchomienia lokalnego serwera poza ograniczeniem sandboxa dotyczącym nasłuchiwania portów. Pierwszą próbę przerwał `EPERM`; po dopuszczeniu serwera wykonano testy. Jeden nowy test wymagał oczekiwania na potwierdzenie zapisu przed odświeżeniem; poprawiono synchronizację testu, a nie mechanizm zapisu aplikacji.

## Zakres napraw danych

Poprawki zmieniają bieżące wyliczenia i przyszłe naliczanie nagród. Nie modyfikują zapisanych punktów rzutów, istniejących planów, profili ani dzienników dawniej zdobytych XP i odznak. Historycznych nagród nie przeliczano wstecz: po usuwaniu sesji nie ma pewnej pełnej podstawy do odtworzenia dawnych naliczeń i limitów dziennych. Audyt opiera się na odtwarzalnych danych testowych i kodzie aplikacji, bez dostępu do rzeczywistych historii zawodników.
