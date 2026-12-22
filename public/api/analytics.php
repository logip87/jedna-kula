<?php
// Privacy-first beta analytics. This endpoint deliberately stores only the
// allow-listed event envelope; it never reads cookies, IPs, profile or form data.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
function analytics_reply(int $status, array $body): void { http_response_code($status); echo json_encode($body); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); analytics_reply(405, ['error' => 'Niedozwolona metoda.']); }
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) analytics_reply(415, ['error' => 'Nieprawidłowy format.']);
$raw = file_get_contents('php://input', false, null, 0, 50001);
if ($raw === false || strlen($raw) > 50000) analytics_reply(413, ['error' => 'Zbyt duże żądanie.']);
$payload = json_decode($raw, true);
$events = is_array($payload) ? ($payload['events'] ?? null) : null;
if (!is_array($events) || count($events) < 1 || count($events) > 100) analytics_reply(400, ['error' => 'Nieprawidłowe zdarzenia.']);
$names = ['app_open','today_view','training_picker_view','training_start','training_complete','training_abandon','recommendation_view','recommendation_click','weakness_view','adventure_view','adventure_start','mental_view','mental_start','physical_view','physical_start','rules_view','tactics_view','history_view','feedback_open','feedback_submit','summary_view','weekly_challenge_view','personal_best_view','recommended_training_start','recommended_training_complete','manual_training_start','match_mode_start','mental_module_start','physical_module_start','precision_shooting_start'];
$modules = ['training','adventure','mental','physical','rules','tactics','feedback'];
$sources = ['recommendation','manual','adventure'];
$screens = ['/', '/start', '/training', '/training/:id', '/session', '/summary', '/history', '/history/:id', '/progress', '/profile', '/more', '/settings', '/feedback', '/match', '/lessons', '/lessons/:id', '/adventure', '/adventure/missions', '/adventure/mission/:id', '/adventure/next', '/adventure/map', '/adventure/tactics', '/adventure/precision', '/adventure/duel', '/rules', '/rules/quick', '/rules/quiz', '/rules/category/:id', '/rules/rule/:id', '/coach/match', '/coach/boss', '/coach/extras', '/coach/development', '/coach/week', '/coach/goals', '/coach/mastery', '/coach/practice/mental', '/coach/practice/physical', '/coach/practice/session', '/coach/competition', '/coach/generator', '/coach/weaknesses', '/coach/challenge', '/other'];
$valid = [];
foreach ($events as $event) {
    if (!is_array($event) || array_diff(array_keys($event), ['eventId','eventName','timestamp','clientId','appVersion','currentScreen','deviceType','optionalContext'])) analytics_reply(400, ['error' => 'Niedozwolone pole.']);
    if (isset($event['eventId']) && (!is_string($event['eventId']) || !preg_match('/^[a-f0-9-]{36}$/i', $event['eventId']))) analytics_reply(400, ['error' => 'Nieprawidłowy identyfikator.']);
    foreach (['eventName','timestamp','clientId','appVersion','currentScreen','deviceType'] as $field) if (!isset($event[$field]) || !is_string($event[$field])) analytics_reply(400, ['error' => 'Nieprawidłowe zdarzenie.']);
    if (!in_array($event['eventName'], $names, true) || !preg_match('/^[a-f0-9-]{36}$/i', $event['clientId']) || !in_array($event['deviceType'], ['mobile','tablet','desktop'], true) || strlen($event['timestamp']) > 35 || strlen($event['appVersion']) > 30 || strlen($event['currentScreen']) > 100) analytics_reply(400, ['error' => 'Nieprawidłowe zdarzenie.']);
    if (!in_array($event['currentScreen'], $screens, true) || strtotime($event['timestamp']) === false) analytics_reply(400, ['error' => 'Nieprawidłowy ekran lub czas.']);
    // Do not retain events older than the declared window, including delayed uploads.
    if (strtotime($event['timestamp']) < time() - 30 * 86400 || strtotime($event['timestamp']) > time() + 300) continue;
    if (isset($event['optionalContext'])) {
        if (!is_array($event['optionalContext']) || array_diff(array_keys($event['optionalContext']), ['module','source'])) analytics_reply(400, ['error' => 'Niedozwolony kontekst.']);
        if (isset($event['optionalContext']['module']) && (!is_string($event['optionalContext']['module']) || !in_array($event['optionalContext']['module'], $modules, true))) analytics_reply(400, ['error' => 'Niedozwolony kontekst.']);
        if (isset($event['optionalContext']['source']) && (!is_string($event['optionalContext']['source']) || !in_array($event['optionalContext']['source'], $sources, true))) analytics_reply(400, ['error' => 'Niedozwolony kontekst.']);
    }
    $valid[] = $event;
}
// Set JEDNA_KULA_ANALYTICS_DIR outside the web root in production. The default
// is also outside public/ for the standard deployment layout.
$directory = getenv('JEDNA_KULA_ANALYTICS_DIR') ?: dirname(__DIR__, 2) . '/private-analytics';
if (!is_dir($directory) && !@mkdir($directory, 0700, true)) analytics_reply(503, ['error' => 'Analityka jest chwilowo niedostępna.']);
$realDirectory = realpath($directory);
$webRoot = realpath(dirname(__DIR__));
if (!$realDirectory || !$webRoot || $realDirectory === $webRoot || strpos($realDirectory, $webRoot . DIRECTORY_SEPARATOR) === 0) analytics_reply(503, ['error' => 'Nieprawidłowa konfiguracja pomiaru.']);
$lock = @fopen($directory . '/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) analytics_reply(503, ['error' => 'Analityka jest chwilowo niedostępna.']);
// UTC daily buckets, bounded to 5 MB/day and a rolling window shorter than
// 30 days. A daily hosting cron must also run cleanup when there is no traffic.
$cutoff = gmdate('Y-m-d', time() - 29 * 86400);
foreach (glob($directory . '/events-*.ndjson') ?: [] as $old) {
    if (preg_match('/events-(\d{4}-\d{2}-\d{2})\.ndjson$/', $old, $matches) && $matches[1] < $cutoff) {
        if (!@unlink($old)) analytics_reply(503, ['error' => 'Nie udało się ograniczyć okresu przechowywania.']);
    }
}
// Discard the legacy unbounded file, which may contain raw history paths.
if (is_file($directory . '/events.ndjson') && !@unlink($directory . '/events.ndjson')) analytics_reply(503, ['error' => 'Nie udało się usunąć starszego pomiaru.']);
$file = $directory . '/events-' . gmdate('Y-m-d') . '.ndjson';
$handle = @fopen($file, 'c+');
if (!$handle || !@chmod($file, 0600)) analytics_reply(503, ['error' => 'Analityka jest chwilowo niedostępna.']);
$stat = fstat($handle);
if (!$stat || $stat['size'] > 5 * 1024 * 1024) analytics_reply(503, ['error' => 'Limit pomiaru na dziś.']);
$seen = [];
while (($line = fgets($handle)) !== false) {
    $record = json_decode($line, true);
    if (is_array($record)) $seen[$record['eventId'] ?? hash('sha256', trim($line))] = true;
}
$lines = '';
foreach ($valid as $event) {
    $line = json_encode($event, JSON_UNESCAPED_SLASHES);
    $id = $event['eventId'] ?? hash('sha256', $line);
    if (!isset($seen[$id])) { $lines .= $line . "\n"; $seen[$id] = true; }
}
if ($stat['size'] + strlen($lines) > 5 * 1024 * 1024) analytics_reply(503, ['error' => 'Limit pomiaru na dziś.']);
fseek($handle, 0, SEEK_END);
$written = fwrite($handle, $lines);
$flushed = fflush($handle);
if ($written !== strlen($lines) || !$flushed) {
    ftruncate($handle, $stat['size']);
    analytics_reply(503, ['error' => 'Analityka jest chwilowo niedostępna.']);
}
fclose($handle); flock($lock, LOCK_UN); fclose($lock);
analytics_reply(202, ['ok' => true]);
