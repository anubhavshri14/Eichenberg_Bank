import { test, expect } from '@playwright/test';
test('eb-0004-open-public-business-banking',
    { tag: ['@Easy', '@UI', '@EB-0004'] },
    async ({ page }) => {
        await page.goto("/");
        await expect(page).toHaveURL("/");
        await expect(page).toHaveTitle("Eichenberg Bank | Banking without borders");
        await page.getByRole('link', { name: 'Business', exact: true, }).click();
        await expect(page).toHaveURL("/business");
        await expect(page.getByRole('heading', { name: 'Business banking', level: 1, exact: true })).toBeVisible();
    }
)