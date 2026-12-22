Audyt 7 grudnia 2026. Kod aplikacji i konfiguracje testowe niezmienione.

Logi: e2e.log (75/76), risk.log (11/11), vitest.log (528 passed, 52 skipped), browser-probes.log (pierwsze próby), followup.log (poprawiony locator prywatności i rzeczywisty eksport), analytics-probes.log (5 zaliczonych, 3 ujawnione problemy), precision-probe.log (osobny test zsynchronizowany z numerem rzutu).

Pierwszy test prywatności omyłkowo szukał nagłówka Historia zamiast Historia treningów. Poprawiono locator i test przeszedł. Ten błąd nie jest ustaleniem o produkcie.

Źródła celowanych prób zachowano w probes, poza automatycznym suite. Aby je powtórzyć, skopiuj pliki beta-readiness.spec.ts oraz beta-precision-probe.spec.ts do tests/e2e/critical/, a beta-readiness-analytics.test.ts do tests/unit/. Wykonaj npm run test:e2e -- tests/e2e/critical/beta-readiness.spec.ts --workers=1 oraz npx vitest run tests/unit/beta-readiness-analytics.test.ts. Następnie usuń te tymczasowe kopie. Test utraty historii i 3 testy analityki mają kończyć się błędem do czasu naprawy. Nie dodano projektów Playwright, konfiguracji ani macierzy urządzeń.

Katalogi *evidence i browser-probes-first-run zawierają trace/screenshoty prób syntetycznych. Nie pochodzą z bazy użytkownika.
