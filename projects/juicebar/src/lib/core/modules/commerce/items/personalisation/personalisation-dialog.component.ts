import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject} from '@angular/core';
import {FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {inLanguage} from '../../commerce-shared';
import {Article, Person} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';

export interface PersonalisationDialogData {
  article: Article;
  /** One person is asked for each unit */
  quantity: number;
}

/**
 * "Personalisation": a person for each unit of a personalised article, each with first name, last name and e-mail
 * address required and a phone. Closes with the persons; the × closes it with nothing, and then nothing is added.
 */
@Component({
  selector: 'app-personalisation-dialog',
  templateUrl: './personalisation-dialog.component.html',
  styleUrl: './personalisation-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class PersonalisationDialogComponent {
  private readonly dialogRef = inject<DialogRef<Person[]>>(DialogRef);
  private readonly data = inject<PersonalisationDialogData>(DIALOG_DATA);
  private readonly language = inject(JuiceboxService).getLanguage();

  protected readonly articleName = inLanguage(this.data.article.name, this.language);
  protected readonly articleDescription = inLanguage(this.data.article.shortDescription, this.language);
  protected readonly persons = new FormArray(Array.from({length: this.data.quantity}, () => new FormGroup({
    firstname: new FormControl('', {nonNullable: true, validators: Validators.required}),
    lastname: new FormControl('', {nonNullable: true, validators: Validators.required}),
    email: new FormControl('', {nonNullable: true, validators: [Validators.required, Validators.email]}),
    phone: new FormControl('', {nonNullable: true}),
  })));

  protected submit(): void {
    this.dialogRef.close(this.persons.getRawValue());
  }
}
