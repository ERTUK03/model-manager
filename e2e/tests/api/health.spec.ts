import { expect, test } from "@playwright/test";
import { API } from "../support/env";

test.describe("Endpointy stanu", () => {
  test("GET /api/health zwraca 200, status i wersję", async ({ request }) => {
    const response = await request.get(`${API}/health`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok", version: "e2e" });
  });

  test("odpowiedź zawiera identyfikator żądania i zwraca ten przekazany przez klienta", async ({ request }) => {
    const generated = await request.get(`${API}/health`);
    expect(generated.headers()["x-request-id"]).toMatch(/^[0-9a-f]{8,}$/);

    const supplied = await request.get(`${API}/health`, { headers: { "X-Request-ID": "moj-identyfikator" } });
    expect(supplied.headers()["x-request-id"]).toBe("moj-identyfikator");
  });

  test("GET /api/health/ready sprawdza połączenie z bazą danych", async ({ request }) => {
    const response = await request.get(`${API}/health/ready`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ready");
    expect(body.checks.database.status).toBe("ok");
    expect(body.checks.database.latency_ms).toBeGreaterThanOrEqual(0);
  });

  test("dokumentacja API jest dostępna (OpenAPI i Swagger)", async ({ request }) => {
    const spec = await request.get(`${API}/openapi.json`);
    expect(spec.status()).toBe(200);
    const body = await spec.json();
    expect(Object.keys(body.paths)).toEqual(expect.arrayContaining(["/api/models", "/api/auth/login", "/api/health"]));

    const docs = await request.get(`${API}/docs`);
    expect(docs.status()).toBe(200);
    expect(docs.headers()["content-type"]).toContain("text/html");
  });
});
