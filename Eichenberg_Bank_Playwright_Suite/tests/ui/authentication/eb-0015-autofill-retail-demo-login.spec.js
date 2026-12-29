import { test, expect } from '@playwright/test';
test('eb-0015-reveal-demo-accounts',
    { tag: ['@Easy', '@UI', '@EB-0015'] },
    async ({ page }) => {
        await page.goto('/login');
        await expect(page).toHaveURL('/login');
        if (await page.locator("//details").getAttribute('open') === null) {
            await page.locator("//details/summary").click();
        }
        await expect(page.getByRole('button', { name: 'Retail / Privat' })).toBeVisible();
    })