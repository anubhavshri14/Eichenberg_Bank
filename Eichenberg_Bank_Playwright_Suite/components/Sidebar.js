export class Sidebar {
    constructor(page) {
        this.page = page;
        this.navigation = page.getByRole('navigation', { name: 'Banking navigation' });
        this.menuItems = this.navigation.getByRole('link');
    }
    getMenuItem(name) {
        return this.navigation.getByRole('link', { name, exact: true });
    }
    async navigateTo(name) {
        await this.getMenuItem(name).click();
    }
    async getAllMenuItems() {
        return await this.menuItems.allTextContents();
    }
}