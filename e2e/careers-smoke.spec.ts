import { expect, test } from "@playwright/test";

test("careers landing renders ExlAthena hero", async ({ page }) => {
  await page.goto("/careers");
  await expect(
    page.getByRole("heading", { name: "Build the supply chain brain" }),
  ).toBeVisible();
  await expect(page.locator(".exlc-body")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Careers at ExlAthena" }),
  ).toBeVisible();
});

test("jobs search filters by country via URL on careers page", async ({ page }) => {
  await page.goto("/careers?country=IN#opportunities");
  await expect(
    page.getByRole("heading", { name: "Roles that move the network" }),
  ).toBeVisible();
  await expect(page.getByText(/job/i).first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Knowledge Graph|Full Stack|ML Engineer|Intern/i }).first(),
  ).toBeVisible();
});
