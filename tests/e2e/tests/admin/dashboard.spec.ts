import { test, expect } from '@playwright/test';

// Requires: admin app running (pnpm --filter @petlanka/admin dev)

test.describe('Admin app', () => {
  test('login page loads when signed out', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Petlanka Admin/);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  });
});
