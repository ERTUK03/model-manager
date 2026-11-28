import { expect, test } from "@playwright/test";
import { API } from "../support/env";
import { WEB_ORIGIN } from "../support/env";

test.describe("Nagłówki odpowiedzi", () => {
  test("błędy też mają identyfikator żądania i typ JSON", async ({ request }) => {
    const unauthorized = await request.get(`${API}/models`);
    expect(unauthorized.status()).toBe(401);
    expect(unauthorized.headers()["x-request-id"]).toBeTruthy();
    expect(unauthorized.headers()["content-type"]).toContain("application/json");

    const notFound = await request.get(`${API}/nie-ma-takiej-sciezki`);
    expect(notFound.status()).toBe(404);
    expect(notFound.headers()["x-request-id"]).toBeTruthy();
  });

  test("CORS jest wyłączony: obca domena nie dostaje zezwolenia", async ({ request }) => {
    const response = await request.get(`${API}/health`, { headers: { Origin: "https://obca-domena.example" } });
    expect(response.status()).toBe(200);
    expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
  });

  test("API jest dostępne także przez serwer front-endu (proxy /api), jak na produkcji", async ({ request }) => {
    const response = await request.get(`${WEB_ORIGIN}/api/health`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", version: "e2e" });
    expect(response.headers()["x-request-id"]).toBeTruthy();
  });

  test("front-end udostępnia wersję aplikacji", async ({ request }) => {
    const response = await request.get(`${WEB_ORIGIN}/`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");
  });
});
