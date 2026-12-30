import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0019-open-account-list',
    { tag: ['@Easy', '@UI', '@Navigation', '@EB-0019'] },
    async ({ homePage, loginPage, dashboardPage,accountsPage, page }) => {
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
        const otp =  (await loginPage.demoCode.innerText()).trim();
        await loginPage.verificationCodeTxtBox.fill(otp);
        await expect(loginPage.verificationCodeTxtBox).toHaveValue(otp)
        await loginPage.verifyAndContinueBtn.click();
        await expect(dashboardPage.page).toHaveURL('/dashboard');
        await dashboardPage.accountsLink.click();
        await expect(accountsPage.page).toHaveURL('/accounts')
        await expect(accountsPage.accountCards).toHaveCount(3);
        for(const name of ['Everyday account', 'Premium savings', 'Global wallet'])
        {
            await expect(
                accountsPage.accountCards.getByRole('heading',{
                    name,
                    level:2,
                    exact:true
                })
            ).toBeVisible();
        }
    }
)