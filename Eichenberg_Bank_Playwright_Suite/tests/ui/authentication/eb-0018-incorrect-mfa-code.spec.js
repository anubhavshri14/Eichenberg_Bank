import { log } from 'node:console';
import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0018-incorrect-mfa-code',
    { tag: ['@Easy', '@UI', '@EB-0018'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await loginPage.open();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
            await loginPage.demoAccounts.click();
        }
        await loginPage.userRetailPrivat.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer');
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        await loginPage.verificationCodeTxtBox.fill('000000');
        await loginPage.verifyAndContinueBtn.click();
        await expect(loginPage.loginError).toHaveText('Invalid verification code.')
    })