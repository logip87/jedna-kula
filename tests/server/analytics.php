<?php
// Run with PHP CLI: php tests/server/analytics.php <case>.
// The stream seam supplies HTTP input; endpoint validation and filesystem writes
// run unchanged, including realpath, locking, retention and size enforcement.
declare(strict_types=1);
$case = $argv[1] ?? 'accepted';
$directory = sys_get_temp_dir() . '/jedna-kula-analytics-test-' . bin2hex(random_bytes(6));
mkdir($directory, 0700, true);
putenv('JEDNA_KULA_ANALYTICS_DIR=' . $directory);
$event = ['eventId' => '11111111-1111-4111-8111-111111111111', 'eventName' => 'history_view', 'timestamp' => gmdate('c'), 'clientId' => '22222222-2222-4222-8222-222222222222', 'appVersion' => '1.0.0-beta.test', 'currentScreen' => '/history/:id', 'deviceType' => 'mobile'];
$today = $directory . '/events-' . gmdate('Y-m-d') . '.ndjson';
$expired = $directory . '/events-' . gmdate('Y-m-d', time() - 31 * 86400) . '.ndjson';
file_put_contents($expired, "old\n");
file_put_contents($directory . '/events.ndjson', "legacy\n");
$expected = 202;
if ($case === 'private-path') { $event['currentScreen'] = '/history/private-training-id'; $expected = 400; }
if ($case === 'private-context') { $event['optionalContext'] = ['module' => 'training', 'email' => 'private@example.test']; $expected = 400; }
if ($case === 'expired-event') $event['timestamp'] = gmdate('c', time() - 31 * 86400);
if ($case === 'duplicate') file_put_contents($today, json_encode($event) . "\n");
if ($case === 'full') { $handle = fopen($today, 'w'); ftruncate($handle, 5 * 1024 * 1024 + 1); fclose($handle); $expected = 503; }
$GLOBALS['testInput'] = json_encode(['events' => [$event]]);
class TestPhpInput {
    public $context;
    private $offset = 0;
    public function stream_open($path, $mode, $options, &$opened_path) { return $path === 'php://input'; }
    public function stream_read($length) { $value = substr($GLOBALS['testInput'], $this->offset, $length); $this->offset += strlen($value); return $value; }
    public function stream_eof() { return $this->offset >= strlen($GLOBALS['testInput']); }
    public function stream_stat() { return []; }
}
$_SERVER['REQUEST_METHOD'] = 'POST';
$_SERVER['CONTENT_TYPE'] = 'application/json';
ob_start();
register_shutdown_function(static function () use ($case, $directory, $today, $expired, $expected): void {
    $body = ob_get_clean();
    $errors = [];
    $status = http_response_code();
    if ($case === 'cleanup') {
        if (file_exists($expired) || file_exists($directory . '/events.ndjson')) $errors[] = 'cleanup retention';
        if (!file_exists($today)) $errors[] = 'cleanup removed current file';
    } else {
        if ($status !== $expected) $errors[] = 'status ' . $status . ', expected ' . $expected . ': ' . $body;
        if ($expected === 202) {
            if (file_exists($expired) || file_exists($directory . '/events.ndjson')) $errors[] = 'retention';
            $lines = file_exists($today) ? file($today, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [];
            if (count($lines) !== ($case === 'expired-event' ? 0 : 1)) $errors[] = 'unexpected stored count';
            if (file_exists($today) && (fileperms($today) & 0777) !== 0600) $errors[] = 'permissions';
        }
    }
    foreach (glob($directory . '/*') ?: [] as $file) unlink($file);
    @unlink($directory . '/.lock'); rmdir($directory);
    echo json_encode(['case' => $case, 'passed' => !$errors, 'errors' => $errors]) . "\n";
    if ($errors) exit(1);
});
if ($case === 'cleanup') {
    file_put_contents($today, "current\n");
    require __DIR__ . '/../../scripts/cleanup-analytics.php';
} else {
    stream_wrapper_unregister('php');
    stream_wrapper_register('php', TestPhpInput::class);
    require __DIR__ . '/../../public/api/analytics.php';
}
