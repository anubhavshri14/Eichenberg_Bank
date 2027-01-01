import { test, expect } from '../../../fixtures/base.fixture.js';
test('eb-0048-choose-document-category.spec',
    { tag: ['@Easy', '@UI', '@Document-upload', '@EB-0048'] },
    async ({ homePage, loginPage, dashboardPage, documentPage }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await homePage.onlineBankingBtn.click();
        await expect(loginPage.page).toHaveURL('/login');
        await expect(loginPage.welcomeBackHeading).toBeVisible();
        if (await loginPage.demoAccounts.getAttribute('open') === null) {
            await loginPage.demoAccounts.click();
        }
        await loginPage.userRetailPrivat.click();
        await expect(loginPage.userNameTxtBox).toHaveValue('retail.customer');
        await loginPage.signInBtn.click();
        await expect(loginPage.verifyIdentityHeading).toBeVisible();
        const otp = (await loginPage.demoCode.innerText()).trim();
        await loginPage.verificationCodeTxtBox.fill(otp);
        await expect(loginPage.verificationCodeTxtBox).toHaveValue(otp);
        await loginPage.verifyAndContinueBtn.click();
        await expect(dashboardPage.page).toHaveURL('/dashboard');
        await dashboardPage.documentsLink.click();
        await expect(documentPage.page).toHaveURL('/documents');
        await expect(documentPage.documentCentreHeading).toBeVisible();
        await expect(documentPage.documentTypeComboBox).toBeDisabled();
        await documentPage.documentCategoryComboBox.selectOption({ value: 'payments' });
        await expect(documentPage.documentCategoryComboBox).toHaveValue('payments');
        await expect(documentPage.documentTypeComboBox).toBeEnabled();
        await (documentPage.documentTypeComboBox).selectOption({ value: 'invoice' });
    }
)