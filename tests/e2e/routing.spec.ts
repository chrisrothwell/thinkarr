/**
 * Routing / redirect tests — no browser session required.
 *
 * By the time these tests run, global-setup has already created the admin
 * user and configured the app.  The browser here starts with no cookies so
 * it behaves like an unauthenticated visitor.
 */

import { test, expect } from "@playwright/test";
import { ADMIN_AUTH_FILE } from "./global-setup";

test.describe("legacy channel-link view", () => {
  // Old links explain retirement without starting an unsigned OAuth flow.
  test.use({ storageState: ADMIN_AUTH_FILE });
  test("a legacy channel link explains the companion-only linking flow", async ({ page }) => {
    await page.goto("/mcp/link");
    await expect(page.getByRole("heading", { name: "This linking method has been retired" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Connect with Plex", exact: true })).toHaveCount(0);
  });
});

test.describe("stale session redirect", () => {
  test("/chat redirects to /login when session cookie is invalid", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "thinkarr_session",
        value: "00000000-0000-0000-0000-000000000000",
        domain: "localhost",
        path: "/",
      },
    ]);
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
  });

  test("/settings redirects to /login when session cookie is invalid", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "thinkarr_session",
        value: "00000000-0000-0000-0000-000000000000",
        domain: "localhost",
        path: "/",
      },
    ]);
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
  });
});

test.describe("root redirect — post-setup", () => {
  for (const path of ["/", "/sitemap.xml"]) {
    test(`${path} declares a content type on the unauthenticated redirect response`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(new URL(response.headers()["location"], response.url()).pathname).toBe("/login");
      expect(response.headers()["content-type"]).toBe("text/plain; charset=utf-8");
      expect(await response.text()).toContain("/login");
    });
  }

  test("/ redirects unauthenticated visitors to /login", async ({ page }) => {
    // Root page redirects to /chat when users exist, but the auth middleware
    // then redirects unauthenticated visitors to /login.
    const res = await page.goto("/");
    expect(res?.url()).toContain("/login");
  });

  test("/setup is inaccessible after first admin has registered", async ({ page }) => {
    // /setup is a client-rendered page so it doesn't 404, but it should show
    // the Plex login button (setup = just the admin registration page).
    await page.goto("/setup");
    await expect(page.getByRole("button", { name: /login with plex/i })).toBeVisible();
  });

  test("/login renders the sign-in card", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Thinkarr")).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in with plex/i })).toBeVisible();
  });
});
