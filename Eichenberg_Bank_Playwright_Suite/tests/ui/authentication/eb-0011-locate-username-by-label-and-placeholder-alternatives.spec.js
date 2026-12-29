import { test, expect } from '../../../fixtures/base.fixture'
test('eb-0011-locate-username-by-label-and-placeholder-alternatives',
    { tag: ['@Easy', '@UI', '@Authentication', '@EB-0011'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await loginPage.open()
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        await expect(loginPage.userNameTxtBox).toBeVisible();
        await expect(loginPage.userNameTxtBox).toHaveCount(1);
        await expect(loginPage.userNameLabel).toHaveAttribute('for','username');
        await expect(loginPage.userNameTxtBox).toHaveAttribute('id','username');
    }
)