import {Component, ElementRef, inject, OnInit, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
} from '../../../../ui-components';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {BILLBOARDS_URL} from '../billboards-shared';
import {BillboardsService} from '../billboards.service';
import {BillboardsTranslationPipe} from '../i18n/billboards.translation';
import {BILLBOARDS_LISTING_STATE} from '../listing/billboards-listing.state';
import {billboardCreateData} from './billboard-create-data';

/**
 * The page that creates a billboard from its title in the admin's language. "Create" (or Enter in the field) sends it
 * with its slug, the staff member's organisation and the Home header part; once the backend accepts it the listing
 * opens. Leaving with the title changed and not created asks first.
 */
@Component({
  selector: 'app-billboard-create',
  templateUrl: './billboard-create.component.html',
  styleUrl: './billboard-create.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    ErrorComponent,
    InputDirective,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardCreateComponent implements OnInit {
  private readonly service = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly listingStates = inject(ListingStateService);
  private readonly router = inject(Router);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly createButton = viewChild.required('createButton', {read: ElementRef<HTMLButtonElement>});

  /** The title; leaving after it was changed by hand, and before the backend accepted it, asks first */
  readonly form = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: Validators.required}),
  });
  protected readonly sending = signal(false);

  ngOnInit(): void {
    this.juicebox.navigationEvent({
      location: String(this.i18n.transform('billboards')),
      subject: String(this.i18n.transform('create_billboard')),
      link: BILLBOARDS_URL,
    });
  }

  /** Enter in the field creates, as "Create" does */
  protected onEnter(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    this.createButton().nativeElement.click();
  }

  /**
   * Marks the title touched and sends nothing while it is empty. Accepted, the page counts as unchanged and the
   * listing opens afresh, without a notice; refused or unanswered, the error shows and the page stays as it is.
   */
  async create(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.sending()) return;
    this.sending.set(true);
    try {
      const title = this.form.controls.title.value;
      // The fallback organisation is sent, not written into the signed-in staff member
      const organisationId: string | undefined = this.juicebox.getUser()?.organisation_id;
      const data = billboardCreateData(title, this.juicebox.slugify(title), this.language, organisationId);
      const result = await this.service.createBillboard(data).catch(() => null);
      if (!result?.success) {
        this.juicebox.showToast('error', String(this.i18n.transform('error')), result?.error ? String(result.error) : undefined);
        return;
      }
      this.form.markAsPristine();
      this.listingStates.forget(BILLBOARDS_LISTING_STATE);
      await this.router.navigateByUrl(BILLBOARDS_URL);
    } finally {
      this.sending.set(false);
    }
  }
}
