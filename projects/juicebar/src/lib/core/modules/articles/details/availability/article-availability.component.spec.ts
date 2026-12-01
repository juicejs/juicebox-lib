import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleAvailabilityComponent, passedDate} from './article-availability.component';

describe('ArticleAvailabilityComponent', () => {
  async function setup(article: Partial<Article> = {}) {
    TestBed.configureTestingModule({
      imports: [ArticleAvailabilityComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: {_id: 'a1', type: 'product', name: {en_GB: 'Concert'}, ...article}});
    const save = vi.spyOn(articles, 'saveAvailability').mockResolvedValue({success: true});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(ArticleAvailabilityComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const store = async () => {
      component.save();
      await settle(fixture);
    };
    return {fixture, element: fixture.nativeElement as HTMLElement, component, save, toast, store};
  }

  it('opens an article without an availability with "General" not ticked, and saves both ends cleared', async () => {
    const {component, element, save, store} = await setup();
    expect(component.general()).toBe(false);
    expect(element.querySelector('app-datepicker')).toBeNull();
    await store();
    expect(save).toHaveBeenCalledWith('a1', {range: {from: null, till: null}, date: {from: null, till: null}});
  });

  it('fills From and Till from the range and ticks "General"', async () => {
    const from = new Date(2026, 11, 1, 10, 30);
    const {component} = await setup({availability: {range: {from: from.toISOString(), till: null}}});
    expect(component.general()).toBe(true);
    expect(component.form.getRawValue()).toEqual(expect.objectContaining({
      fromDate: {year: 2026, month: 12, day: 1},
      fromTime: expect.objectContaining({hour: 10, minute: 30}),
      tillDate: null,
    }));
  });

  it('saves a start with its date and time and no end; the end without a date is cleared', async () => {
    const {component, save, toast, store} = await setup();
    component.general.set(true);
    component.form.setValue({fromDate: {year: 2026, month: 12, day: 1}, fromTime: {hour: 10, minute: 0, second: 0}, tillDate: null, tillTime: {hour: 9, minute: 0, second: 0}});
    await store();
    expect(save).toHaveBeenCalledWith('a1', {range: {from: new Date(2026, 11, 1, 10, 0), till: null}, date: {from: null, till: null}});
    expect(toast).toHaveBeenCalledWith('success', 'Success', TestBed.inject(ArticlesTranslationPipe).transform('availability_added'));
  });

  it('takes midnight for a date without a time, and clears the range once "General" is unticked', async () => {
    const {component, save, store} = await setup({availability: {range: {from: '2026-12-01T09:00:00.000Z', till: '2026-12-05T09:00:00.000Z'}}});
    component.form.patchValue({tillTime: null});
    await store();
    expect((save.mock.lastCall![1] as any).range.till).toEqual(new Date(2026, 11, 5));
    component.general.set(false);
    await store();
    expect((save.mock.lastCall![1] as any).range).toEqual({from: null, till: null});
  });

  it('sends the date availability back as it was read, and an end it did not have empty', () => {
    expect(passedDate({from: '2026-12-01T00:00:00.000Z', till: '2026-12-05T00:00:00.000Z'}))
      .toEqual({from: '2026-12-01T00:00:00.000Z', till: '2026-12-05T00:00:00.000Z'});
    expect(passedDate({from: '2026-12-01T00:00:00.000Z'})).toEqual({from: '2026-12-01T00:00:00.000Z', till: null});
    expect(passedDate(undefined)).toEqual({from: null, till: null});
  });

  it('switches Save off for an availability without a range', async () => {
    const {element} = await setup({availability: {date: {from: '2026-12-01T00:00:00.000Z'}}});
    const button = [...element.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent!.trim() === 'Save')!;
    expect(button.disabled).toBe(true);
  });

  it('shows the backend\'s error through the dictionary with "Error"', async () => {
    const {save, toast, store} = await setup();
    save.mockResolvedValue({success: false, error: 'Missing data'});
    await store();
    expect(toast).toHaveBeenCalledWith('error', 'Error', TestBed.inject(ArticlesTranslationPipe).transform('Missing data'));
  });
});
