import { BasePage } from "../BasePage.js";
export class NewPaymentPage extends BasePage {
    constructor(page) {
        super(page, '/payments/new')
        this.newPaymentPageHeading = page.getByRole('heading', { name: 'New payment', level: 1, exact: true });
        this.beneficiaryDropDown = page.getByRole('combobox',{name:'Beneficiary',exact:true});
        this.recipientAmountTxtBox = page.getByRole('textbox',{name:'Recipient amount',exact:false});
        this.paymentReferenceTxtBox = page.getByRole('textbox',{name:'Payment reference',exact:true});
    
    }
}