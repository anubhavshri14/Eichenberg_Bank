import { BasePage } from "../BasePage.js";
export class LoginPage extends BasePage {
    constructor(page) {
        super(page, '/login');
        this.welcomeBackHeading = page.getByRole('heading', { name: 'Welcome back.', level: 2 })
        this.userNameLabel = page.locator("//label[normalize-space()='Username']")
        this.userNameTxtBox = page.getByLabel('Username');
        this.passwordTxtBox = page.getByLabel('Password');
        this.showButton = page.locator("//div[@class='password-wrap']").getByRole('button');
        this.hideButton = page.locator("//div[@class='password-wrap']").getByRole('button');
        this.signInBtn = page.getByRole('button', { name: 'Sign in', exact: false });
    }

}