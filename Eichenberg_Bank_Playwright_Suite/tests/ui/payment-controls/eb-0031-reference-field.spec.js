import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0031-reference-field',
    { tag: ['@Easy', '@UI', '@Payment-Controls', '@EB-0031'] },
    async ({ homePage, loginPage, dashboardPage, newPaymentPage }) => {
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
        await dashboardPage.makeAPaymentLink.click();
        await expect(newPaymentPage.page).toHaveURL('/payments/new');
        await expect(newPaymentPage.newPaymentPageHeading).toBeVisible();
        await newPaymentPage.paymentReferenceTxtBox.fill('EB-QA-0008-REF');
        await expect(newPaymentPage.paymentReferenceTxtBox).toHaveValue('EB-QA-0008-REF')
    }
)