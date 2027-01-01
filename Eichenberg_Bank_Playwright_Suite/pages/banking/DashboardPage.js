import { BasePage } from "../BasePage.js";
export class DashboardPage extends BasePage {
    constructor(page) {
        super(page, '/dashboard');
        this.accountsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Accounts', exact: true });
        this.transactionsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Transactions', exact: true });
        this.documentsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Documents', exact: true });
        this.cardsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Cards', exact: true });
        this.financialProductsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Financial products', exact: true });
        this.corporateBankingLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Corporate banking', exact: true });
            this.settingsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Settings', exact: true });
        this.accountBalanceWidget = page.getByTestId('widget-balance');
        this.balanceToggleBtn = this.accountBalanceWidget.getByTestId('balance-toggle');
        this.totalBalance = this.accountBalanceWidget.getByTestId('total-balance');
        this.quickActionsWidget = page.getByTestId('widget-actions');
        this.makeAPaymentLink = this.quickActionsWidget.getByRole('link', { name: 'Make a payment' });
        this.accountStatementLink = this.quickActionsWidget.getByRole('link', { name: 'Account statements' });
    }
}