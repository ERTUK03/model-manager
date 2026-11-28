import { expect, type Page } from "@playwright/test";

export async function loginUi(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByRole("heading", { name: "Modele", level: 2 })).toBeVisible();
}

export async function logoutUi(page: Page) {
  await page.getByRole("button", { name: "Wyloguj" }).click();
  await expect(page.getByRole("heading", { name: "Logowanie" })).toBeVisible();
}
