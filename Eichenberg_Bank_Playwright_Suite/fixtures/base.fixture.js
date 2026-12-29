import { test as base, expect } from '@playwright/test';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/authentication/LoginPage';
export const test = base.extend({
    homePage: async ({ page }, use) => {
        const homePage = new HomePage(page);
        await use(homePage);
    },
    loginPage: async ({ page }, use) => {
        const loginPage = new LoginPage(page);
        await use(loginPage);
    }
});
export { expect };