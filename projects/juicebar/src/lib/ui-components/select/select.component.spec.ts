import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {provideJuicebarTesting} from '../../../testing/juicebar-testing';
import {OptionComponent, SelectComponent, SelectHeaderDirective} from './select.component';

@Component({
  imports: [ReactiveFormsModule, SelectComponent, OptionComponent],
  template: `
    <app-select [formControl]="picked" [multiple]="true" [searchable]="true" [externalSearch]="true">
      @for (plan of results(); track plan.id) {
        <app-option [value]="plan.id">{{ plan.name }}</app-option>
      }
    </app-select>
  `,
})
class HostComponent {
  picked = new FormControl<string[]>([]);
  results = signal([{id: 'a', name: 'Hall A'}, {id: 'b', name: 'Hall B'}]);
}

@Component({
  imports: [ReactiveFormsModule, SelectComponent, OptionComponent],
  template: `
    <app-select [formControl]="picked" [multiple]="true">
      <app-option value="ch:de" selectedLabel="DE">ch:de</app-option>
      <app-option value="ch:at" selectedLabel="AT">ch:at</app-option>
    </app-select>
  `,
})
class ChosenLabelHostComponent {
  picked = new FormControl<string[]>(['ch:de', 'ch:at']);
}

@Component({
  imports: [ReactiveFormsModule, SelectComponent, OptionComponent],
  template: `
    <app-select [formControl]="picked" [multiple]="true" [clearable]="true" [hideSelected]="true">
      <app-option value="a">Hall A</app-option>
      <app-option value="b">Hall B</app-option>
      <app-option value="c">Hall C</app-option>
    </app-select>
  `,
})
class HideSelectedHostComponent {
  picked = new FormControl<string[]>(['a']);
}

describe('SelectComponent', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('keeps the labels of picked values when a server search replaces the options, as ng-select did', async () => {
    TestBed.configureTestingModule({imports: [HostComponent], providers: provideJuicebarTesting()});
    const fixture = TestBed.createComponent(HostComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('.app-select-trigger')!.click();
    await fixture.whenStable();
    const option = Array.from(document.querySelectorAll<HTMLElement>('.app-select-panel .app-option')).find(o => o.textContent?.trim() === 'Hall A');
    option!.click();
    await fixture.whenStable();

    fixture.componentInstance.results.set([{id: 'c', name: 'Hall C'}]);
    await fixture.whenStable();

    expect(fixture.componentInstance.picked.value).toEqual(['a']);
    expect(element.querySelector('.app-select-chip-label')?.textContent?.trim()).toBe('Hall A');
  });

  it('shows a chosen option by its selectedLabel, and lists it by its own text', async () => {
    TestBed.configureTestingModule({imports: [ChosenLabelHostComponent], providers: provideJuicebarTesting()});
    const fixture = TestBed.createComponent(ChosenLabelHostComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const chips = Array.from(element.querySelectorAll('.app-select-chip-label')).map(chip => chip.textContent?.trim());
    expect(chips).toEqual(['DE', 'AT']);

    element.querySelector<HTMLButtonElement>('.app-select-trigger')!.click();
    await fixture.whenStable();
    const listed = Array.from(document.querySelectorAll<HTMLElement>('.app-select-panel .app-option-label')).map(o => o.textContent?.trim());
    expect(listed).toEqual(['ch:de', 'ch:at']);
  });

  it('takes one chosen value out with its chip\'s ×, as ng-select did', async () => {
    TestBed.configureTestingModule({imports: [ChosenLabelHostComponent], providers: provideJuicebarTesting()});
    const fixture = TestBed.createComponent(ChosenLabelHostComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelectorAll<HTMLElement>('.app-select-chip-remove')[0].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.picked.value).toEqual(['ch:at']);
    expect(document.querySelector('.app-select-panel')).toBeNull();
  });

  it('with hideSelected lists only the options not chosen, and a clearable multiple select empties with its ×', async () => {
    TestBed.configureTestingModule({imports: [HideSelectedHostComponent], providers: provideJuicebarTesting()});
    const fixture = TestBed.createComponent(HideSelectedHostComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLElement>('.app-select-trigger')!.click();
    await fixture.whenStable();
    const listed = Array.from(document.querySelectorAll('.app-select-panel .app-option')).map(o => o.textContent?.trim());
    expect(listed).toEqual(['Hall B', 'Hall C']);
    element.querySelector<HTMLElement>('.app-select-clear')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.picked.value).toEqual([]);
    expect(element.querySelector('.app-select-clear')).toBeNull();
  });
});

@Component({
  imports: [SelectComponent, OptionComponent, SelectHeaderDirective],
  template: `
    <app-select [value]="picked()" (selectionChange)="picked.set($event.value)" [multiple]="true" [bulkActions]="false">
      <ng-template appSelectHeader>
        <div class="app-select-multi-actions">
          <button type="button" class="app-select-action-btn pick-all" (click)="picked.set(['a', 'b'])">Take both</button>
        </div>
      </ng-template>
      <app-option value="a">Hall A</app-option>
      <app-option value="b">Hall B</app-option>
    </app-select>
  `,
})
class HeaderHostComponent {
  picked = signal<string[]>([]);
}

describe('SelectComponent: a project\'s own header above the options', () => {
  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('shows the header in the panel, as ng-select\'s header template did, and leaves what its buttons do to the project', async () => {
    TestBed.configureTestingModule({imports: [HeaderHostComponent], providers: provideJuicebarTesting()});
    const fixture = TestBed.createComponent(HeaderHostComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(document.querySelector('.pick-all')).toBeNull();
    element.querySelector<HTMLButtonElement>('.app-select-trigger')!.click();
    await fixture.whenStable();

    const panel = document.querySelector<HTMLElement>('.app-select-panel')!;
    // The project's buttons only: the select's own "Select all" / "Clear all" are switched off here
    expect(Array.from(panel.querySelectorAll('.app-select-action-btn')).map(b => b.textContent?.trim())).toEqual(['Take both']);
    expect(panel.querySelector('.pick-all')!.compareDocumentPosition(panel.querySelector('.app-select-options')!)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    panel.querySelector<HTMLButtonElement>('.pick-all')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.picked()).toEqual(['a', 'b']);
    expect(Array.from(element.querySelectorAll('.app-select-chip-label')).map(chip => chip.textContent?.trim())).toEqual(['Hall A', 'Hall B']);
  });
});
