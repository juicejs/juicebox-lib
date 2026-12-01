import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleScheduleComponent} from './article-schedule.component';

const DATES = [
  {_id: 'd1', from: new Date(2026, 11, 1, 10, 0).toISOString(), till: new Date(2026, 11, 1, 12, 0).toISOString(), quantity: 5},
  {_id: 'd2', from: new Date(2026, 11, 2, 9, 0).toISOString(), till: new Date(2026, 11, 2, 11, 0).toISOString(), quantity: 3},
];

describe('ArticleScheduleComponent', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [ArticleScheduleComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: {
      _id: 'a1', type: 'schedule', name: {en_GB: 'Yoga'}, schedule: {fixed: false, dates: DATES}, attributes: {asset: {_id: 'asset1'}},
    }});
    const update = vi.spyOn(articles, 'updateSchedule').mockResolvedValue({schedule: {dates: [DATES[1]]}});
    const open = vi.spyOn(TestBed.inject(DialogService), 'open');
    const crumb = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const fixture = TestBed.createComponent(ArticleScheduleComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, update, open, crumb};
  }

  it('lists the dates with their start, end and quantity, and the article\'s name in the breadcrumb', async () => {
    const {element, crumb} = await setup();
    expect(element.textContent).toContain('01.12.26 10:00');
    expect(element.textContent).toContain('01.12.26 12:00');
    expect(element.textContent).toContain('02.12.26 09:00');
    expect(crumb).toHaveBeenCalledWith({location: 'Articles', subject: 'Yoga', link: '/main/article'});
  });

  it('deletes a date at once, asking nothing, and shows the schedule the backend answers', async () => {
    const {fixture, component, update, open, element} = await setup();
    component.delete(component.dates()[0]);
    await settle(fixture);
    expect(open).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith('a1', {delete: 'd1'});
    expect(element.textContent).not.toContain('01.12.26 10:00');
  });

  it('sends a changed date as update with its id', async () => {
    const {fixture, component, update, open} = await setup();
    const change = {_id: 'd1', from: new Date(2026, 11, 1, 10, 0), till: new Date(2026, 11, 1, 12, 0), quantity: 7};
    open.mockReturnValue({closed: of(change)} as any);
    component.editDate(component.dates()[0]);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('a1', {update: change});
  });

  it('gives "Add date" the article\'s asset and dates, and sends an added date as add', async () => {
    const {fixture, component, update, open} = await setup();
    const date = {from: new Date(2026, 11, 3, 10, 0), till: new Date(2026, 11, 3, 11, 0), quantity: 1};
    open.mockReturnValue({closed: of(date)} as any);
    component.addDate();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: {assetId: 'asset1', dates: component.dates()},
      disableClose: true,
    }));
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('a1', {add: date});
  });

  it('sends nothing for a dialog closed without a date', async () => {
    const {fixture, component, update, open} = await setup();
    open.mockReturnValue({closed: of(false)} as any);
    component.addDate();
    component.editDate(component.dates()[0]);
    await settle(fixture);
    expect(update).not.toHaveBeenCalled();
  });
});
