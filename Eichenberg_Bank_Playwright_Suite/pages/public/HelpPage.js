import { BasePage } from "../BasePage.js";

export class HelpPage extends BasePage {
    constructor(page) {
        super(page, '/help');

        this.helpCentreHeading = page.getByRole('heading', {
            name: 'Help centre',
            exact: true
        });

        this.faqItems = page.locator("//div[@class='faq']/details");

        this.firstFAQDetails = this.faqItems.first();
        this.firstFAQQuestion = this.firstFAQDetails.locator("//summary");
        this.firstFAQAnswer = this.firstFAQDetails.locator("//p");

        this.secondFAQDetails = this.faqItems.nth(1);
        this.secondFAQQuestion = this.secondFAQDetails.locator("//summary");
        this.secondFAQAnswer = this.secondFAQDetails.locator("//p");

        this.thirdFAQDetails = this.faqItems.nth(2);
        this.thirdFAQQuestion = this.thirdFAQDetails.locator("//summary");
        this.thirdFAQAnswer = this.thirdFAQDetails.locator("//p");
    }
}