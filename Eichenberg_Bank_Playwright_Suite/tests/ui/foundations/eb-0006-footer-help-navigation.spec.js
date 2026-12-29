import { test, expect } from '@playwright/test'
test('eb-0006-footer-help-navigation',
    { tag: ['@Easy', '@UI', '@EB-0006'] },
    async ({ page }) => {
        await page.goto("/");
        await expect(page).toHaveURL("/");
        await expect(page.getByRole('banner').getByRole('link', { name: 'Personal' })).toBeVisible();
        await page.getByRole('link', { name: 'Help centre', exact: true }).click();
        await expect(page).toHaveURL("/help");
        await expect(page.getByRole('heading', { name: 'Help centre', level: 1 })).toBeVisible();
    }
)