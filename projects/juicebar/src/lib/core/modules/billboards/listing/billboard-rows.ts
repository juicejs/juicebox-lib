import {listedName} from '../../offers/listing/offer-rows';
import {Billboard} from '../billboards.types';

/** A listed billboard with what its row shows */
export interface BillboardRow {
  _id: string;
  /** The code of the title's language (`EN`); null where none shows */
  titleCode: string | null;
  titleText: string;
  /** The title with its language's code, for the compact list and the buttons' names */
  titleLabel: string;
}

/**
 * A billboard's row, its title as the old auto-language showed it: in the admin's language after its code (`[EN]`),
 * else in its first language after that language's code; `missing` where the title holds no language, and nothing
 * where the billboard has no title.
 */
export function billboardRow(billboard: Billboard, language: string, missing: string): BillboardRow {
  const title = billboard.title;
  const listed = title ? listedName(title, language) : null;
  const titleText = title ? listed?.text ?? missing : '';
  const titleCode = listed?.code ?? null;
  return {
    _id: billboard._id,
    titleCode,
    titleText,
    titleLabel: titleCode ? `[${titleCode}] ${titleText}` : titleText,
  };
}
