import {makeEnvironmentProviders} from '@angular/core';
import {ARTICLES_CUSTOMIZATION, ArticlesCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {ArticlesTranslationPipe} from './i18n/articles.translation';
import {buildArticlesRoute} from './articles.route';

/** The Articles module, with a sidebar entry for `articles:role` */
export function provideArticles(customization?: ArticlesCustomization): JuicebarFeature {
  return {
    routes: buildArticlesRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      ArticlesTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: ARTICLES_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
