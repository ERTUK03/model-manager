import { expect, test } from "@playwright/test";

test("stopka pokazuje wersję aplikacji", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Wersja: e2e")).toBeVisible();
});
