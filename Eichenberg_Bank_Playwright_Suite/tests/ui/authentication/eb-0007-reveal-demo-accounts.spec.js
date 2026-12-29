import { test, expect } from '@playwright/test'
test('eb-0007-reveal-demo-accounts',
    { tag: ['@Easy', '@UI', '@EB-0007'] },
    async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL('/');
        await expect(page).toHaveTitle('Eichenberg Bank | Banking without borders');
        await page.getByRole('link', { name: 'Open a demo account', exact: false }).click();
        await expect(page).toHaveURL('/register');
        await expect(page.getByRole('heading', { name: 'Open a demo account.', level: 2 })).toBeVisible();
        await expect(page.getByLabel('Full name')).toBeVisible();
        await expect(page.locator("//input[@id='register-name']")).toBeVisible();
        await expect(page.locator("//input[@id='register-name']")).toBeEnabled();
        await expect(page.getByLabel('Username')).toBeVisible();
        await expect(page.locator("//input[@id='register-username']")).toBeVisible();
        await expect(page.locator("//input[@id='register-username']")).toBeEnabled();
        await expect(page.getByLabel('Demo email')).toBeVisible();
        await expect(page.locator("//input[@id='register-email']")).toBeVisible();
        await expect(page.locator("//input[@id='register-email']")).toBeEnabled();
        await expect(page.getByLabel('Password (10+ characters, letter and number)')).toBeVisible();
        await expect(page.locator("//input[@id='register-password']")).toBeVisible();
        await expect(page.locator("//input[@id='register-password']")).toBeEnabled();
        await expect(page.locator("//select[@id='register-country']")).toBeVisible();
        await expect(page.locator("//select[@id='register-country']")).toBeEnabled();
        await expect(page.getByRole('checkbox', { name: /I understand this is a simulation/ })).toBeVisible();
        await expect(page.getByRole('checkbox', { name: /I understand this is a simulation/ })).toBeEnabled();
        await expect(page.getByRole('button', { name: 'Continue', exact: false })).toBeVisible();
    })