import { log } from 'node:console';
import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0017-successful-mfa-navigation',
    { tag: ['@Easy', '@UI', '@EB-0017'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await expect(homePage.logo).toBeVisible();
        await homePage.onlineBankingBtn.click();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
            await loginPage.demoAccounts.click();
        }
        await loginPage.userRetailPrivat.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer');
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        await loginPage.verificationCodeTxtBox.fill('123456');
        await loginPage.verifyAndContinueBtn.click();
        await expect(page).toHaveURL('/dashboard');
    })