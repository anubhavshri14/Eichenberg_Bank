import { BasePage } from "../BasePage.js";
export class TransactionsPage extends BasePage {
    constructor(page) {
        super(page, '/transactions')
        this.transactionsPageHeading = page.getByRole('heading', { name: 'Transactions', level: 1 });
        this.transactionsTable = page.getByRole('table').and(page.getByTestId('transactions-table'))
    }
}