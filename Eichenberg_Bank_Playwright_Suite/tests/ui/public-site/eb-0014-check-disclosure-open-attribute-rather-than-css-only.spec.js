import { test, expect } from '../../../fixtures/base.fixture.js'
test('eb-0014-check-disclosure-open-attribute-rather-than-css-only',
    { tag: ['@Easy', '@UI', '@Public-Site', '@EB-0014'] },
    async ({ homePage, helpPage, page }) => {
        await homePage.open();
        await expect(homePage.page).toHaveURL('/');
        await expect(homePage.logo).toBeVisible();
        await homePage.helpCentreLink.click();
        await expect(helpPage.page).toHaveURL('/help');
        await expect(helpPage.helpCentreHeading).toBeVisible();
        await helpPage.firstFAQQuestion.click();
        await expect(await helpPage.firstFAQDetails.getAttribute('open')).not.toBeNull();
        await expect(helpPage.firstFAQQuestion).toBeVisible();
        await expect(helpPage.firstFAQQuestion).toContainText("How do I access the demo?")
        await expect(helpPage.firstFAQAnswer).toBeVisible();
        await expect(helpPage.firstFAQAnswer).toContainText("Open online banking and expand Demo accounts. Select a synthetic account and complete simulated MFA.");
        await helpPage.firstFAQQuestion.click();
        await expect(await helpPage.firstFAQDetails.getAttribute('open')).toBeNull();
        await expect(helpPage.firstFAQQuestion).toBeVisible();
        await expect(helpPage.firstFAQAnswer).not.toBeVisible();
    }
)