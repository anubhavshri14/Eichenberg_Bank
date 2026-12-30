import { BasePage } from "../BasePage.js";
export class DashboardPage extends BasePage {
    constructor(page) {
        super(page, '/dashboard');
        this.accountsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Accounts', exact: true });
        this.transactionsLink = page.getByRole('navigation')
            .getByRole('link', { name: 'Transactions', exact: true });
    }
}