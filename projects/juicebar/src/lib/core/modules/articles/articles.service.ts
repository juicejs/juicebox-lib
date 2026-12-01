import {inject, Injectable} from '@angular/core';
import {ChannelService} from '../../shared/services/channel.service';
import {ConfigurationService} from '../../shared/services/configuration.service';
import {Juice} from '../../shared/services/juice.service';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {Result} from '../../shared/types/Result';
import {Article, ArticlePrice, ArticleSearchTerm, ArticleSort, ArticlesPage} from './articles.types';

/** The backend service the module talks to */
const SERVICE = 'juicecommerce:articles';

/**
 * Every article call of the old admin's `ArticleService`, with its name, arguments and payloads, for this module and
 * for the project's other modules (offers, billboards, marketing …), which use it the same way. Other projects share
 * the backend: keep the services, the method names, the argument order and the payloads as they are.
 */
@Injectable({providedIn: 'root'})
export class ArticlesService {
  private readonly juice = inject(Juice);
  private readonly juicebox = inject(JuiceboxService);
  private readonly configuration = inject(ConfigurationService);
  private readonly channels = inject(ChannelService);

  /**
   * An article's availability for the volume asked for: an amount per piece (10 for a 10 m rope), or a time frame
   * (`{from, to}`) for a course. Its shape depends on the article's stock strategy.
   */
  getAvailability(id: string, volume: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/channel/article/' + id + '/availability', {volume});
  }

