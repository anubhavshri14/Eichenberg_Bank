import { BasePage } from "../BasePage.js";
export class AccountDetailsPage extends BasePage {
    constructor(page) {
        super(page, '/accounts/acc1')
        this.accountDetailsPageHeading = page.getByRole('heading', { name: 'Everyday account', level: 1 });
        this.bookedBalanceTotalAmount = page.locator("//div[@class='balance-hero']").locator("//div[@class='total']")
        this.bookedBalanceAvailableAmount = page.locator("//div[@class='balance-bottom']").locator("//b")
        this.accountDetails = page.locator("//div[@class='dash-grid']").locator("//section[normalize-space(@class)='panel']");
        this.status = this.accountDetails.locator("//span[normalize-space(@class)='status']");
    }
}