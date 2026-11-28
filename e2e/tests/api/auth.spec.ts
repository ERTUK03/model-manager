import { expect, test } from "@playwright/test";
import { auth, loginApi, registerUser, unique } from "../support/api";
import { API } from "../support/env";

test.describe("Uwierzytelnianie", () => {
  test("rejestracja zwraca 201 i konto z rolą user, bez hasła w odpowiedzi", async ({ request }) => {
    const email = `${unique("rejestracja")}@example.com`;
    const response = await request.post(`${API}/auth/register`, { data: { email, password: "Haslo1234" } });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ email, role: "user" });
    expect(body.id).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toMatch(/password/i);
  });

  test("rejestracja na zajęty adres zwraca 409", async ({ request }) => {
    const user = await registerUser(request);
    const response = await request.post(`${API}/auth/register`, { data: user });
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({ detail: "Konto z tym adresem e-mail już istnieje" });
  });

  test("niepoprawne dane rejestracji zwracają 400 z listą błędów pól", async ({ request }) => {
    const weak = await request.post(`${API}/auth/register`, { data: { email: "jan@example.com", password: "tylkolitery" } });
    expect(weak.status()).toBe(400);
    const body = await weak.json();
    expect(body.detail).toBe("Nieprawidłowe dane wejściowe");
    expect(body.errors[0]).toEqual({
      field: "body.password",
      message: "Hasło musi mieć co najmniej 8 znaków, w tym literę i cyfrę",
    });

    const badEmail = await request.post(`${API}/auth/register`, { data: { email: "to-nie-email", password: "Haslo1234" } });
    expect(badEmail.status()).toBe(400);
  });

  test("nie da się nadać sobie roli administratora przy rejestracji", async ({ request }) => {
    const response = await request.post(`${API}/auth/register`, {
      data: { email: `${unique("hack")}@example.com`, password: "Haslo1234", role: "admin" },
    });
    expect(response.status()).toBe(400);
  });

  test("logowanie zwraca token typu bearer i dane użytkownika", async ({ request }) => {
    const user = await registerUser(request);
    const response = await request.post(`${API}/auth/login`, { data: user });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.token_type).toBe("bearer");
    expect(body.access_token.split(".")).toHaveLength(3); // JWT
    expect(body.user.email).toBe(user.email);
  });

  test("błędne dane logowania zwracają 401, nagłówek WWW-Authenticate i taki sam komunikat dla obu przypadków", async ({ request }) => {
    const user = await registerUser(request);
    const wrongPassword = await request.post(`${API}/auth/login`, { data: { email: user.email, password: "Zle123456" } });
    const unknownUser = await request.post(`${API}/auth/login`, { data: { email: "nikt@example.com", password: "Haslo1234" } });
    for (const response of [wrongPassword, unknownUser]) {
      expect(response.status()).toBe(401);
      expect(response.headers()["www-authenticate"]).toBe("Bearer");
      expect(await response.json()).toEqual({ detail: "Nieprawidłowy e-mail lub hasło" });
    }
  });

  test("GET /api/auth/me wymaga poprawnego tokenu", async ({ request }) => {
    const user = await registerUser(request);
    const token = await loginApi(request, user.email, user.password);

    const ok = await request.get(`${API}/auth/me`, { headers: auth(token) });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).email).toBe(user.email);

    const anonymous = await request.get(`${API}/auth/me`);
    expect(anonymous.status()).toBe(401);
    expect(await anonymous.json()).toEqual({ detail: "Wymagane uwierzytelnienie" });

    const tampered = await request.get(`${API}/auth/me`, { headers: auth(`${token}x`) });
    expect(tampered.status()).toBe(401);
    expect(await tampered.json()).toEqual({ detail: "Token jest nieprawidłowy lub wygasł" });
  });
});
