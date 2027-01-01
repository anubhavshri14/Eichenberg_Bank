import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0044-read-profile-email',
    { tag: ['@Easy', '@UI', '@Settings', '@EB-0044'] },
    async ({ homePage, loginPage, dashboardPage, settingsPage }) => {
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
        await dashboardPage.settingsLink.click();
        await expect(settingsPage.page).toHaveURL('/settings');
        await expect(settingsPage.settingsHeading).toBeVisible();
        await expect(settingsPage.demoEmail).toHaveValue('anna.mueller@example.invalid');
    }
)