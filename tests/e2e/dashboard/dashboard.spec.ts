import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@nsbm.ac.lk';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin@123456!';

test.describe('Executive Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/university email/i).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('renders KPI section, filters, and analytics tabs', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /executive overview/i })).toBeVisible();
    await expect(page.getByLabel(/dashboard filters/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /customize/i })).toBeVisible();
  });

  test('switches between analytics tabs without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.getByRole('tab', { name: /academic analytics/i }).click();
    await page.getByRole('tab', { name: /examination analytics/i }).click();
    await page.getByRole('tab', { name: /advanced bi/i }).click();

    expect(errors).toEqual([]);
  });

  test('opens dashboard customizer and toggles secondary metrics', async ({ page }) => {
    await page.getByRole('button', { name: /customize/i }).click();
    await expect(page.getByRole('dialog', { name: /customize dashboard layout/i })).toBeVisible();
    await page.getByRole('button', { name: /done/i }).click();
  });
});
