import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0037-open-deposits-tab',
    { tag: ['@Easy', '@UI', '@Financial-Products', '@EB-0037'] },
    async ({ homePage, loginPage, dashboardPage, productPage }) => {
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
        await dashboardPage.financialProductsLink.click();
        await expect(productPage.page).toHaveURL('/products');
        await expect(productPage.productHeading).toBeVisible();
        await productPage.termDepositsBtn.click();
        await expect(productPage.termDepositsBtn).toHaveAttribute('class', 'selected');
        await expect(productPage.termDepositsBtn).toHaveAttribute('aria-pressed', 'true');
        await expect(productPage.depositForm).toBeVisible();
        await expect(productPage.depositQuoteHeading).toBeVisible();

    }
)