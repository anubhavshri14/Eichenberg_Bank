import { BasePage } from "../BasePage.js";
export class PaymentsPage extends BasePage {
    constructor(page) {
        super(page, '/payments')
        this.paymentsPageHeading = page.getByRole('heading', { name: 'Payments', level: 1, exact: true });
    }
}