export class Header {
    constructor(page) {
        this.page = page;
        this.header = page.getByRole('banner');
        this.menuBtn = this.header.getByRole('button', { name: 'Open menu', exact: true });
        this.languageDropDown = this.header.getByRole('combobox', { name: 'Language', exact: true });
        this.messageIconLink = this.header.getByRole('link', { name: 'Messages', exact: true });
        this.userMenu = this.header.getByTestId('user-menu');
        this.profileName = this.header.locator("//span[@class='profile-name']");
        this.bankingType = this.header.locator("//div[@class='breadcrumbs']//span[@class='portal-type']");
        this.currentPage = this.header.locator("//div[@class='breadcrumbs']//b");
    }
    async getProfileName()
    {
        return (await this.profileName.innerText()).trim();
    }
}