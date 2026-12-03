/** The answer of the offer's editor image route to an uploaded image. (juicebar.offers.content) */
export interface EditorImageUpload {
  uploaded?: boolean;
  /** The image's path on the backend */
  url?: string;
  /** Holds the `message` of a refused upload */
  error?: Record<string, string>;
}
