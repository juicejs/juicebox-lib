import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardContentComponent} from './billboard-content.component';
import {BillboardContentTextComponent} from './billboard-content-text.component';

describe('BillboardContentComponent', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [BillboardContentComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue({
      success: true,
      payload: {_id: 'b1', title: {en_GB: 'Vendor'}, attributes: {refunds: {en_GB: 'Refunds'}}},
    });
    const fixture = TestBed.createComponent(BillboardContentComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const tabs = () => Array.from(element.querySelectorAll<HTMLButtonElement>('app-segmented [role="radio"]'));
    const texts = () => fixture.debugElement.queryAll(debug => debug.componentInstance instanceof BillboardContentTextComponent)
      .map(debug => debug.componentInstance as any);
    const label = (key: string) => TestBed.inject(BillboardsTranslationPipe).transform(key);
    return {fixture, component: fixture.componentInstance as any, element, tabs, texts, get, label};
  }

  it('shows the five sub-tabs as a segmented choice in the old order, "Opening Times" open with the opening times', async () => {
    const {tabs, element, label} = await setup();
    expect(element.querySelector('app-tabs')).toBeNull();
    expect(tabs().map(tab => tab.textContent!.trim()))
      .toEqual(['openingTimes', 'aboutUs', 'imprint', 'refunds', 'terms'].map(key => label(key)));
    expect(tabs()[0].getAttribute('aria-checked')).toBe('true');
    expect(element.querySelector('app-billboard-opening-times')).not.toBeNull();
  });

  it('switching sub-tabs keeps a text not saved, asks nothing, and leaving the tab then asks', async () => {
    const {fixture, tabs, texts, component, get} = await setup();
    tabs()[3].click();
    await settle(fixture);
    const refunds = texts().find(text => text.field() === 'refunds');
    refunds.text.set('Changed');
    expect(component.hasUnsavedChanges()).toBe(true);
    tabs()[1].click();
    await settle(fixture);
    tabs()[3].click();
    await settle(fixture);
    expect(texts().find(text => text.field() === 'refunds')).toBe(refunds);
    expect(refunds.text()).toBe('Changed');
    // Each sub-tab read the billboard once, as it was first opened (and the opening times once more)
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('a change of the additional opening times text counts for the question on leaving', async () => {
    const {fixture, component, texts} = await setup();
    expect(component.hasUnsavedChanges()).toBe(false);
    const openingTimes = fixture.debugElement.query(debug => debug.name === 'app-billboard-opening-times').componentInstance as any;
    openingTimes.text.set('<p>Closed on holidays</p>');
    expect(texts()[0].hasUnsavedChanges()).toBe(true);
    expect(component.hasUnsavedChanges()).toBe(true);
  });
});
