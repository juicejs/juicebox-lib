import {AmgDownloadDetails} from './amg-contents.service';

/** The four contents with a download */
export type AmgContentKey = 'top' | 'bottom' | 'additional_top' | 'additional_bottom';
/** The five forms: the contents and the banner */
export type AmgFormKey = AmgContentKey | 'banner';

/** One form of the page: its heading, its fields and its notices, all as the old page named them */
export interface AmgForm {
  key: AmgFormKey;
  /** The offer's attribute that keeps it */
  attribute: string;
  heading: string;
  fields: readonly string[];
  saved: string;
  /** The upload's error; the banner has no download */
  uploadError?: string;
}

const CONTENT_FIELDS = ['title', 'headline', 'subline', 'content'] as const;

/** The forms in the page's order: two to a row, the banner last */
export const AMG_FORMS: readonly AmgForm[] = [
  {key: 'top', attribute: 'top_content', heading: 'amg_top_content', fields: CONTENT_FIELDS,
    saved: 'top_content_saved', uploadError: 'top_content_upload_error'},
  {key: 'bottom', attribute: 'bottom_content', heading: 'amg_bottom_content', fields: CONTENT_FIELDS,
    saved: 'bottom_content_saved', uploadError: 'bottom_content_upload_error'},
  {key: 'additional_top', attribute: 'additional_top_content', heading: 'amg_additional_top_content', fields: CONTENT_FIELDS,
    saved: 'additional_top_content_saved', uploadError: 'additional_top_content_upload_error'},
  {key: 'additional_bottom', attribute: 'additional_bottom_content', heading: 'amg_additional_bottom_content', fields: CONTENT_FIELDS,
    saved: 'additional_bottom_content_saved', uploadError: 'additional_bottom_content_upload_error'},
  {key: 'banner', attribute: 'banner_content', heading: 'amg_banner_content', fields: ['title', 'text'], saved: 'banner_content_saved'},
];

/** The files a download may be */
export const DOWNLOAD_TYPES = '.png, .jpg, .jpeg, .svg, .pdf';

/** How the old page stored a download: as a PDF of the media type `standard:pdf`, under the file's name */
export function downloadDetails(fileName: string): AmgDownloadDetails {
  return {
    mediaType: {en_GB: 'PDF', de_DE: 'PDF'},
    type: 'pdf',
    file: fileName,
    name: 'pdf',
    key: 'standard:pdf',
    options: {},
  };
}

/** A file's name as "Download" shows it: its first 40 characters followed by "..." where it is longer */
export function shortFileName(name: string): string {
  return name.length > 40 ? name.substring(0, 40) + '...' : name;
}

/** A text of the content in the language, empty where it has none */
export function textOf(content: Record<string, any> | undefined, field: string, language: string): string {
  const texts = content?.[field];
  return texts && typeof texts === 'object' ? texts[language] ?? '' : '';
}

/**
 * The content as the page holds it: each field's texts with the language's text from the form. A content the offer
 * lacked is stored whole, its texts empty where nothing was typed and without a download, as the old page made it; a
 * stored one keeps its other languages and fields, and gets the language's text where it had one or where it was changed.
 */
export function contentToSave(stored: Record<string, any> | undefined, form: AmgForm, values: Record<string, string>,
                              changed: Record<string, boolean>, language: string): Record<string, any> {
  const isNew = !stored || typeof stored !== 'object';
  const content: Record<string, any> = isNew ? {} : {...stored};
  for (const field of form.fields) {
    const texts = content[field] && typeof content[field] === 'object' ? content[field] : null;
    if (isNew || changed[field] || (texts && language in texts)) {
      content[field] = {...(texts ?? {}), [language]: values[field] ?? ''};
    }
  }
  if (isNew && form.uploadError) content['download'] = {};
  return content;
}
