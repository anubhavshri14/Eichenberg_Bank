import { test, expect } from '@playwright/test';
test('eb-0010-scope-public-navigation-versus-footer',
    { tag: ['@Easy', '@UI', '@EB-0010'] },
    async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL('/');
        await expect(page.getByRole('banner').getByRole('link', { name: 'eichenberg Bank' })).toBeVisible();
        await expect(page.getByRole('banner').getByRole('link', { name: 'eichenberg Bank' })).toHaveCount(1);
        await expect(page.getByRole('contentinfo').getByRole('link', { name: 'eichenberg Bank' })).toBeVisible();
        await expect(page.getByRole('contentinfo').getByRole('link', { name: 'eichenberg Bank' })).toHaveCount(1);
    }
)