import { BasePage } from "../BasePage.js";
export class DocumentPage extends BasePage {
    constructor(page) {
        super(page, '/documents');
        this.documentCentreHeading = page.getByRole('heading', {
            name: 'Document centre',
            exact: true
        });
        this.documentCategoryComboBox = page.getByRole('combobox', {
            name: 'Document category',
            exact: true
        });
        this.documentTypeComboBox = page.getByRole('combobox', {
            name: 'Document type',
            exact: true
        });
    }
}