import { test, expect } from '../../../fixtures/base.fixture.js'
test('eb-0013-incorrect-password-message',
    { tag: ['@Easy', '@UI', '@Authentication', '@EB-0013'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await expect(homePage.logo).toBeVisible();
        await loginPage.open();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        await loginPage.userNameTxtBox.fill('retail.customer');
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer');
        await loginPage.passwordTxtBox.fill('Password');
        await expect(loginPage.passwordTxtBox).toHaveValue('Password');
        await loginPage.signInBtn.click();
        await expect(loginPage.loginError).toBeVisible();
        await expect(loginPage.loginError).toHaveText('Invalid username or password.');
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.userNameTxtBox).toBeVisible();
    }
)