import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0042-team-tab',
    { tag: ['@Easy', '@UI', '@Corporate', '@EB-0042'] },
    async ({ homePage, loginPage, dashboardPage, corporateBankingPage }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await homePage.onlineBankingBtn.click();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
            await loginPage.demoAccounts.click();
        }
        await loginPage.userBusinessOwner.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('business.customer');
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        const otp = (await loginPage.demoCode.innerText()).trim();
        await loginPage.verificationCodeTxtBox.fill(otp);
        await expect(loginPage.verificationCodeTxtBox).toHaveValue(otp);
        await loginPage.verifyAndContinueBtn.click();
        await expect(dashboardPage.page).toHaveURL('/dashboard');
        await dashboardPage.corporateBankingLink.click();
        await expect(corporateBankingPage.page).toHaveURL('/corporate');
        await expect(corporateBankingPage.corporateBankingPageHeading).toBeVisible();
        await corporateBankingPage.teamTab.click();
        await expect(corporateBankingPage.teamTab).toHaveAttribute('aria-pressed', 'true');
        await expect(corporateBankingPage.teamAccessTable).toBeVisible();
    }
)