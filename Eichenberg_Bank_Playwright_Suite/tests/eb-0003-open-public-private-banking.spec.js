import { test, expect } from '@playwright/test';
test('eb-0003-open-public-private-banking',
    { tag: ['@Easy', '@UI', '@EB-0003'] },
    async ({ page }) => {
        await page.goto("/");
        await expect(page).toHaveURL("http://127.0.0.1:3000");
        await page.getByRole('link', { name: 'Private banking', exact: true }).click();
        await expect(page).toHaveURL("/private");
        await expect(page.getByRole('heading', { name: 'Private banking', level: 1 ,exact:true})).toBeVisible();
    }
)