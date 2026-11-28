import { expect, test } from "@playwright/test";
import { adminToken, auth, createModel, deleteModel, loginApi, modelPayload, registerUser, unique } from "../support/api";
import { API } from "../support/env";

test.describe("Uprawnienia", () => {
  test("niezalogowany użytkownik dostaje 401 ze wszystkich chronionych endpointów", async ({ request }) => {
    const responses = [
      await request.get(`${API}/models`),
      await request.get(`${API}/models/1`),
      await request.post(`${API}/models`, { data: modelPayload("x-model") }),
      await request.put(`${API}/models/1`, { data: modelPayload("x-model") }),
      await request.delete(`${API}/models/1`),
      await request.get(`${API}/history`),
    ];
    for (const response of responses) {
      expect(response.status()).toBe(401);
      expect(response.headers()["www-authenticate"]).toBe("Bearer");
    }
  });

  test("zwykły użytkownik czyta modele, ale nie może ich zmieniać (403)", async ({ request }) => {
    const admin = await adminToken(request);
    const model = await createModel(request, admin, unique("uprawnienia"));
    const user = await registerUser(request);
    const token = await loginApi(request, user.email, user.password);

    expect((await request.get(`${API}/models`, { headers: auth(token) })).status()).toBe(200);
    expect((await request.get(`${API}/models/${model.id}`, { headers: auth(token) })).status()).toBe(200);
    expect((await request.get(`${API}/models/${model.id}/history`, { headers: auth(token) })).status()).toBe(200);

    const forbidden = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload("x-model") });
    expect(forbidden.status()).toBe(403);
    expect(await forbidden.json()).toEqual({ detail: "Brak uprawnień do wykonania tej operacji" });
    expect((await request.put(`${API}/models/${model.id}`, { headers: auth(token), data: modelPayload("x-model") })).status()).toBe(403);
    expect((await request.delete(`${API}/models/${model.id}`, { headers: auth(token) })).status()).toBe(403);

    // model nie został zmieniony
    expect((await request.get(`${API}/models/${model.id}`, { headers: auth(admin) })).status()).toBe(200);
    await deleteModel(request, admin, model.id);
  });

  test("uprawnienia są sprawdzane przed walidacją danych", async ({ request }) => {
    const user = await registerUser(request);
    const token = await loginApi(request, user.email, user.password);
    const response = await request.post(`${API}/models`, { headers: auth(token), data: {} });
    expect(response.status()).toBe(403);
  });

  test("dziennik wszystkich zmian jest dostępny tylko dla administratora", async ({ request }) => {
    const user = await registerUser(request);
    const userToken = await loginApi(request, user.email, user.password);
    expect((await request.get(`${API}/history`, { headers: auth(userToken) })).status()).toBe(403);

    const admin = await adminToken(request);
    const response = await request.get(`${API}/history?page_size=5`, { headers: auth(admin) });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ page: 1, page_size: 5 });
  });
});
