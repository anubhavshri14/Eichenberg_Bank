import { test, expect } from '@playwright/test';
test('eb-0008-mask-login-password',
    { tag: ['@Easy', '@UI', '@EB-0008'] },
    async ({ page }) => {
        await page.goto('/login');
        await expect(page).toHaveURL('/login');
        await expect(page.getByRole('heading', { name: 'Welcome back.', level: 2 })).toBeVisible();
        await page.getByLabel('Password').fill('Password123!');
        await expect(page.getByLabel('Password')).toHaveValue('Password123!');
        await expect(page.getByLabel('Password')).toHaveAttribute('type','password');
    }
)