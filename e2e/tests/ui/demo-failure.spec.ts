import { expect, test } from "@playwright/test";

// Celowo nieudany test, który służy do pokazania materiałów z błędu (zrzut ekranu, wideo, ślad).
// Uruchamia się tylko po ustawieniu E2E_DEMO_FAILURE=1 (w CI: ręczne uruchomienie workflow z opcją demo_failure).
test.skip(!process.env.E2E_DEMO_FAILURE, "test demonstracyjny, włącz zmienną E2E_DEMO_FAILURE=1");

test("DEMO: celowy błąd generujący zrzut ekranu, nagranie i ślad", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Ten nagłówek nie istnieje" })).toBeVisible({ timeout: 2_000 });
});
