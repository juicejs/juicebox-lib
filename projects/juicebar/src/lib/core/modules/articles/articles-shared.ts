import {ActivatedRoute} from '@angular/router';
import {ChannelService} from '../../shared/services/channel.service';
import {ConfigurationService} from '../../shared/services/configuration.service';
import {Article, ArticlesOptions, VatRate} from './articles.types';

/** The module's address: the listing, and where the breadcrumb leads back */
export const ARTICLES_URL = '/main/article';

/** The key under which the browser keeps the editing language (shared with categories' Carl Stahl tabs) */
export const SELECTED_LANGUAGE_KEY = 'selectedLang';

/** The opened article's id, from a tab's parent route */
export function articleIdOf(route: ActivatedRoute): string | null {
  return route.parent?.snapshot.paramMap.get('id') ?? null;
}

/** The `juicecommerce:articles` configuration's options; none where it can't be read */
export async function loadArticlesOptions(configuration: ConfigurationService): Promise<ArticlesOptions> {
  const result = await configuration.getByKey('juicecommerce:articles');
  return result?.success ? result.payload?.options ?? {} : {};
}

/** The VAT rates, the configurations of the schema `pricing:vat`; none where they can't be read */
export async function loadVatRates(configuration: ConfigurationService): Promise<VatRate[]> {
  const result = await configuration.getBySchema('pricing:vat');
  return result?.success ? result.payload ?? [] : [];
}

/** The rate (a percentage) of a VAT key; undefined for a key not configured */
export function vatValueOf(rates: VatRate[], key: string | undefined | null): number | undefined {
  return rates.find(rate => rate.key == key)?.value;
}

/** A gross price: the net price times one plus the rate, rounded to two decimals */
export function grossOf(net: number, rate: number): number {
  return parseFloat(Number(net * (rate / 100 + 1)).toFixed(2));
}

/** A net price worked out from a gross one, rounded to five decimals */
export function netOf(gross: number, rate: number): number {
  return parseFloat(Number(gross / (rate / 100 + 1)).toFixed(5));
}

/** The browser's kept editing language; null where it is not kept or storage is not available */
export function keptLanguage(): string | null {
  try {
    return localStorage.getItem(SELECTED_LANGUAGE_KEY) || null;
  } catch {
    return null;
  }
}

/** Keeps the editing language in the browser */
export function keepLanguage(language: string): void {
  try {
    localStorage.setItem(SELECTED_LANGUAGE_KEY, language);
  } catch {
    // Not kept where storage is not available
  }
}

/**
 * The languages an article's channel allows (`channel:mapping`'s `allowedChannelLocales`), and the editing language:
 * the kept one, else the admin's, where the channel allows it, else the channel's first. An article without a
 * channel, or a channel without languages, allows only that language. The editing language is kept again.
 */
export async function editingLanguage(channels: ChannelService, article: Article | null,
                                      adminLanguage: string): Promise<{language: string, allowed: string[]}> {
  const current = keptLanguage() ?? adminLanguage;
  const channel = article?.attributes?.['channel'];
  const fromChannel = channel ? await channels.getAllowedLocalesFromChannel(channel) : [];
  const allowed = fromChannel.length ? fromChannel : [current];
  const language = allowed.includes(current) ? current : allowed[0];
  keepLanguage(language);
  return {language, allowed};
}
