import { test, expect } from "@playwright/test";
test('eb-0005-open-public-currency-converter',
    { tag: ['@Easy', '@UI', '@EB-0005'] },
    async ({ page }) => {
        await page.goto("/");
        await expect(page).toHaveURL("/");
        await expect(page).toHaveTitle("Eichenberg Bank | Banking without borders");
        await page.getByRole('link', { name: 'Currency converter', exact: false }).click();
        await expect(page).toHaveURL("/currency");
        await expect(page.getByRole('heading', { name: 'Currency converter', level: 1, exact: true })).toBeVisible();
        await expect(page.getByLabel('Amount in EUR')).toBeVisible();
        await expect(page.getByLabel('Convert to')).toBeVisible();
    }
)