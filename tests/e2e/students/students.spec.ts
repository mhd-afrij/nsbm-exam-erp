import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@nsbm.ac.lk';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin@123456!';

test.describe('Students & Settings Smoke', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/university email/i).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('navigates to Students directory', async ({ page }) => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^students$/i }).click();
    await expect(page).toHaveURL(/\/students/);
  });

  test('navigates to Enterprise Settings Centre', async ({ page }) => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^settings$/i }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole('heading', { name: /settings & configuration/i })).toBeVisible();
  });
});
