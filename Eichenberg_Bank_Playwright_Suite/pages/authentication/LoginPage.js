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
        this.demoCode = page.getByTestId('demo-otp');
        this.verifyIdentityHeading = page.getByRole('heading',{name:'Verify your identity.',level:2})
        this.verificationCodeTxtBox = page.getByLabel("Verification code");
        this.loginError = page.getByRole('alert')
        this.demoAccounts = page.locator("//details[@class='demo-details']");
        this.userRetailPrivat = page.getByRole("button", { name: 'Retail / Privat' });
        this.userBusinessOwner = page.getByRole("button", { name: 'Business · Owner' });
        this.verifyAndContinueBtn = page.getByRole('button',{name:'Verify and continue',exact:false});
    }

}