import { Injectable, Injector, inject, Type } from '@angular/core';
import { Dialog, DialogConfig, DialogRef } from '@angular/cdk/dialog';
import { hasModifierKey } from '@angular/cdk/keycodes';
import { createGlobalPositionStrategy } from '@angular/cdk/overlay';

export { DialogRef, DialogConfig } from '@angular/cdk/dialog';
export { DIALOG_DATA } from '@angular/cdk/dialog';

/**
 * The panel class of a dialog that stays a card on a phone. A dialog's component can ask for it itself:
 * `dialogRef.addPanelClass(DIALOG_CARD_CLASS)`, as the confirmation dialog does.
 */
export const DIALOG_CARD_CLASS = 'app-dialog-panel--card';

/** The panel class of a dialog opened with `position: 'top'` */
const DIALOG_TOP_CLASS = 'app-dialog-panel--top';
/** How far a dialog opened with `position: 'top'` sits below the top of the screen: the old juicebox modal's margin */
const DIALOG_TOP_OFFSET = '1.75rem';

export interface AppDialogConfig<D = any, R = any> extends DialogConfig<D, DialogRef<R>> {
  /**
   * With `disableClose`, a backdrop click doesn't close the dialog but Esc still does (with no result), as NgbModal's
   * `backdrop: 'static'` did in the old juicebox. `false` blocks Esc too, like NgbModal's `keyboard: false`.
   */
  closeOnEscape?: boolean;
  /**
   * On a phone (600px and below) a dialog takes the whole screen, with its buttons at the bottom. `'card'` keeps a
   * small one, a question or a notice, as a card over the page.
   */
  phone?: 'screen' | 'card';
  /**
   * Where the dialog sits on a larger screen: in the middle (the default), or near the top, as the old juicebox's
   * modals did. A dialog whose height changes while it is open, one with tabs, keeps its top edge and its tabs in
   * place at the top. On a phone it still takes the whole screen.
   */
  position?: 'center' | 'top';
}

@Injectable({
  providedIn: 'root'
})
export class DialogService {
  private dialog = inject(Dialog);
  private injector = inject(Injector);

  open<T, D = any, R = any>(
    component: Type<T>,
    config?: AppDialogConfig<D, R>
  ): DialogRef<R> {
    const { closeOnEscape = true, phone, position, ...dialogConfig } = config ?? {};
    const top = position === 'top';
    // `panelClass` may be one class or a list
    const panelClass = dialogConfig.panelClass;
    const dialogRef = this.dialog.open<R, D, T>(component, {
      ...dialogConfig,
      ...(top && !dialogConfig.positionStrategy
        ? { positionStrategy: createGlobalPositionStrategy(this.injector).centerHorizontally().top(DIALOG_TOP_OFFSET) }
        : {}),
      panelClass: [
        'app-dialog-panel',
        ...(phone === 'card' ? [DIALOG_CARD_CLASS] : []),
        ...(top ? [DIALOG_TOP_CLASS] : []),
        ...(Array.isArray(panelClass) ? panelClass : panelClass ? [panelClass] : []),
      ]
    });

    if (dialogConfig.disableClose && closeOnEscape) {
      dialogRef.keydownEvents.subscribe(event => {
        if (event.key === 'Escape' && !hasModifierKey(event)) dialogRef.close();
      });
    }
    return dialogRef;
  }

  closeAll(): void {
    this.dialog.closeAll();
  }
}
