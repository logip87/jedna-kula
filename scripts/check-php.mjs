import { spawnSync } from "node:child_process";

// Native PHP in CI/hosting; a pinned temporary WASM CLI is available locally
// when PHP is absent. Neither mode sends network requests to the application.
const wasm = process.argv.includes("--wasm");
const binary = wasm ? "npx" : "php";
const prefix = wasm
  ? ["--yes", "--package=@php-wasm/cli@3.1.68", "php-wasm-cli"]
  : [];
const checks = [
  ["-l", "public/api/analytics.php"],
  ["-l", "public/api/feedback.php"],
  ["-l", "scripts/cleanup-analytics.php"],
  ...[
    "accepted",
    "duplicate",
    "private-path",
    "private-context",
    "expired-event",
    "full",
    "cleanup",
  ].map((name) => ["tests/server/analytics.php", name]),
];
for (const args of checks) {
  const result = spawnSync(binary, [...prefix, ...args], { stdio: "inherit" });
  if (result.error) {
    process.stderr.write(
      "PHP CLI is required. Install PHP or run npm run qa:php -- --wasm.\n",
    );
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
