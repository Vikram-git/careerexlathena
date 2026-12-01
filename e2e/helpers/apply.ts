import path from "node:path";
import { expect, type Page } from "@playwright/test";

const RESUME = path.join(__dirname, "../fixtures/resume.pdf");

export async function fillApplyFlow(
  page: Page,
  email: string,
): Promise<void> {
  // Step 1 — resume + basics
  await page.locator('input[type="file"]').first().setInputFiles(RESUME);
  await expect(page.getByText(/resume\.pdf/i)).toBeVisible({ timeout: 20_000 });
  await page.locator('input[name="firstName"]').fill("Ada");
  await page.locator('input[name="lastName"]').fill("Lovelace");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="mobileNational"]').fill("4155552671");
  await page.locator('input[name="currentLocation"]').fill("New York, NY");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 2 — experience (fresher)
  await page.getByText("Fresher", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 3 — education
  await page.locator('input[name="highestQualification"]').fill("BSc");
  await page.getByRole("button", { name: "Add education" }).click();
  await page.getByLabel("Degree", { exact: true }).fill("BSc Computer Science");
  await page.getByLabel("Institution", { exact: true }).fill("University of London");
  await page.getByLabel("Year", { exact: true }).fill("2020");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 4 — skills
  const skillInput = page.getByPlaceholder("Type a skill and press Enter");
  await skillInput.fill("Python");
  await skillInput.press("Enter");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 5 — screening + work auth
  await page.locator('input[name="q_work_auth"]').first().check();
  await page.locator("#q_notice").selectOption("30 days");
  await page.locator('input[name="workAuthorized"]').first().check();
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 6 — documents
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 7 — preferences
  await page.locator('select[name="howDidYouHear"]').selectOption("linkedin");
  await page.getByRole("checkbox", { name: /Privacy Notice/i }).check();
  await page
    .getByRole("checkbox", { name: /impersonation warning/i })
    .check();
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 8 — review + submit
  await page.getByRole("button", { name: "Submit application" }).click();
}
