import { BasePage } from "../BasePage";
export class HomePage extends BasePage {
    constructor(page) {
        super(page, '/');
        this.logo = page.getByRole('Banner').getByRole('link', { name: 'eichenberg Bank' });
        this.helpCentreLink = page.getByRole('link', { name: 'Help centre', exact: true });
        this.onlineBankingBtn = page.getByRole('link', { name: 'Online banking', exact: true });
    }
    async clickLogo() {
        await this.logo.click();
    }
}