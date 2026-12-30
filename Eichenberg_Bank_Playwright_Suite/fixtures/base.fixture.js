import { test as base, expect } from '@playwright/test';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/authentication/LoginPage';
import { HelpPage } from '../pages/public/HelpPage';
import { DashboardPage } from '../pages/banking/DashboardPage';
import { AccountsPage } from '../pages/banking/AccountsPage';
import { TransactionsPage } from '../pages/banking/TransactionsPage'
import { Sidebar } from '../components/Sidebar';
import { PaymentsPage } from '../pages/banking/PaymentsPage.js'
export const test = base.extend({
    homePage: async ({ page }, use) => {
        const homePage = new HomePage(page);
        await use(homePage);
    },
    loginPage: async ({ page }, use) => {
        const loginPage = new LoginPage(page);
        await use(loginPage);
    },
    helpPage: async ({ page }, use) => {
        const helpPage = new HelpPage(page);
        await use(helpPage)
    },
    dashboardPage: async ({ page }, use) => {
        const dashboardPage = new DashboardPage(page);
        await use(dashboardPage)
    },
    accountsPage: async ({ page }, use) => {
        const accountsPage = new AccountsPage(page);
        await use(accountsPage)
    },
    transactionsPage: async ({ page }, use) => {
        const transactionsPage = new TransactionsPage(page);
        await use(transactionsPage)
    },
    sidebar: async ({ page }, use) => {
        const sidebar = new Sidebar(page)
        await use(sidebar)
    },
    paymentsPage: async ({ page }, use) => {
        const paymentsPage = new PaymentsPage(page)
        await use(paymentsPage)
    }
});
export { expect };