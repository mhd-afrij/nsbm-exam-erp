import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@nsbm.ac.lk';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin@123456!';

test.describe('Faculty Theme Switching', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/university email/i).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('TC-FAC-001: switching faculty updates CSS theme token without reload', async ({ page }) => {
    await page.getByRole('button', { name: /active faculty/i }).click();
    await page.getByRole('menuitem', { name: /FOC/i }).click();

    const primaryColor = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--faculty-primary').trim(),
    );
    expect(primaryColor.toUpperCase()).toBe('#0E7490');
  });

  test('TC-FAC-009: selected faculty theme persists across page reload', async ({ page }) => {
    await page.getByRole('button', { name: /active faculty/i }).click();
    await page.getByRole('menuitem', { name: /FOE/i }).click();
    await page.reload();

    const primaryColor = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--faculty-primary').trim(),
    );
    expect(primaryColor.toUpperCase()).toBe('#C2410C');
  });
});
