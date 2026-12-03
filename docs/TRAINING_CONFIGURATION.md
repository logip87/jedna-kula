# Wspólna konfiguracja zwykłej serii

Etap 13 obejmuje puentę podstawową, strzał podstawowy i lob. Testy,
misje, presja i warianty VALIDATE zachowują własne protokoły.

Kontrakt pojedynczego dystansu: identyfikator ćwiczenia, dystans, liczba prób,
trudność, wielkość celu, ustawienie linii i zapis kierunków tworzą plan sesji.
Oba wejścia używają tych samych pól i konstruktora `createSelectedTraining`.
Identyfikator i czas nowej sesji są nowe; wynik zaczyna się od zera.
Zwykły start ma źródło manualne, również z biblioteki.

Dzisiaj domyślnie zachowuje ostatni ukończony wybór dla ćwiczenia; bez historii
jest to poziom łatwy, 6 m, 6 prób, cel 100 cm i parametr linii 60 cm.
Biblioteka zachowuje swój punkt wejścia: domyślnie poziom średni, 7 m,
6 prób, cel 50 cm i parametr linii 40 cm. `?level=easy` wybiera łatwy,
6 m i cel 100 cm. Poziom jest widoczny w bibliotece i szczegółach Dzisiaj.
Przy lobie rzeczywiste pole pierwszego lądowania nadal ma 50 cm.
Nie traktujemy dwóch różnych zestawów warunków jako równoważnych.

Przy identycznej konfiguracji oba wejścia tworzą identyczne warunki i plan.
Seria na wszystkich dystansach zachowuje dotychczasową kolejność; liczba
prób dotyczy każdego dystansu i jest tak podpisana. Szkic blokuje nowy start.
Nie migrujemy wyników ani nie zmieniamy kluczy porównywania dawnych sesji.
