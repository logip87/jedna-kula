<?php
// Run daily with JEDNA_KULA_ANALYTICS_DIR set to the private analytics directory.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$directory = getenv('JEDNA_KULA_ANALYTICS_DIR');
if (!$directory || !is_dir($directory)) { fwrite(STDERR, "Set JEDNA_KULA_ANALYTICS_DIR to the existing private directory.\n"); exit(1); }
$lock = @fopen($directory . '/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) { fwrite(STDERR, "Cannot lock analytics directory.\n"); exit(1); }
$cutoff = gmdate('Y-m-d', time() - 29 * 86400);
$failed = false;
foreach (glob($directory . '/events-*.ndjson') ?: [] as $file) {
    if (preg_match('/events-(\d{4}-\d{2}-\d{2})\.ndjson$/', $file, $matches) && $matches[1] < $cutoff) {
        if (!@unlink($file)) $failed = true;
    }
}
if (is_file($directory . '/events.ndjson') && !@unlink($directory . '/events.ndjson')) $failed = true;
flock($lock, LOCK_UN); fclose($lock);
if ($failed) { fwrite(STDERR, "Cannot delete expired analytics files.\n"); exit(1); }
echo "Analytics retention cleanup complete.\n";
