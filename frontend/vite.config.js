import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Proxy /api do back-endu tylko wtedy, gdy zmienna jest ustawiona (serwer deweloperski i podgląd po zbudowaniu)
  const proxy = env.DEV_PROXY_TARGET
    ? { "/api": { target: env.DEV_PROXY_TARGET, changeOrigin: true } }
    : undefined;
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  };
});
