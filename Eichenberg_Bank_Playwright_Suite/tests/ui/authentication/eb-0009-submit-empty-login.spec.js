import { test, expect } from '@playwright/test';
test('eb-0009-submit-empty-login',
    { tag: ['@Easy', '@UI', '@EB-0009'] },
    async ({ page }) => {
        await page.goto('/login');
        await expect(page).toHaveURL('/login');
        await expect(page.getByRole('heading', { name: 'Welcome back.', level: 2 })).toBeVisible();
        await page.getByRole('button', { name: 'Sign in', exact: false }).click();
        await expect(page.getByLabel('Username')).toBeFocused();
        const isValid = await page.getByLabel('Username').evaluate(element=>element.validity.valid);
        expect(isValid).toBe(false)
    }
)