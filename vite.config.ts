import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
// Reproducible for the same sources; a changed build is visible in diagnostics.
function releaseVersion() {
  const hash = createHash("sha256");
  const scan = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort(
      (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )) {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) scan(path);
      else {
        hash.update(path);
        hash.update(readFileSync(path));
      }
    }
  };
  scan("src");
  scan("public");
  for (const file of [
    "package.json",
    "package-lock.json",
    "index.html",
    "vite.config.ts",
  ])
    hash.update(readFileSync(file));
  return `1.0.0-beta.${hash.digest("hex").slice(0, 12)}`;
}
export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(releaseVersion()),
  },
  build: { manifest: true },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon-192.png", "icon-512.png", "apple-touch-icon.png"],
      manifest: {
        name: "Jedna kula — trening pétanque",
        short_name: "Jedna kula",
        description:
          "Od grania do trenowania. Plan i postęp dla ambitnych graczy pétanque.",
        lang: "pl",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        theme_color: "#1d1c18",
        background_color: "#f7f1e5",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ["**/*.{js,css,html,png,svg,woff2,pdf}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  test: {
    include: [
      "tests/unit/**/*.test.ts",
      "tests/integration/**/*.test.ts",
      "tests/agent-security/**/*.test.ts",
      "tests/agentic/**/*.test.ts",
    ],
    environment: "node",
  },
});
