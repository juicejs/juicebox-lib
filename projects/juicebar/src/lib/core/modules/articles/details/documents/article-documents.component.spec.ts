import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleDocumentsComponent} from './article-documents.component';
import {documentLanguageOf, documentRowsOf, s3UrlOf} from './article-files';
import {compareCells, sortRows} from '../../table-sort';

describe('ArticleDocumentsComponent', () => {
  async function setup(article: Partial<Article>) {
    TestBed.configureTestingModule({
      imports: [ArticleDocumentsComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ArticlesService), 'get')
      .mockResolvedValue({success: true, payload: {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, ...article}});
    const fixture = TestBed.createComponent(ArticleDocumentsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const rows = () => [...element.querySelectorAll('tr.clickable-row')];
    const header = (text: string) => [...element.querySelectorAll<HTMLElement>('th')]
      .find(th => th.querySelector('.th-label')?.textContent!.trim() === text)!;
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    return {fixture, element, rows, header, label, component: fixture.componentInstance as any};
  }

  it('takes the language from a document\'s id, none where it is a number', () => {
    expect(documentLanguageOf('A550000000010000000000363603EN02')).toBe('EN');
    expect(documentLanguageOf('A75000000001000000000014517201001')).toBe('');
  });

  it('links a document to its medium, small or address, and an image to its small size, else its medium', () => {
    expect(s3UrlOf({id: 'd', url: 'A1/file.pdf'})).toBe('https://images.carlstahl.com/shop/A1/file.pdf');
    expect(s3UrlOf({id: 'd', url: 'A1/file.pdf', small: 'A1/s.jpg', medium: 'A1/m.jpg'})).toBe('https://images.carlstahl.com/shop/A1/m.jpg');
    const [image, onlyMedium] = documentRowsOf({_id: 'a1', type: 'product', name: 'Rope', images: [
      {id: 'i1', small: 'A1/s.jpg', medium: 'A1/m.jpg'},
      {id: 'i2', medium: 'A1/m2.jpg'},
    ]});
    expect(image.s3Url).toBe('https://images.carlstahl.com/shop/A1/s.jpg');
    expect(onlyMedium.s3Url).toBe('https://images.carlstahl.com/shop/A1/m2.jpg');
  });

  it('lists the images first, each as an image without a document type, then the documents', () => {
    const rows = documentRowsOf({_id: 'a1', type: 'product', name: 'Rope',
      documents: [{id: 'A550000000010000000000363603EN02', fileType: 'pdf', type: 'TECHNISCHE ZEICHNUNG', description: 'Plan', url: 'A1/plan.pdf'}],
      images: [{id: 'IMG0001', description: 'Front', small: 's1.jpg'}, {id: 'IMG0002', medium: 'm2.jpg'}],
    });
    expect(rows.map(row => [row.id, row.fileType, row.description, row.language, row.type])).toEqual([
      ['IMG0001', 'image', 'Front', '', ''],
      ['IMG0002', 'image', '', '', ''],
      ['A550000000010000000000363603EN02', 'pdf', 'Plan', 'EN', 'TECHNISCHE ZEICHNUNG'],
    ]);
  });

  it('compares cells as the old table did: numbers as numbers, texts in any case, empty as 0', () => {
    expect(compareCells(9, 10)).toBe(-1);
    expect(compareCells('b', 'A')).toBe(1);
    expect(compareCells(undefined, 1)).toBe(-1);
    expect(sortRows([{v: 'b'}, {v: 'a'}], {prop: 'v', dir: 'desc'}).map(row => row.v)).toEqual(['b', 'a']);
  });

  it('shows 10 rows to a page, and the rest on the next one', async () => {
    const documents = Array.from({length: 12}, (_, index) => ({id: `D${index}`, fileType: 'pdf', url: `d${index}.pdf`}));
    const {rows, component, fixture} = await setup({documents});
    expect(rows()).toHaveLength(10);
    component.onPage({pageIndex: 1, pageSize: 10, length: 12});
    await settle(fixture);
    expect(rows()).toHaveLength(2);
  });

  it('links each file to the image server in a new tab', async () => {
    const {element} = await setup({documents: [{id: 'D1', fileType: 'pdf', url: 'A1/file.pdf'}]});
    const link = element.querySelector<HTMLAnchorElement>('a.file-link')!;
    expect(link.href).toBe('https://images.carlstahl.com/shop/A1/file.pdf');
    expect(link.target).toBe('_blank');
  });

  it('shows "No data to display" without images and documents', async () => {
    const {element, label} = await setup({});
    expect(element.textContent).toContain(label('no_data_to_display'));
  });

  it('sorts the page\'s rows by their description, and reverses them on a second click', async () => {
    const {rows, header, fixture, label} = await setup({documents: [
      {id: 'D1', description: 'beta'}, {id: 'D2', description: 'Alpha'}, {id: 'D3', description: 'gamma'},
    ]});
    const names = () => rows().map(row => row.querySelectorAll('td')[2].textContent!.trim());
    header(label('name')).click();
    await settle(fixture);
    expect(names()).toEqual(['Alpha', 'beta', 'gamma']);
    header(label('name')).click();
    await settle(fixture);
    expect(names()).toEqual(['gamma', 'beta', 'Alpha']);
  });
});
