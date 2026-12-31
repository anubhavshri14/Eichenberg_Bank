import { BasePage } from "../BasePage.js";

export class ProductPage extends BasePage {
    constructor(page) {
        super(page, '/products');

        this.productHeading = page.getByRole('heading', {
            name: 'Financial products',
            level: 1,
            exact: true
        });

        this.savingsGoalsBtn = page.getByRole('button', {
            name: 'Savings goals',
            exact: true
        });

        this.termDepositsBtn = page.getByRole('button', {
            name: 'Term deposits',
            exact: true
        });
        this.loansBtn = page.getByRole('button',{name:'Loans',exact:true});
        this.loanAmountTxtBox = page.getByLabel('Loan amount (EUR)');
        this.loanAmountSlider = page.getByRole('slider',{name:'Adjust loan amount',exact:true});
        this.termComboBox = page.getByRole('combobox',{name:'Term',exact:true});
        this.adjustRepaymentPeriodSlider = page.getByRole('slider',{name:'Adjust repayment period',exact:true});
        this.depositQuoteHeading = page.getByRole('heading', {
            name: 'Your deposit quote',
            level: 2,
            exact: true
        });

        this.depositForm = page.locator('form').filter({
            has: page.getByTestId('quote-deposit')
        });
    }
}