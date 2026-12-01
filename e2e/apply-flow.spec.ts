import { expect, test } from "@playwright/test";
import { fillApplyFlow } from "./helpers/apply";

test.describe.configure({ mode: "serial" });

const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

const JOB_SLUG = "knowledge-graph-engineer-chennai";
const JOB_TITLE = "Knowledge Graph Engineer";

test("search → filter → apply with upload → duplicate blocked → push opt-in UI", async ({
  page,
}) => {
  await page.goto("/careers#opportunities");
  await expect(
    page.getByRole("heading", { name: "Roles that move the network" }),
  ).toBeVisible();
  await page.getByPlaceholder(/skill|title|keyword/i).fill("knowledge graph");
  await page.getByRole("button", { name: /search/i }).click();
  await expect(page.getByText(new RegExp(JOB_TITLE, "i")).first()).toBeVisible();

  await page.goto("/careers?country=IN&department=Platform%20Engineering#opportunities");
  await expect(page.getByText(new RegExp(JOB_TITLE, "i")).first()).toBeVisible();

  await page.goto(`/careers/jobs/${JOB_SLUG}/apply`, {
    waitUntil: "networkidle",
  });
  await expect(page.getByText("Loading application…")).toHaveCount(0, {
    timeout: 30_000,
  });
  await expect(
    page.getByRole("heading", { name: new RegExp(`Apply for ${JOB_TITLE}`, "i") }),
  ).toBeVisible({ timeout: 30_000 });

  const email = uniqueEmail();
  await fillApplyFlow(page, email);

  await expect(page).toHaveURL(/\/apply\/success/, { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: /Application submitted/i }),
  ).toBeVisible();
  await expect(page.getByText(/Application ID:/i)).toBeVisible();

  await page.getByRole("button", { name: /Get application status alerts/i }).click();
  await expect(
    page.getByRole("button", { name: /Allow notifications/i }),
  ).toBeVisible();

  await page.goto(`/careers/jobs/${JOB_SLUG}/apply`, {
    waitUntil: "networkidle",
  });
  await expect(page.getByText("Loading application…")).toHaveCount(0, {
    timeout: 30_000,
  });
  await fillApplyFlow(page, email);
  await expect(page.getByText(/already applied/i)).toBeVisible({
    timeout: 20_000,
  });
});

test("job alerts page never prompts on load", async ({ page }) => {
  await page.goto("/careers/alerts");
  await expect(
    page.getByRole("heading", { name: /Job alerts/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Enable push alerts/i }),
  ).toHaveCount(0);
});
