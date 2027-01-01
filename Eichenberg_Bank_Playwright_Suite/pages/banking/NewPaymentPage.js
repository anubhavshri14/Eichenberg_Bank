import { BasePage } from "../BasePage.js";
export class NewPaymentPage extends BasePage {
    constructor(page) {
        super(page, '/payments/new')
        this.newPaymentPageHeading = page.getByRole('heading', { name: 'New payment', level: 1, exact: true });
        this.beneficiaryDropDown = page.getByRole('combobox', { name: 'Beneficiary', exact: true });
        /*understand this locator */ this.beneficiaryOptions = this.beneficiaryDropDown.locator('option:not([value=""])');
        this.recipientAmountTxtBox = page.getByRole('textbox', { name: 'Recipient amount', exact: false });
        this.paymentReferenceTxtBox = page.getByRole('textbox', { name: 'Payment reference', exact: true });
        this.internationalTransferRadioBtn = page.getByRole('radio', { name: 'International transfer', exact: false });
        this.reviewPaymentBtn = page.getByTestId('review-payment');
        this.paymentSummary = page.locator("//section[@class='panel summary-panel']");
        this.transferAmount = this.paymentSummary.locator("//div[@class='transfer-amount']");
    }
}