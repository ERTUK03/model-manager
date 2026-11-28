import { defineConfig, devices } from "@playwright/test";
import { API_ORIGIN, WEB_ORIGIN } from "./tests/support/env";

const isCI = Boolean(process.env.CI);

// Opcjonalnie: własna przeglądarka Chromium (np. gdy pobieranie przeglądarek Playwrighta jest zablokowane w sieci)
const chromiumPath = process.env.E2E_CHROMIUM_PATH || undefined;
const chromiumArgs = process.env.E2E_CHROMIUM_ARGS ? process.env.E2E_CHROMIUM_ARGS.split(" ") : [];

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // Wszystkie testy korzystają z jednego backendu i jednej bazy SQLite, więc działają kolejno (dane testów są unikalne)
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
    ...(isCI ? ([["github"]] as const) : []),
  ],
  use: {
    locale: "pl-PL",
    // Materiały do analizy błędów: zrzut ekranu, nagranie wideo i ślad (trace) zachowywane tylko dla nieudanych testów
    screenshot: "only-on-failure",
    video: process.env.E2E_NO_VIDEO ? "off" : "retain-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "api", testDir: "./tests/api", use: { baseURL: API_ORIGIN } },
    {
      name: "ui",
      testDir: "./tests/ui",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_ORIGIN,
        launchOptions: { executablePath: chromiumPath, args: chromiumArgs },
      },
    },
  ],
  // Testy same uruchamiają potrzebne usługi: back-end (z tymczasową bazą SQLite) i zbudowany front-end
  webServer: [
    {
      command: "node scripts/start-backend.mjs",
      url: `${API_ORIGIN}/api/health`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
    {
      command: "node scripts/start-frontend.mjs",
      url: `${WEB_ORIGIN}/`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
    },
  ],
});
