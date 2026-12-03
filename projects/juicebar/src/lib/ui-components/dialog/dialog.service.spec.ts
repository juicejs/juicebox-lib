import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DIALOG_CARD_CLASS, DialogService } from './dialog.service';
import { ConfirmationDialogComponent } from '../../core/shared/components/confirmation-dialog/confirmation-dialog.component';
import { provideJuicebarTesting } from '../../../testing/juicebar-testing';

@Component({ template: '<p class="plain-dialog">Hello</p>' })
class PlainDialogComponent {}

describe('DialogService', () => {
  let dialog: DialogService;

  const panel = () => document.querySelector<HTMLElement>('.app-dialog-panel')!;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideJuicebarTesting() });
    dialog = TestBed.inject(DialogService);
  });

  afterEach(() => dialog.closeAll());

  it('opens a dialog that takes the whole screen on a phone', () => {
    dialog.open(PlainDialogComponent);

    expect(panel().classList).not.toContain(DIALOG_CARD_CLASS);
  });

  it('keeps a dialog a card on a phone when asked, next to its own panel classes', () => {
    dialog.open(PlainDialogComponent, { phone: 'card', panelClass: 'my-dialog' });

    expect(panel().classList).toContain(DIALOG_CARD_CLASS);
    expect(panel().classList).toContain('my-dialog');
  });

  it('opens a dialog in the middle of the screen', () => {
    dialog.open(PlainDialogComponent);
    TestBed.tick(); // the overlay is positioned after it is drawn

    expect(panel().parentElement!.style.alignItems).toBe('center');
    expect(panel().style.marginTop).toBe('');
  });

  it('opens a dialog near the top when asked, as the old modals sat, so its top edge stays while its height changes', () => {
    dialog.open(PlainDialogComponent, { position: 'top' });
    TestBed.tick();

    expect(panel().parentElement!.style.alignItems).toBe('flex-start');
    expect(panel().style.marginTop).toBe('1.75rem');
    expect(panel().classList).toContain('app-dialog-panel--top');
  });

  it('keeps the confirmation dialog a card however it is opened', () => {
    dialog.open(ConfirmationDialogComponent, { data: { message: 'delete this' } });

    expect(panel().classList).toContain(DIALOG_CARD_CLASS);
  });
});
