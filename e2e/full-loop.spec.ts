import { test, expect } from "@playwright/test";

const BASE = "http://localhost:3000";

test.describe("Nurevo AI — full loop smoke", () => {
  test("landing page renders correctly", async ({ page }) => {
    await page.goto(BASE);
    await expect(page).toHaveTitle(/Nurevo AI/);
    await expect(page.getByText("Build influence")).toBeVisible();
    await expect(page.getByText("Continue with LinkedIn")).toBeVisible();
  });

  test("unauthenticated user is redirected from app routes", async ({ page }) => {
    for (const route of ["/compose", "/library", "/insights"]) {
      await page.goto(`${BASE}${route}`);
      await expect(page).toHaveURL(BASE + "/");
    }
  });

  test("auth providers endpoint returns linkedin", async ({ request }) => {
    const res = await request.get(`${BASE}/api/auth/providers`);
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body).toHaveProperty("linkedin");
  });

  test("generate route requires auth", async ({ request }) => {
    const res = await request.post(`${BASE}/api/generate`, {
      data: { selections: { audience: "founders", angle: "story", tone: "bold", goal: "awareness", length: "short" }, topic: "", specifics: "" },
    });
    expect(res.status()).toBe(401);
  });
});
