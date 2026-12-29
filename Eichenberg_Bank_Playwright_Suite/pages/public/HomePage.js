import { BasePage } from "../BasePage";
export class HomePage extends BasePage {
    constructor(page) {
        super(page, '/');
        this.logo = page.getByRole('Banner').getByRole('link', { name: 'eichenberg Bank' });
    }
    async clickLogo() {
        await this.logo.click();
    }
}