import {inject, Pipe} from '@angular/core';
import {TranslationPipe} from '../../../pipes/TranslationPipe';
import {JuiceboxService} from '../../../services/Juicebox.service';
import {assetSelectorDictionary} from './asset-selector_dictionary';

/** The asset selector's labels, in the admin's language. A label without a text in that language shows as `@key`. */
@Pipe({name: 'translate'})
export class AssetSelectorTranslationPipe extends TranslationPipe {
  constructor() {
    const juicebox = inject(JuiceboxService);
    super(juicebox);
    this.setDefault(juicebox.getLanguage());
    this.addDictionary(assetSelectorDictionary);
  }
}
