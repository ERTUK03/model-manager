// Wspólne ustawienia testów. Muszą zgadzać się ze skryptami w katalogu scripts/
export const API_PORT = process.env.E2E_API_PORT ?? "8100";
export const WEB_PORT = process.env.E2E_WEB_PORT ?? "4173";
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
export const WEB_ORIGIN = `http://127.0.0.1:${WEB_PORT}`;
export const API = `${API_ORIGIN}/api`;

// Konto administratora tworzone przy starcie back-endu testowego
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@example.com",
  password: process.env.E2E_ADMIN_PASSWORD ?? "E2eAdmin123",
};
