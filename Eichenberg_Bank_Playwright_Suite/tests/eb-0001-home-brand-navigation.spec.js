import { test, expect } from '@playwright/test';
test('eb-0001-home-brand-navigation', { tag: ['@Easy', '@UIEvent', '@EB-0001'] },
    async ({ page }) => {
        await page.goto('http://127.0.0.1:3000/');
        await expect(page).toHaveURL('http://127.0.0.1:3000/');
        await page.getByRole('banner').getByRole('link', { name: 'eichenberg' }).click();
        await expect(page).toHaveURL('http://127.0.0.1:3000/');
        //await page.locator("//header//span[@class='brand-word']").click();
        await page.waitForTimeout(2000

        )

    }
)