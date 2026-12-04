/** The answer of the billboard's editor image route to an uploaded image. (juicebar.billboards.content) */
export interface EditorImageUpload {
  uploaded?: boolean;
  /** The image's path on the backend, put after the backend's address and "/" */
  url?: string;
  /** Holds the `message` of a refused upload */
  error?: Record<string, string>;
}

/** The billboard's texts the Content tab's editors hold, each kept per language in its `attributes` */
export type BillboardTextField = 'aboutUs' | 'imprint' | 'refunds' | 'terms';

/** The Content tab's sub-tabs: the opening times, then the four texts */
export type BillboardContentField = 'openingTimes' | BillboardTextField;
