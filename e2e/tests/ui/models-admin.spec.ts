import { expect, test } from "@playwright/test";
import { ADMIN } from "../support/env";
import { unique } from "../support/api";
import { loginUi } from "../support/ui";

// Kluczowa ścieżka administratora: logowanie, dodanie modelu (z walidacją), edycja ze zmianą statusu,
// historia zmian, wyszukiwanie i filtrowanie oraz usunięcie.
test("administrator przechodzi pełną ścieżkę: dodanie, edycja, historia, wyszukiwanie i usunięcie modelu", async ({ page }) => {
  const name = unique("model-e2e");

  await test.step("logowanie administratora", async () => {
    await loginUi(page, ADMIN.email, ADMIN.password);
    await expect(page.getByRole("link", { name: "Dodaj model" })).toBeVisible();
  });

  await test.step("pusty formularz pokazuje błędy walidacji i nic nie wysyła", async () => {
    await page.getByRole("link", { name: "Dodaj model" }).click();
    await expect(page.getByRole("heading", { name: "Nowy model" })).toBeVisible();
    await page.getByRole("button", { name: "Dodaj model" }).click();
    await expect(page.getByText("Nazwa jest wymagana (min. 2 znaki)")).toBeVisible();
    await expect(page.getByText("Wybierz framework")).toBeVisible();
    await expect(page.getByText("Podaj wersję w formacie X.Y.Z, np. 1.0.0")).toBeVisible();
    await expect(page).toHaveURL(/\/models\/new$/);
  });

  await test.step("dodanie modelu z poprawnymi danymi", async () => {
    await page.getByLabel("Nazwa *").fill(name);
    await page.getByLabel("Opis").fill("Model utworzony w teście E2E");
    await page.getByLabel("Framework *").selectOption("scikit-learn");
    await page.getByLabel("Zadanie *").fill("Klasyfikacja");
    await page.getByLabel("Wersja (X.Y.Z) *").fill("1.0.0");
    await page.getByLabel("Dokładność (0–1)").fill("0,95");
    await page.getByRole("button", { name: "Dodaj model" }).click();

    await expect(page.getByText("Model został dodany.")).toBeVisible();
    await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
    await expect(page.locator("h2 .badge")).toHaveText("Szkic");
    await expect(page.getByText("scikit-learn")).toBeVisible();
    await expect(page.getByText("95.0%")).toBeVisible();
  });

  await test.step("historia zawiera wpis o utworzeniu", async () => {
    await expect(page.getByRole("heading", { name: "Historia zmian" })).toBeVisible();
    await expect(page.locator(".history-entry").filter({ hasText: "Model został dodany do katalogu." })).toBeVisible();
  });

  await test.step("edycja zmienia status i wersję", async () => {
    await page.getByRole("link", { name: "Edytuj" }).click();
    await expect(page.getByRole("heading", { name: "Edycja modelu" })).toBeVisible();
    await page.getByLabel("Status").selectOption("published");
    await page.getByLabel("Wersja (X.Y.Z) *").fill("1.1.0");
    await page.getByRole("button", { name: "Zapisz zmiany" }).click();

    await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
    await expect(page.locator("h2 .badge")).toHaveText("Opublikowany");
  });

  await test.step("historia pokazuje różnicę pól", async () => {
    const entry = page.locator(".history-entry").filter({ hasText: "Zmieniono" });
    await expect(entry).toContainText("Status: Szkic → Opublikowany");
    await expect(entry).toContainText("Wersja: 1.0.0 → 1.1.0");
  });

  await test.step("wyszukiwanie i filtrowanie na liście", async () => {
    await page.getByRole("link", { name: "← Wróć do listy" }).click();
    await page.getByLabel("Szukaj").fill(name);
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toBeVisible();

    await page.getByLabel("Status").selectOption("draft");
    await expect(page.getByText("Brak wyników dla wybranych filtrów.")).toBeVisible();

    await page.getByLabel("Status").selectOption("published");
    await expect(row).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`q=${name}`)); // stan listy jest w adresie URL
  });

  await test.step("usunięcie modelu po potwierdzeniu", async () => {
    await page.getByRole("link", { name }).click();
    await page.getByRole("button", { name: "Usuń" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("zostanie trwale usunięty");
    await dialog.getByRole("button", { name: "Usuń" }).click();

    await expect(page.getByText(`Model „${name}” został usunięty.`)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await page.getByLabel("Szukaj").fill(name);
    await expect(page.getByText("Brak wyników dla wybranych filtrów.")).toBeVisible();
  });
});
