import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0016-mfa-field-accepts-six-digits',
    { tag: ['@Easy', '@UI', '@EB-0016'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/')
        await expect(homePage.logo).toBeVisible();
        await homePage.onlineBankingBtn.click();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
           await loginPage.demoAccounts.click();
        }
        await expect(loginPage.demoAccounts).toHaveAttribute('open')
        await loginPage.userRetailPrivat.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer');
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        await expect(loginPage.demoCode).toBeVisible();
        await loginPage.verificationCodeTxtBox.fill('123456');
        await expect(loginPage.verificationCodeTxtBox).toHaveValue('123456')
    }
)