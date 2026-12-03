import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {HelperService} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Article} from '../../../articles/articles.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {OfferArticleCallsService} from '../offer-article-calls.service';
import {availabilityToSend, OfferArticleAvailabilityComponent} from './offer-article-availability.component';

const NO_TIME = {hour: 0, minute: 0, second: 0};

function helper(): HelperService {
  TestBed.configureTestingModule({providers: provideJuicebarTesting()});
  return TestBed.inject(HelperService);
}

describe('OfferArticleAvailabilityComponent', () => {
  async function setup(article: Partial<Article>) {
    const shared = signal<Article | null>({_id: 'a1', type: 'ticket', name: {en_GB: 'Concert ticket'}, ...article});
    TestBed.configureTestingModule({
      imports: [OfferArticleAvailabilityComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const post = vi.spyOn(TestBed.inject(OfferArticleCallsService), 'postAvailability').mockResolvedValue({success: true});
    const crumb = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast');
    const fixture = TestBed.createComponent(OfferArticleAvailabilityComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    return {fixture, element: fixture.nativeElement as HTMLElement, component, tab, post, crumb, toast};
  }

  it('sends each end of the range with a date at the time chosen, midnight without a time, and empty without a date', () => {
    const helpers = helper();
    const sent = availabilityToSend(true, {
      fromDate: {year: 2026, month: 12, day: 1}, fromTime: {hour: 10, minute: 0, second: 0}, tillDate: null, tillTime: NO_TIME,
    }, undefined, helpers);
    expect(sent.range).toEqual({from: new Date(2026, 11, 1, 10, 0, 0), till: null});
    expect(sent.date).toEqual({from: null, till: null});
    const midnight = availabilityToSend(true, {fromDate: {year: 2026, month: 12, day: 1}, fromTime: null, tillDate: null, tillTime: null},
      undefined, helpers);
    expect(midnight.range!.from).toEqual(new Date(2026, 11, 1, 0, 0, 0));
  });

  it('sends both ends empty without "General", and the date availability back as read, a missing end empty', () => {
    const range = {fromDate: {year: 2026, month: 12, day: 1}, fromTime: NO_TIME, tillDate: {year: 2026, month: 12, day: 5}, tillTime: NO_TIME};
    const sent = availabilityToSend(false, range, {from: '2026-12-01T00:00:00.000Z'}, helper());
    expect(sent.range).toEqual({from: null, till: null});
    expect(sent.date).toEqual({from: '2026-12-01T00:00:00.000Z', till: null});
  });

  it('opens without "General" for an article without an availability, and leaves the offer\'s breadcrumb', async () => {
    const {element, component, crumb} = await setup({});
    expect(component.general()).toBe(false);
    expect(element.querySelector('app-datepicker')).toBeNull();
    expect(component.form.getRawValue()).toEqual({fromDate: null, fromTime: NO_TIME, tillDate: null, tillTime: NO_TIME});
    expect(crumb).not.toHaveBeenCalled();
  });

  it('ticks "General" for a range with only a start, showing no date and no time for its end', async () => {
    const from = new Date(2026, 11, 1, 10, 30);
    const {component, element} = await setup({availability: {range: {from: from.toISOString()}}});
    expect(component.general()).toBe(true);
    expect(element.querySelectorAll('app-datepicker').length).toBe(2);
    expect(component.form.getRawValue()).toEqual({
      fromDate: {year: 2026, month: 12, day: 1}, fromTime: {hour: 10, minute: 30, second: 0}, tillDate: null, tillTime: null,
    });
  });

  it('posts the availability on the dialog\'s Save, without a notice', async () => {
    const {tab, post, toast} = await setup({availability: {range: {}, date: {from: '2026-12-01', till: '2026-12-05'}}});
    await tab.save();
    expect(post).toHaveBeenCalledWith('a1', {range: {from: null, till: null}, date: {from: '2026-12-01', till: '2026-12-05'}});
    expect(toast).not.toHaveBeenCalled();
  });
});
