import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {AddDateDialogComponent} from '../../../articles/details/schedule/add-date-dialog.component';
import {EditDateDialogComponent} from '../../../articles/details/schedule/edit-date-dialog.component';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {OfferArticleScheduleComponent} from './offer-article-schedule.component';

const DATES = [
  {_id: 'd1', from: new Date(2026, 11, 1, 10, 0).toISOString(), till: new Date(2026, 11, 1, 12, 0).toISOString(), quantity: 5},
  {_id: 'd2', from: new Date(2026, 11, 2, 9, 0).toISOString(), till: new Date(2026, 11, 2, 11, 0).toISOString(), quantity: 3},
];

describe('OfferArticleScheduleComponent', () => {
  async function setup() {
    const shared = signal<Article | null>({
      _id: 'a1', type: 'schedule', name: {en_GB: 'Yoga'}, schedule: {dates: DATES}, attributes: {asset: {_id: 'asset1'}},
    });
    TestBed.configureTestingModule({
      imports: [OfferArticleScheduleComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(ArticlesService), 'updateSchedule').mockResolvedValue({schedule: {dates: [DATES[1]]}});
    const open = vi.spyOn(TestBed.inject(DialogService), 'open');
    const crumb = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const fixture = TestBed.createComponent(OfferArticleScheduleComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, shared, update, open, crumb};
  }

  it('lists the dialog\'s article\'s dates and leaves the offer\'s breadcrumb', async () => {
    const {element, crumb} = await setup();
    expect(element.textContent).toContain('01.12.26 10:00');
    expect(element.textContent).toContain('01.12.26 12:00');
    expect(element.textContent).toContain('02.12.26 09:00');
    expect(crumb).not.toHaveBeenCalled();
  });

  it('deletes a date at once and puts the schedule answered into the dates and the dialog\'s article', async () => {
    const {fixture, component, update, open, element, shared} = await setup();
    component.delete(component.dates()[0]);
    await settle(fixture);
    expect(open).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith('a1', {delete: 'd1'});
    expect(element.textContent).not.toContain('01.12.26 10:00');
    expect(shared()!.schedule).toEqual({dates: [DATES[1]]});
  });

  it('opens "Add date" with the asset and the dates, closable by a click outside, and adds the date given', async () => {
    const {fixture, component, update, open} = await setup();
    const date = {from: new Date(2026, 11, 3, 10, 0), till: new Date(2026, 11, 3, 11, 0), quantity: 2};
    open.mockReturnValue({closed: of(date)} as any);
    const dates = component.dates();
    component.addDate();
    await settle(fixture);
    expect(open).toHaveBeenCalledWith(AddDateDialogComponent, expect.objectContaining({data: {assetId: 'asset1', dates}}));
    expect(open.mock.calls[0][1]!.disableClose).toBeUndefined();
    expect(update).toHaveBeenCalledWith('a1', {add: date});
  });

  it('sends a changed date as update, and nothing when "Edit date" is closed without a change', async () => {
    const {fixture, component, update, open} = await setup();
    open.mockReturnValueOnce({closed: of(false)} as any);
    component.editDate(component.dates()[0]);
    await settle(fixture);
    expect(open).toHaveBeenCalledWith(EditDateDialogComponent, expect.anything());
    expect(update).not.toHaveBeenCalled();
    const change = {_id: 'd1', from: new Date(2026, 11, 1, 10, 0), till: new Date(2026, 11, 1, 12, 0), quantity: 7};
    open.mockReturnValueOnce({closed: of(change)} as any);
    component.editDate(component.dates()[0]);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('a1', {update: change});
  });
});
