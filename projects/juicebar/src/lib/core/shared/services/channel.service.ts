import {inject, Injectable} from '@angular/core';
import {Result} from '../types/Result';
import {ConfigurationService} from './configuration.service';
import {Juice} from './juice.service';
import {JuiceboxService} from './Juicebox.service';

/** A permission of a user's channel access */
export type ChannelPermission = 'read' | 'create' | 'delete' | 'update';

/** One channel of Carl Stahl's channel shop, from its `carlstahl:channel` configuration */
export interface MappedChannel {
  key: string;
  code: string;
  defaultLocale: string | string[];
  allowedLanguages: string[];
  countryCode: string;
  defaultLanguage: string;
  currency: string;
}

/** One entry of a user's `attributes.channelAccess` */
interface ChannelAccess {
  key: string;
  permissions: Partial<Record<ChannelPermission, boolean>>;
}

/** The channels whose single default locale gets English added for the language choice */
const MULTI_LANGUAGE_CHANNELS = [
  'carlstahl:channel:germany', 'carlstahl:channel:austria', 'carlstahl:channel:switzerland',
  'carlstahl:channel:finland', 'carlstahl:channel:sweden', 'carlstahl:channel:denmark',
];

/**
 * Carl Stahl's channel shop, as the old admin's `ChannelService` gave it to categories and articles: the channels
 * (`carlstahl:channel` configurations), the languages of each channel and the short language codes
 * (`channel:mapping`), the user's channel access, and the description templates. The configurations are read once.
 */
@Injectable({providedIn: 'root'})
export class ChannelService {
  private readonly juice = inject(Juice);
  private readonly juicebox = inject(JuiceboxService);
  private readonly configuration = inject(ConfigurationService);

  private mapping: Promise<Record<string, any>> | null = null;
  private channels: MappedChannel[] = [];
  private localeAllowedLanguageMapping: Record<string, string> | null = null;

  /** The languages of a channel, as language codes; with `multiLangObject`, only those it has a text in */
  async getAllowedLanguages(channelKey: string, multiLangObject?: object): Promise<string[]> {
    const languages = await this.getAllowedLanguagesFromChannel(channelKey);
    return multiLangObject && Object.keys(multiLangObject).length
      ? languages.filter(language => Object.keys(multiLangObject).includes(language))
      : languages;
  }

  /** `channel:mapping`'s `allowedLanguageLocale`: a short language code (`DE`) to its language code (`de_DE`) */
  async getAllowedLanguageMapping(): Promise<Record<string, string>> {
    return (await this.readMapping())['allowedLanguageLocale'] ?? {};
  }

  /** The reverse of `getAllowedLanguageMapping`: a language code to its short code, in lower case */
  async getLocaleAllowedLanguageMapping(): Promise<Record<string, string>> {
    if (this.localeAllowedLanguageMapping) return this.localeAllowedLanguageMapping;
    const reversed: Record<string, string> = {};
    for (const [key, value] of Object.entries(await this.getAllowedLanguageMapping())) {
      reversed[value] = key.toLowerCase();
    }
    return this.localeAllowedLanguageMapping = reversed;
  }

  /** `channel:mapping`'s `channelLocale` */
  async getChannelLocaleMapping(): Promise<Record<string, string>> {
    return (await this.readMapping())['channelLocale'] ?? {};
  }

  /** `channel:mapping`'s `allowedChannelLocales`: per channel key, its `allowedLocale` list */
  async getAllowedChannelLocales(): Promise<Record<string, {allowedLocale?: string[]}>> {
    return (await this.readMapping())['allowedChannelLocales'] ?? {};
  }

  /** The language codes a channel allows, from `channel:mapping`; none for an unknown channel */
  async getAllowedLocalesFromChannel(channel: string): Promise<string[]> {
    return (await this.getAllowedChannelLocales())[channel]?.allowedLocale ?? [];
  }

  /**
   * Whether the signed-in user may work in a channel with a permission. A user without `channelAccess` (a project
   * without channels) may always; one with an empty list never.
   */
  isChannelAllowed(channelKey: string, permission: ChannelPermission = 'read'): boolean {
    const access = this.juicebox.getUser()?.attributes?.channelAccess as ChannelAccess[] | undefined;
    if (typeof access === 'undefined') return true;
    if (!access?.length) return false;
    return access.some(({key, permissions}) => key === channelKey && !!permissions?.[permission]);
  }

  /** A channel's default locales, for the language choice; English is added to the multi-language channels */
  async getDefaultLocales(channelKey: string): Promise<string[]> {
    const channel = await this.getChannel(channelKey);
    if (!channel) return [];
    const locales = Array.isArray(channel.defaultLocale) ? [...channel.defaultLocale] : [channel.defaultLocale];
    if (locales.length === 1 && MULTI_LANGUAGE_CHANNELS.includes(channelKey)) locales.push('en_GB');
    return locales;
  }

  async getDefaultLanguage(channelKey: string): Promise<string> {
    return (await this.getChannel(channelKey))?.defaultLanguage ?? '';
  }

  /** A channel's country code, or "" for an unknown channel */
  async getCode(channelKey: string): Promise<string> {
    return (await this.getChannel(channelKey))?.code ?? '';
  }

  async getChannel(channelKey: string): Promise<MappedChannel | undefined> {
    return (await this.fetchChannels()).find(channel => channel.key === channelKey);
  }

  /** The `carlstahl:channel` configurations; none where they can't be read */
  async fetchChannels(): Promise<MappedChannel[]> {
    if (this.channels.length) return this.channels;
    const result = await this.configuration.getBySchema('carlstahl:channel');
    if (!result?.success) return [];
    this.channels = (result.payload ?? []).map((channel: any): MappedChannel => ({
      key: channel.options?.key,
      code: channel.options?.countryCode,
      defaultLocale: channel.options?.defaultLocale,
      allowedLanguages: channel.options?.allowedLanguages ?? [],
      countryCode: channel.options?.countryCode,
      defaultLanguage: channel.options?.defaultLanguage,
      currency: channel.options?.currency,
    }));
    return this.channels;
  }

  /** Carl Stahl's description templates in a language */
  fetchTemplates(selectedLanguage: string): Promise<Result<any>> {
    return this.juice.request('carlstahl:shop:templates', 'fetchTemplates', [selectedLanguage]);
  }

  private async getAllowedLanguagesFromChannel(channelKey: string): Promise<string[]> {
    const channel = await this.getChannel(channelKey);
    if (!channel) return [];
    const mapping = await this.getAllowedLanguageMapping();
    return channel.allowedLanguages.map(language => mapping[language]);
  }

  /**
   * `channel:mapping`'s options, kept once read; empty where the configuration can't be read, and then read again the
   * next time, as the old service did after a failed read
   */
  private readMapping(): Promise<Record<string, any>> {
    return this.mapping ??= this.configuration.getByKey('channel:mapping')
      .then(result => {
        if (!result?.success) this.mapping = null;
        return result?.payload?.options ?? {};
      })
      .catch(() => {
        this.mapping = null;
        return {};
      });
  }
}
