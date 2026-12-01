import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleCharacteristicsComponent} from './article-characteristics.component';
import {characteristicRowsOf, filterCharacteristics, sortCharacteristics} from './characteristic-rows';

const ARTICLE: Article = {
  _id: 'a1', type: 'product', name: {en_GB: 'Rope'},
  properties: [
    {elements: [
      {ref: 'R1', name: {en_GB: 'Length'}, value: '10 mm', unit: 'mm'},
      {ref: 'R2', name: {en_GB: 'Colour'}, value: {de_DE: 'rot'}},
      {ref: 'R3', name: 'Weight', value: ['a', 'b'], unit: 'kg'},
    ]},
    {elements: [
      {ref: 'R4', name: 'Diameter', value: '8MM'},
      {ref: 'R5', name: 'Material', value: 'Steel'},
      {ref: 'R6', name: 'Brand', value: 'CS'},
    ]},
  ],
};

describe('ArticleCharacteristicsComponent', () => {
  async function setup(article: Article = ARTICLE) {
    TestBed.configureTestingModule({
      imports: [ArticleCharacteristicsComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: article});
    const navigation = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const fixture = TestBed.createComponent(ArticleCharacteristicsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const cells = () => [...element.querySelectorAll('tr.clickable-row')]
      .map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent!.trim()));
    const filter = async (column: number, text: string) => {
      const input = element.querySelectorAll<HTMLInputElement>('input.dt-header-filter')[column];
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    return {fixture, element, cells, filter, label, navigation, component: fixture.componentInstance as any};
  }

  const rowsOf = (article: Article) => characteristicRowsOf(article, 'en_GB', TestBed.inject(AutoLanguagePipe));

  beforeEach(() => TestBed.configureTestingModule({providers: [...provideJuicebarTesting(), AutoLanguagePipe]}));

  it('lists every element of every property, a value without the admin\'s language after its language\'s code', () => {
    const rows = rowsOf(ARTICLE);
    expect(rows.map(row => row.ref)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5', 'R6']);
    expect(rows[1]).toEqual({ref: 'R2', name: 'Colour', value: '[DE]rot', unit: ''});
  });

  it('filters by what is typed, trimmed and in any case, a list matching where one of its texts does', () => {
    const rows = rowsOf(ARTICLE);
    expect(filterCharacteristics(rows, {ref: '', name: '', value: ' Mm '}).map(row => row.ref)).toEqual(['R1', 'R4']);
    expect(filterCharacteristics(rows, {ref: '', name: '', value: 'b'}).map(row => row.ref)).toEqual(['R3']);
    expect(filterCharacteristics(rows, {ref: 'r1', name: 'LENGTH', value: ''}).map(row => row.ref)).toEqual(['R1']);
  });

  it('sorts by a column comparing the texts as they are', () => {
    const rows = rowsOf(ARTICLE);
    expect(sortCharacteristics(rows, {prop: 'name', dir: 'desc'}).map(row => row.name))
      .toEqual(['Weight', 'Material', 'Length', 'Diameter', 'Colour', 'Brand']);
    expect(sortCharacteristics(rows, {prop: 'value', dir: 'asc'}).map(row => row.ref)[0]).toBe('R1');
  });

  it('shows six rows, sorted by name descending, a list value joined by commas with its unit', async () => {
    TestBed.resetTestingModule();
    const {cells, navigation, label} = await setup();
    expect(cells().map(row => row[1])).toEqual(['Weight', 'Material', 'Length', 'Diameter', 'Colour', 'Brand']);
    expect(cells()[0]).toEqual(['R3', 'Weight', 'a,b kg']);
    expect(navigation).toHaveBeenCalledWith({
      location: `${label('articles')} ${label('characteristics')} - `, subject: 'Rope', link: '/main/article',
    });
  });

  it('filters at each key typed and goes back to the first page', async () => {
    TestBed.resetTestingModule();
    const {component, cells, filter} = await setup();
    component.onPage({pageIndex: 1, pageSize: 5, length: 6});
    await filter(2, 'Mm');
    expect(component.pageIndex()).toBe(0);
    expect(cells().map(row => row[0])).toEqual(['R1', 'R4']);
  });

  it('shows "No data to display" for an article without characteristics, also after typing in a filter', async () => {
    TestBed.resetTestingModule();
    const {element, filter, label} = await setup({_id: 'a1', type: 'product', name: 'Rope', properties: [{elements: []}, {}]});
    expect(element.textContent).toContain(label('no_data_to_display'));
    await filter(0, 'x');
    expect(element.textContent).toContain(label('no_data_to_display'));
  });
});
