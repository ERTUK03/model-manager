// Buduje front-end i serwuje go (vite preview) z proxy /api do testowego back-endu.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, "../../frontend");
const vite = path.join(frontendDir, "node_modules", "vite", "bin", "vite.js");
const webPort = process.env.E2E_WEB_PORT ?? "4173";
const apiPort = process.env.E2E_API_PORT ?? "8100";

if (!fs.existsSync(vite)) {
  console.error("Brak zależności front-endu. Wykonaj: cd frontend && npm install");
  process.exit(1);
}

const env = {
  ...process.env,
  VITE_API_URL: "/api", // względna ścieżka, jak na produkcji (nginx robi proxy)
  VITE_APP_VERSION: "e2e",
  DEV_PROXY_TARGET: `http://127.0.0.1:${apiPort}`, // dotyczy też `vite preview`
};

// E2E_SKIP_BUILD=1 pomija budowanie, gdy folder dist już istnieje (szybsze ponowne uruchomienia)
if (process.env.E2E_SKIP_BUILD !== "1" || !fs.existsSync(path.join(frontendDir, "dist"))) {
  const build = spawnSync(process.execPath, [vite, "build"], { cwd: frontendDir, env, stdio: "inherit" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const server = spawn(process.execPath, [vite, "preview", "--host", "127.0.0.1", "--port", webPort, "--strictPort"], {
  cwd: frontendDir,
  env,
  stdio: "inherit",
});
process.on("SIGINT", () => {
  server.kill();
  process.exit(0);
});
process.on("SIGTERM", () => {
  server.kill();
  process.exit(0);
});
server.on("exit", (code) => process.exit(code ?? 0));
