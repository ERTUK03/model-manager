import { expect, test } from "@playwright/test";
import { ADMIN } from "../support/env";
import { unique } from "../support/api";
import { loginUi, logoutUi } from "../support/ui";

test.describe("Logowanie i rejestracja (interfejs)", () => {
  test("niezalogowany użytkownik jest przekierowany na stronę logowania", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Logowanie" })).toBeVisible();
  });

  test("formularz logowania waliduje pola przed wysłaniem", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Zaloguj się" }).click();
    await expect(page.getByText("E-mail jest wymagany")).toBeVisible();
    await expect(page.getByText("Hasło jest wymagane")).toBeVisible();
  });

  test("błędne dane logowania pokazują komunikat z serwera", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Hasło", { exact: true }).fill("Zle123456");
    await page.getByRole("button", { name: "Zaloguj się" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Nieprawidłowy e-mail lub hasło" })).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("formularz rejestracji waliduje hasło i jego powtórzenie", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("E-mail").fill("to-nie-email");
    await page.getByLabel("Hasło", { exact: true }).fill("krotkie");
    await page.getByLabel("Powtórz hasło").fill("inne");
    await page.getByRole("button", { name: "Utwórz konto" }).click();
    await expect(page.getByText("Podaj poprawny adres e-mail")).toBeVisible();
    await expect(page.getByText("Hasło musi mieć co najmniej 8 znaków, w tym literę i cyfrę")).toBeVisible();
    await expect(page.getByText("Hasła muszą być takie same")).toBeVisible();
  });

  test("rejestracja zakłada konto, loguje użytkownika i pozwala się wylogować", async ({ page }) => {
    const email = `${unique("rejestracja-ui")}@example.com`;
    await page.goto("/register");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Hasło", { exact: true }).fill("Haslo1234");
    await page.getByLabel("Powtórz hasło").fill("Haslo1234");
    await page.getByRole("button", { name: "Utwórz konto" }).click();

    await expect(page.getByRole("heading", { name: "Modele", level: 2 })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.locator(".role-badge")).toHaveText("Użytkownik");

    await logoutUi(page);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("rejestracja na zajęty adres pokazuje błąd przy polu e-mail", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Hasło", { exact: true }).fill("Haslo1234");
    await page.getByLabel("Powtórz hasło").fill("Haslo1234");
    await page.getByRole("button", { name: "Utwórz konto" }).click();
    await expect(page.getByText("Konto z tym adresem e-mail już istnieje")).toBeVisible();
  });

  test("sesja przetrwa odświeżenie strony", async ({ page }) => {
    await loginUi(page, ADMIN.email, ADMIN.password);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Modele", level: 2 })).toBeVisible();
    await expect(page.locator(".role-badge")).toHaveText("Administrator");
  });
});
