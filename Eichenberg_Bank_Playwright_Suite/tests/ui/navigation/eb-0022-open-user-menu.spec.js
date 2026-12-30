import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0022-open-user-menu',
    { tag: ['@Easy', '@UI', '@Navigation', '@EB-0022'] },
    async ({ homePage, loginPage, dashboardPage,paymentsPage,header }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await homePage.onlineBankingBtn.click();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
            await loginPage.demoAccounts.click();
        }
        await loginPage.userRetailPrivat.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer')
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        await expect(loginPage.demoCode).toHaveText('123456');
        const otp = (await loginPage.demoCode.innerText()).trim();
        await loginPage.verificationCodeTxtBox.fill(otp);
        await expect(loginPage.verificationCodeTxtBox).toHaveValue(otp)
        await loginPage.verifyAndContinueBtn.click();
        await expect(dashboardPage.page).toHaveURL('/dashboard');
        await expect(header.profileName).toHaveText('Anna Müller');
        await header.userMenu.click()
        expect(await header.getProfileName()).toBe('Anna Müller');//understand how to call a function properly.
    }
)