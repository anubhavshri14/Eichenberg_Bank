import { BasePage } from "../BasePage.js";

export class SettingsPage extends BasePage {
    constructor(page) {
        super(page, '/settings');

        this.settingsHeading = page.getByRole('heading', {
            name: 'Settings',
            level: 1,
            exact: true
        });
        this.displayNameTxtBox = page.getByLabel('Display name');
        this.demoEmail = page.getByLabel('Demo email');
    }
}