import { expect, test } from "@playwright/test";
import { adminToken, createModel, deleteModel, registerUser, unique } from "../support/api";
import { ADMIN } from "../support/env";
import { loginUi } from "../support/ui";

test.describe("Role w interfejsie", () => {
  test("zwykły użytkownik przegląda modele, ale nie widzi akcji zapisu i nie wejdzie na formularz", async ({ page, request }) => {
    const token = await adminToken(request);
    const model = await createModel(request, token, unique("rola"));
    const user = await registerUser(request);

    await loginUi(page, user.email, user.password);
    await expect(page.locator(".role-badge")).toHaveText("Użytkownik");

    await page.getByLabel("Szukaj").fill(model.name);
    await expect(page.getByRole("row").filter({ hasText: model.name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dodaj model" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Akcje" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Historia zmian" })).toHaveCount(0);

    await page.goto("/models/new");
    await expect(page.getByRole("heading", { name: "Brak uprawnień" })).toBeVisible();
    await page.goto("/history");
    await expect(page.getByRole("heading", { name: "Brak uprawnień" })).toBeVisible();

    await page.goto(`/models/${model.id}`);
    await expect(page.getByRole("heading", { name: model.name, level: 2 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Usuń" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Edytuj" })).toHaveCount(0);

    await deleteModel(request, token, model.id);
  });

  test("administrator widzi dziennik zmian wszystkich modeli", async ({ page, request }) => {
    const token = await adminToken(request);
    const model = await createModel(request, token, unique("dziennik"));

    await loginUi(page, ADMIN.email, ADMIN.password);
    await page.getByRole("link", { name: "Historia zmian" }).click();
    await expect(page.getByRole("heading", { name: "Historia zmian", level: 2 })).toBeVisible();
    await expect(page.getByText(model.name).first()).toBeVisible();

    await page.getByLabel("Rodzaj zmiany").selectOption("deleted");
    await expect(page).toHaveURL(/action=deleted/);
    await deleteModel(request, token, model.id);
  });
});
