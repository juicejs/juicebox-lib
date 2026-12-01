import {articlesDictionary} from './articles_dictionary';

const LANGUAGES = ['en_GB', 'de_DE', 'hr_HR', 'da_DK', 'sv_SE', 'fi_FI'];

describe('articlesDictionary', () => {
  it('has the words the old screens wrote as they are in English in every language', () => {
    const asWritten: Record<string, string> = {
      hardticket: 'Hardticket',
      channel_column: 'Channel',
      status: 'Status',
      public_column: 'Public',
      sap_id: 'SAP-ID',
      price_term_placeholder: 'Term',
      price_net_placeholder: 'Net',
      price_gross_placeholder: 'gross',
      stock_quantity_placeholder: 'Quantity',
      date_cancel: 'Cancel',
      date_add: 'Add',
      description_placeholder: 'Enter text here...',
      name_filter: 'Name',
      redirect_title_placeholder: 'Title',
      image_was_added: 'Image was added',
    };
    for (const [key, text] of Object.entries(asWritten)) {
      for (const language of LANGUAGES) {
        expect(`${key} ${language}: ${articlesDictionary[key]?.[language]}`).toBe(`${key} ${language}: ${text}`);
      }
    }
  });
});
