import {Article} from '../../articles.types';
import {ArticleFile} from '../../articles.types';

/** One row of the Documents tab: what each column shows, and sorts by */
export interface DocumentRow {
  id: string;
  fileType: string;
  description: string;
  language: string;
  type: string;
  s3Url: string;
}

/** Carl Stahl's image server */
const IMAGE_SERVER = 'https://images.carlstahl.com/shop/';

/** The article's images, then its documents, in the order the article holds them */
export function documentRowsOf(article: Article): DocumentRow[] {
  const images: ArticleFile[] = (article.images ?? []).map((image: ArticleFile) => ({
    description: image.description ?? '',
    local: image.local,
    small: image.small,
    // The image's medium size stands where a document has its address, as the old tab listed it
    url: image.medium,
    id: image.id,
    fileType: 'image',
  }));
  const documents: ArticleFile[] = article.documents ?? [];
  return [...images, ...documents].map(file => ({
    id: file.id,
    fileType: file.fileType ?? '',
    description: file.description ?? '',
    language: documentLanguageOf(file.id),
    type: file.type ?? '',
    s3Url: s3UrlOf(file),
  }));
}

/**
 * The language in a document's id: the two characters before its last two, none where they are a number.
 * `A550000000010000000000363603EN02` → "EN"; `A75000000001000000000014517201001` → "".
 */
export function documentLanguageOf(id: string | undefined): string {
  const language = String(id ?? '').slice(-4, -2);
  return Number.isNaN(parseInt(language, 10)) ? language : '';
}

/** The file's address on the image server: its medium size, else its small one, else its address */
export function s3UrlOf(file: ArticleFile): string {
  return IMAGE_SERVER + (file.medium || file.small || file.url || '');
}
