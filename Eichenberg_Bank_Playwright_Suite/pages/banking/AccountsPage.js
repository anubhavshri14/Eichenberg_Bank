import { BasePage } from "../BasePage.js";
export class AccountsPage extends BasePage {
    constructor(page) {
        super(page, '/accounts')
        this.accountsPageHeading = page.getByRole('heading', { name: 'Your accounts', level: 1 });
        this.accountCards = page.getByTestId(/^account-acc\d+$/);//Understand this regex
    }
}