  get(articleId: string): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'fetchById', [articleId]);
  }

  /** Changes an article's properties in a language, the admin's where none is given */
  put(articleId: string, data: Record<string, any>, language?: string): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'update', [articleId, data, language ? language : this.juicebox.getLanguage()]);
  }

  /** A page of articles; `page` starts at 0 */
  fetch(page: number, pageSize: number, options?: {
    sort?: ArticleSort,
    filter?: ArticleSearchTerm[],
    filters?: {archived: boolean, type: string},
  }): Promise<Result<ArticlesPage>> {
    return this.juice.request(SERVICE, 'fetch', [page, pageSize, {
      sort: options?.sort,
      filter: options?.filter,
      filters: options?.filters,
    }]);
  }

  delete(articleId: string): Promise<Result> {
    return this.juice.request(SERVICE, 'delete', [articleId]);
  }

  deleteImage(id: string, imageId: string): Promise<any> {
    return this.juice.getHttpUtil().delete('/juicebox/articles/images/' + id + '/' + imageId);
  }

  create(data: Record<string, any>, language: string): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'createArticle', [data, language]);
  }

  updateAttributes(articleId: string, data: Record<string, any>): Promise<Result> {
    return this.juice.request(SERVICE, 'updateAttributes', [articleId, data]);
  }

  removeAttributes(articleId: string, data: unknown): Promise<any> {
    return this.juice.getHttpUtil().put('/juicebox/articles/delete/attributes/' + articleId, data);
  }

  /** Changes the price at `index`, or adds the price where no index is given */
  updatePrices(articleId: string, data: {price: ArticlePrice, index?: number}): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'updatePrice', [articleId, {price: data.price, index: data.index}]);
  }

  updateSelectedStock(articleId: string, data: Record<string, any>): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'updateStock', [articleId, data]);
  }

  updateDeliverytime(articleId: string, data: Record<string, any>): Promise<Result<Article>> {
    return this.juice.request(SERVICE, 'updateStock', [articleId, data]);
  }

  updatePriceandQuantity(articleId: string, data: unknown): Promise<any> {
    return this.juice.getHttpUtil().put('/juicebox/articles/prices/quantities/' + articleId, data);
  }

  deletePrice(articleId: string, data: {price: ArticlePrice}): Promise<Result> {
    return this.juice.request(SERVICE, 'deletePrice', [articleId, data]);
  }

  /** The articles matching a query; `page` and `pageSize` as the backend's route takes them */
  search(query: Array<{property: string, fullText: boolean, language: string, term: string}>, page: number,
         pageSize: number, options: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/articles/search/' + page + '/' + pageSize, {query, options});
  }

  /** Articles offered for a search text in categories */
  searchFilter(token: string, categories: unknown, page: number, pageSize: number): Promise<any> {
    return this.juice.getHttpUtil().post('/channel/articles/searchfilter', {
      token: encodeURIComponent(token),
      categories,
      page,
      pagesize: pageSize,
    });
  }

  /** Filtered articles of a category */
  filter(page: number, pageSize: number, category: string | null, filter: unknown, order: unknown): Promise<any> {
    let params = page + '/' + pageSize;
    if (category != null) params += '/' + category;
    return this.juice.getHttpUtil().post('/channel/articles/filter/' + params, {filter, order});
  }

  /** How many articles of a category a filter keeps */
  count(category: string | null, filter: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/channel/articles/count/filter/' + (category != null ? category : ''), filter);
  }

  uploadImage(id: string, image: unknown): Promise<any> {
    return this.juice.getHttpUtil().upload('/juicebox/articles/image/' + id, image);
  }

  /** An article image's address */
  fetchImage(articleId: string, id: string): string {
    return this.juicebox.getEndPoint() + '/juicebox/articles/image/' + articleId + '/' + id;
  }

  saveAvailability(id: string, availability: unknown): Promise<Result> {
    return this.juice.request(SERVICE, 'saveAvailability', [id, availability]);
  }

  updateSchedule(id: string, scheduleUpdate: unknown): Promise<any> {
    return this.juice.getHttpUtil().put('/juicebox/articles/' + id + '/schedule', scheduleUpdate);
  }

  addMedia(articleId: string, media: unknown): Promise<Result> {
    return this.juice.request(SERVICE, 'addMedia', [articleId, media]);
  }

  removeMedia(articleId: string, media: unknown): Promise<Result> {
    return this.juice.request(SERVICE, 'removeMedia', [articleId, media]);
  }

  updateMedia(articleId: string, mediaId: string, data: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateMedia', [articleId, mediaId, data]);
  }

  /** Carl Stahl's SEO of an article in a language */
  updateSeo<T extends object>(articleOrId: Article | string, data: T, language: string): Promise<Result> {
    const articleId = typeof articleOrId === 'string' ? articleOrId : articleOrId._id;
    return this.juice.request('carlstahl:shop:article', 'updateSeo', [articleId, data, language]);
  }

  /**
   * The article's address on Carl Stahl's web platform in a language: the `cs-web-platform` configuration's `url`,
   * the channel's code, the language's short code, "shop/" and the platform's article prefix, the id and the slug.
   * "" without the configuration; "missing_translation" without a slug in the language.
   */
  async getCSArticleUrl(article: Article, language: string): Promise<string> {
    const config = await this.configuration.getByKey('cs-web-platform');
    if (!config?.payload) return '';
    const baseUrl = config.payload.options?.url;
    const prefix = `shop/${config.payload.options?.prefix?.['article']?.[language]}`;
    const channel = (await this.channels.getCode(article.attributes?.['channel'])).toLowerCase();
    const slug = typeof article.slug === 'object' ? article.slug?.[language] : undefined;
    if (!slug) return 'missing_translation';
    const shortLanguage = (await this.channels.getLocaleAllowedLanguageMapping())[language];
    return `${baseUrl}/${channel}/${shortLanguage}/${prefix}/${article._id}/${slug}`;
  }

  /** Carl Stahl's product hierarchies of a channel */
  getPRDHAByChannel(channel: string): Promise<Result<any>> {
    return this.juice.request('carlstahl:filter-rebuild:service', 'fetchProductHierarchies', [channel]);
  }

  /** An article's availability in a date range (`{from, to}` as timestamps) */
  getArticleAvailability(id: string, options: unknown): Promise<Result<any>> {
    return this.juice.request(SERVICE, 'getArticleAvailability', [id, options]);
  }

  /** Carl Stahl's description templates in a language */
  fetchTemplates(selectedLanguage: string): Promise<Result<any>> {
    return this.juice.request('carlstahl:shop:templates', 'fetchTemplates', [selectedLanguage]);
  }
}
