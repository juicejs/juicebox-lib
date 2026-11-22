import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
} from '../../../../ui-components';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CommerceService} from '../commerce.service';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';

/** How the dialog was closed: `true` once the field is added, `false` by Cancel, nothing by the ×, `'outside'` by a click outside or Escape */
export type AddAttributeResult = boolean | 'outside';

/**
 * "Add attribute": installs a `juicecommerce:commerce:attribute` configuration from a name (lowercase letters and
 * digits, at most 15), a label, a type and, for a dropdown, its values separated by commas. `required` goes out empty
 * where the switch was never touched, as the old dialog sent it.
 */
@Component({
  selector: 'app-add-attribute-dialog',
  templateUrl: './add-attribute-dialog.component.html',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    ErrorComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    ButtonComponent,
    PromiseButtonDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class AddAttributeDialogComponent {
  private readonly service = inject(CommerceService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject<DialogRef<AddAttributeResult>>(DialogRef);
  private readonly i18n = inject(CommerceTranslationPipe);

  protected readonly types = ['text', 'number', 'date', 'dropdown'];
  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required, Validators.maxLength(15), Validators.pattern(/^[a-z0-9]+$/)]}),
    label: new FormControl('', {nonNullable: true, validators: Validators.required}),
    datatype: new FormControl('', {nonNullable: true, validators: Validators.required}),
    values: new FormControl('', {nonNullable: true}),
    required: new FormControl<boolean | ''>('', {nonNullable: true}),
  });
  protected readonly addPromise = signal<Promise<void> | null>(null);

  constructor() {
    // A click outside and Escape close the dialog without the tab being read again (the old dialog's dismiss)
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.dialogRef.close('outside'));
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.dialogRef.close('outside');
    });
  }

  protected add(): void {
    this.form.markAllAsTouched();
    this.addPromise.set(this.create());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  private async create(): Promise<void> {
    if (this.form.invalid) return;
    const result = await this.service.createAttribute(this.form.getRawValue());
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), result?.error);
      return;
    }
    this.dialogRef.close(true);
  }
}
