import { BasePage } from "../BasePage.js";
export class DashboardPage extends BasePage {
    constructor(page) {
        super(page, '/dashboard');
        this.accountsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Accounts', exact: true });
        this.transactionsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Transactions', exact: true });
        this.accountBalanceWidget = page.getByTestId('widget-balance');
        this.balanceToggleBtn = this.accountBalanceWidget.getByTestId('balance-toggle');
        this.totalBalance = this.accountBalanceWidget.getByTestId('total-balance');
        this.quickActionsWidget = page.getByTestId('widget-actions');
        this.makeAPaymentLink = this.quickActionsWidget.getByRole('link', { name: 'Make a payment' });
        this.accountStatementLink = this.quickActionsWidget.getByRole('link', { name: 'Account statements' });
    }
}