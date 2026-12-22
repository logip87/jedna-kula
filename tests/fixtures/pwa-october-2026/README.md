# Historyczne wydanie PWA do testu aktualizacji

`static-files.json.gz` zawiera mapę ścieżek do zawartości base64, skompresowaną
gzip. Są to niezmienione pliki statyczne rzeczywistego wydania zachowanego
w `release/backup-cal-20261026T205920208989Z`, używanego wcześniej przez lokalny
test aktualizacji. Nie jest to build generowany z bieżącego kodu.

`manifest.json` opisuje pochodzenie, pominięte pliki serwerowe oraz sumy SHA-256
archiwum i poszczególnych plików. Nie zawiera danych treningowych użytkownika,
haseł ani konfiguracji hostingu. Kod starego wydania jest wyłącznie fixture;
nie wolno go publikować jako aktualnej aplikacji.

Test `beta-readiness.spec.ts` rozpakowuje dane do własnego katalogu wyników
Playwright. Uruchamia starego workera i prawdziwy stary interfejs, zapisuje
syntetyczny trening oraz szkic, następnie przełącza serwer na bieżący `dist/`
i sprawdza aktualizację oraz zachowanie danych offline. Wszystkie asercje
oryginalnego testu pozostają. Test działa po czystym klonowaniu repozytorium,
bez lokalnych backupów i bez pobierania historycznej strony z internetu.
