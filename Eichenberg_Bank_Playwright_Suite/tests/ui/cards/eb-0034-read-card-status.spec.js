import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0034-read-card-status',
    { tag: ['@Easy', '@UI', '@Cards', '@EB-0034'] },
    async ({ homePage, loginPage, dashboardPage, cardPage }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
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
        const otp = (await loginPage.demoCode.innerText()).trim();
        await loginPage.verificationCodeTxtBox.fill(otp);
        await expect(loginPage.verificationCodeTxtBox).toHaveValue(otp);
        await loginPage.verifyAndContinueBtn.click();
        await expect(dashboardPage.page).toHaveURL('/dashboard');
        await dashboardPage.cardsLink.click();
        await expect(cardPage.page).toHaveURL('/cards');
        await expect(cardPage.cardsHeading).toBeVisible();
        let firstCardStatus = (await cardPage.firstCardStatus.innerText()).trim();
        await expect(firstCardStatus).toMatch('Active');
    }
)