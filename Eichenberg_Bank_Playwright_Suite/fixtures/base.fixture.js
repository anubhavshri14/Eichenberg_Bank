import { test as base, expect } from '@playwright/test';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/authentication/LoginPage';
import { HelpPage } from '../pages/public/HelpPage';
import { DashboardPage } from '../pages/banking/DashboardPage';
import { AccountsPage } from '../pages/banking/AccountsPage';
import { TransactionsPage } from '../pages/banking/TransactionsPage';
import { PaymentsPage } from '../pages/banking/PaymentsPage';
import { NewPaymentPage } from '../pages/banking/NewPaymentPage';
import { AccountDetailsPage } from '../pages/banking/AccountDetailsPage';
import { DocumentPage } from '../pages/public/DocumentPage';
import { CardPage } from '../pages/public/CardPage';
import { ProductPage } from '../pages/public/ProductPage';
import { CorporateBankingPage } from '../pages/corporate/CorporateBankingPage';
import { SettingsPage } from '../pages/public/SettingsPage';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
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
    paymentsPage: async ({ page }, use) => {
        const paymentsPage = new PaymentsPage(page)
        await use(paymentsPage)
    },
    accountDetailsPage: async ({ page }, use) => {
        const accountDetailsPage = new AccountDetailsPage(page)
        await use(accountDetailsPage)
    },
    newPaymentPage: async ({ page }, use) => {
        const newPaymentPage = new NewPaymentPage(page)
        await use(newPaymentPage)
    },
    documentPage: async ({ page }, use) => {
        const documentPage = new DocumentPage(page)
        await use(documentPage)
    },
    cardPage: async ({ page }, use) => {
        const cardPage = new CardPage(page)
        await use(cardPage)
    },
    productPage: async ({ page }, use) => {
        const productPage = new ProductPage(page)
        await use(productPage)
    },
    corporateBankingPage: async ({ page }, use) => {
        const corporateBankingPage = new CorporateBankingPage(page)
        await use(corporateBankingPage)
    },
    settingsPage: async ({ page }, use) => {
        const settingsPage = new SettingsPage(page)
        await use(settingsPage)
    },
    sidebar: async ({ page }, use) => {
        const sidebar = new Sidebar(page)
        await use(sidebar)
    },
    header: async ({ page }, use) => {
        const header = new Header(page)
        await use(header)
    }

});
export { expect };