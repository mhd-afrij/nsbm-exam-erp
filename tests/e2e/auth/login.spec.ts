import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@nsbm.ac.lk';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin@123456!';

test.describe('Authentication', () => {
  test('TC-AUTH-001: valid admin login redirects to dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/university email/i).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /executive overview/i })).toBeVisible();
  });

  test('TC-AUTH-002: invalid password displays error banner', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/university email/i).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill('WrongPassword!123');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('alert')).toBeVisible();
  });

  test('TC-AUTH-004: missing credentials keep user on login page', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
