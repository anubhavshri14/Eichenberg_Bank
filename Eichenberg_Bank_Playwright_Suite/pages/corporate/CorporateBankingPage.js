import { BasePage } from "../BasePage.js";
export class CorporateBankingPage extends BasePage {
    constructor(page) {
        super(page, '/corporate')
        this.corporateBankingPageHeading = page.getByRole('heading', { name: 'Corporate banking', level: 1, exact: true });
        this.metricGrid = page.locator("//div[@class='metric-grid']")
        this.availableBalanceLabel = this.metricGrid.locator("//span[text()='Available EUR']");
        this.recentBatches = page.getByRole('heading', { name: 'Recent batches', exact: true });
        this.prepareBatchBtn = page.getByRole('button', { name: 'Prepare batch', exact: false });
        this.newBatchTab = page.getByTestId('tab-supplier');
        this.payrollTab = page.getByTestId('tab-payroll');
        this.payrollPeriodTxtBox = page.getByLabel('Payroll period');
        this.teamTab = page.getByTestId('tab-team');
        /*learn how to use filter and has*/this.teamAccessPanel = page.locator('section')
            .filter({ has: page.getByRole('heading', { name: 'Team access', exact: true, level: 2 }) });
        this.teamAccessTable = this.teamAccessPanel.getByRole("table");
        this.supplierPaymentBatchFormHeading = page.getByRole('heading', {
            name: 'Prepare supplier payment batch',
            level: 2,
            exact: true
        });

        this.settlementAccountComboBox = page.getByRole('combobox', {
            name: 'Settlement account',
            exact: true
        });
    }
}