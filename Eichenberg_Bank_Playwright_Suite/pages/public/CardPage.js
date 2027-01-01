import { BasePage } from "../BasePage.js";
export class CardPage extends BasePage {
    constructor(page) {
        super(page, '/cards');
        this.cardsHeading = page.getByRole('heading', {
            name: 'Cards',
            exact: true
        });
        this.firstCard = page.getByTestId('card-card1');
        this.firstCardNumber = this.firstCard.locator("//div[@class='card-number']");
        this.firstCardStatus = this.firstCard.locator("//span[normalize-space(@class)='status']");
        /*Update this locator */this.firstCardControlPanel = page.locator("//div[@class='transfer-grid top-space']//section[normalize-space(@class)='panel'][1]");
        /*Update this locator */this.simulateCardPurchaseControlPanel = page.locator("//div[@class='transfer-grid top-space']//section[normalize-space(@class)='panel'][2]");
        this.merchantTxtBox = page.getByLabel('Merchant');
        this.virtualCardIssuanceHeading = page.getByRole('heading', {
            name: 'Request a virtual card',
            level: 2,
            exact: true
        });
        this.virtualCardIssuancePanel = page.locator('section').filter({
            has: this.virtualCardIssuanceHeading
        });

        this.linkedAccountComboBox =
            this.virtualCardIssuancePanel.getByRole('combobox', {
                name: 'Linked account',
                exact: true
            });
    }
}