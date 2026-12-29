import { test, expect } from "@playwright/test";
test('eb-0002-open-public-personal-banking', { tag: ['@Easy', '@UI', '@EB-0002'] },
    async ({ page }) => {
        await page.goto("/");
        await expect(page).toHaveURL("http://127.0.0.1:3000/");
        await page.getByRole('link', { name: 'Personal', exact: true }).click();
        await expect(page).toHaveURL("http://127.0.0.1:3000/personal");
    }
)