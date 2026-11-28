import { expect, test } from "@playwright/test";
import { adminToken, auth, createModel, deleteModel, modelPayload, unique } from "../support/api";
import { API } from "../support/env";

test.describe("Modele: pełny cykl CRUD i kody odpowiedzi", () => {
  test("tworzenie (201), odczyt (200), aktualizacja (200), usunięcie (204) i 404 po usunięciu", async ({ request }) => {
    const token = await adminToken(request);
    const name = unique("crud");

    const created = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload(name) });
    expect(created.status()).toBe(201);
    expect(created.headers()["content-type"]).toContain("application/json");
    const model = await created.json();
    expect(model).toMatchObject({ name, status: "draft", framework: "ONNX", file_name: null });
    expect(model.created_at).toBeTruthy();

    const read = await request.get(`${API}/models/${model.id}`, { headers: auth(token) });
    expect(read.status()).toBe(200);
    expect((await read.json()).name).toBe(name);

    const updated = await request.put(`${API}/models/${model.id}`, {
      headers: auth(token),
      data: modelPayload(name, { version: "1.1.0", status: "published" }),
    });
    expect(updated.status()).toBe(200);
    expect(await updated.json()).toMatchObject({ version: "1.1.0", status: "published" });

    const removed = await request.delete(`${API}/models/${model.id}`, { headers: auth(token) });
    expect(removed.status()).toBe(204);
    expect(await removed.text()).toBe("");

    const missing = await request.get(`${API}/models/${model.id}`, { headers: auth(token) });
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toEqual({ detail: "Model nie istnieje" });
  });

  test("lista zwraca stronę wyników z metadanymi, filtrami, wyszukiwaniem i sortowaniem", async ({ request }) => {
    const token = await adminToken(request);
    const prefix = unique("lista");
    const ids: number[] = [];
    for (const [suffix, overrides] of [
      ["a", { framework: "ONNX", status: "draft" }],
      ["b", { framework: "PyTorch", status: "published" }],
      ["c", { framework: "ONNX", status: "published" }],
    ] as const) {
      ids.push((await createModel(request, token, `${prefix}-${suffix}`, overrides)).id);
    }

    const page1 = await (await request.get(`${API}/models?search=${prefix}&page_size=2&sort=name&order=asc`, { headers: auth(token) })).json();
    expect(page1).toMatchObject({ total: 3, page: 1, page_size: 2, pages: 2 });
    expect(page1.items.map((m: { name: string }) => m.name)).toEqual([`${prefix}-a`, `${prefix}-b`]);

    const page2 = await (await request.get(`${API}/models?search=${prefix}&page_size=2&page=2&sort=name&order=asc`, { headers: auth(token) })).json();
    expect(page2.items).toHaveLength(1);

    const onnx = await (await request.get(`${API}/models?search=${prefix}&framework=ONNX`, { headers: auth(token) })).json();
    expect(onnx.total).toBe(2);
    const publishedOnnx = await (await request.get(`${API}/models?search=${prefix}&framework=ONNX&status=published`, { headers: auth(token) })).json();
    expect(publishedOnnx.total).toBe(1);

    for (const id of ids) await deleteModel(request, token, id);
  });

  test("zmiany modelu trafiają do historii z różnicą pól", async ({ request }) => {
    const token = await adminToken(request);
    const model = await createModel(request, token, unique("historia"));
    await request.put(`${API}/models/${model.id}`, {
      headers: auth(token),
      data: modelPayload(model.name, { status: "published", version: "2.0.0" }),
    });

    const history = await (await request.get(`${API}/models/${model.id}/history`, { headers: auth(token) })).json();
    expect(history.map((e: { action: string }) => e.action)).toEqual(["updated", "created"]);
    expect(history[0].changes).toEqual({
      version: { from: "1.0.0", to: "2.0.0" },
      status: { from: "draft", to: "published" },
    });
    expect(history[0].user_email).toBeTruthy();
    await deleteModel(request, token, model.id);
  });

  test("niepoprawne dane zwracają 400 z opisem błędu pola", async ({ request }) => {
    const token = await adminToken(request);
    const badVersion = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload("x-model", { version: "abc" }) });
    expect(badVersion.status()).toBe(400);
    const body = await badVersion.json();
    expect(body.errors.some((e: { field: string }) => e.field === "body.version")).toBe(true);

    const unknownField = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload("x-model", { hack: true }) });
    expect(unknownField.status()).toBe(400);

    const badAccuracy = await request.post(`${API}/models`, { headers: auth(token), data: modelPayload("x-model", { accuracy: 1.5 }) });
    expect(badAccuracy.status()).toBe(400);
  });

  test("błędne parametry listy i identyfikatora zwracają 400", async ({ request }) => {
    const token = await adminToken(request);
    for (const query of ["page=0", "page_size=0", "page_size=101", "sort=password", "framework=Nieznany", "nieznany=1"]) {
      const response = await request.get(`${API}/models?${query}`, { headers: auth(token) });
      expect(response.status(), query).toBe(400);
    }
    expect((await request.get(`${API}/models/abc`, { headers: auth(token) })).status()).toBe(400);
    expect((await request.get(`${API}/models/0`, { headers: auth(token) })).status()).toBe(400);
  });

  test("nieistniejący model zwraca 404 dla odczytu, zmiany, usunięcia i historii", async ({ request }) => {
    const token = await adminToken(request);
    const headers = auth(token);
    expect((await request.get(`${API}/models/999999`, { headers })).status()).toBe(404);
    expect((await request.put(`${API}/models/999999`, { headers, data: modelPayload("x-model") })).status()).toBe(404);
    expect((await request.delete(`${API}/models/999999`, { headers })).status()).toBe(404);
    expect((await request.get(`${API}/models/999999/history`, { headers })).status()).toBe(404);
  });
});
