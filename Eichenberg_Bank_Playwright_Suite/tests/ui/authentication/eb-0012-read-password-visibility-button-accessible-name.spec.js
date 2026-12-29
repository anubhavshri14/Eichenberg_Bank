import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0012-read-password-visibility-button-accessible-name',
    { tag: ['@Easy', '@UI', '@Authentication', '@EB-0012'] },
    async ({ homePage, loginPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/')
        await loginPage.open();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        await expect(loginPage.showButton).toHaveAccessibleName('Show');
        await loginPage.showButton.click();
        await expect(loginPage.hideButton).toHaveAccessibleName('Hide');
    }
)