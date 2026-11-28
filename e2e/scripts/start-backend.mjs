// Uruchamia back-end na potrzeby testów: osobna, tymczasowa baza SQLite (nie dotyka Twojej bazy),
// migracje, konto administratora i serwer. Działa na Windowsie, macOS i Linuksie.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "../../backend");
const isWindows = process.platform === "win32";

function findPython() {
  if (process.env.E2E_PYTHON) return process.env.E2E_PYTHON;
  const venvPython = isWindows
    ? path.join(backendDir, ".venv", "Scripts", "python.exe")
    : path.join(backendDir, ".venv", "bin", "python");
  if (fs.existsSync(venvPython)) return venvPython;
  return isWindows ? "python" : "python3";
}

const python = findPython();
const port = process.env.E2E_API_PORT ?? "8100";
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "model-manager-e2e-"));
const dbFile = path.join(dataDir, "e2e.db").replaceAll("\\", "/");

const env = {
  ...process.env,
  // Wartości wymuszone, żeby plik .env dewelopera (prawdziwa baza, Application Insights, magazyn) nie wpływał na testy
  DATABASE_URL: `sqlite:///${dbFile}`,
  JWT_SECRET: "e2e-only-secret-not-for-production-use-0123456789",
  ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@example.com",
  ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? "E2eAdmin123",
  APP_VERSION: "e2e",
  APP_ENV: "test",
  LOG_LEVEL: "WARNING",
  CORS_ORIGINS: "",
  STORAGE_CONNECTION_STRING: "",
  STORAGE_ACCOUNT_URL: "",
  APPLICATIONINSIGHTS_CONNECTION_STRING: "",
};

function run(args) {
  const result = spawnSync(python, args, { cwd: backendDir, env, stdio: "inherit" });
  if (result.error) {
    console.error(`Nie udało się uruchomić ${python}. Ustaw zmienną E2E_PYTHON lub utwórz backend/.venv z zależnościami.`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["-m", "alembic", "upgrade", "head"]);
run(["-m", "scripts.create_admin"]);

const server = spawn(python, ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", port], {
  cwd: backendDir,
  env,
  stdio: "inherit",
});

function shutdown() {
  server.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});
server.on("exit", (code) => {
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(code ?? 0);
});
