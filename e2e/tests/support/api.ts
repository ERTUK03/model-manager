import { expect, type APIRequestContext } from "@playwright/test";
import { ADMIN, API } from "./env";

let counter = 0;

/** Unikalna nazwa, żeby testy nie kolidowały ze sobą w jednej wspólnej bazie. */
export function unique(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter}`;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function loginApi(request: APIRequestContext, email: string, password: string): Promise<string> {
  const response = await request.post(`${API}/auth/login`, { data: { email, password } });
  expect(response.status(), "logowanie przez API").toBe(200);
  return (await response.json()).access_token;
}

export const adminToken = (request: APIRequestContext) => loginApi(request, ADMIN.email, ADMIN.password);

export async function registerUser(request: APIRequestContext): Promise<{ email: string; password: string }> {
  const user = { email: `${unique("user")}@example.com`, password: "Haslo1234" };
  const response = await request.post(`${API}/auth/register`, { data: user });
  expect(response.status(), "rejestracja przez API").toBe(201);
  return user;
}

export function modelPayload(name: string, overrides: Record<string, unknown> = {}) {
  return {
    name,
    description: `Opis modelu ${name}`,
    framework: "ONNX",
    task: "Klasyfikacja",
    version: "1.0.0",
    accuracy: 0.9,
    status: "draft",
    ...overrides,
  };
}

export async function createModel(
  request: APIRequestContext,
  token: string,
  name: string,
  overrides: Record<string, unknown> = {},
) {
  const response = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload(name, overrides) });
  expect(response.status(), "tworzenie modelu przez API").toBe(201);
  return response.json();
}

export async function deleteModel(request: APIRequestContext, token: string, id: number) {
  await request.delete(`${API}/models/${id}`, { headers: auth(token) });
}
