import {ActivatedRoute} from '@angular/router';
import {TranslationPipe} from '../../shared/pipes/TranslationPipe';
import {ConfigurationService} from '../../shared/services/configuration.service';
import {Order, OrderSearchTerm, Texts, WorkflowDefinition} from './commerce.types';

/** The listing's address, where the breadcrumb leads back */
export const COMMERCE_URL = '/main/commerce';

/** The payment methods the listing filters by, as the old juicebox listed them */
export const PAYMENT_METHODS = ['stripe-payments', 'zero-payments', 'paypal-payments', 'cash-payments', 'invoice-payment'] as const;

/** The opened order's id, from the tab's parent route */
export function orderIdOf(route: ActivatedRoute): string | null {
  return route.parent?.snapshot.paramMap.get('id') ?? null;
}

/** A text in the admin's language: the language's own, else the first one kept; a single text as it is */
export function inLanguage(texts: Texts | undefined | null, language: string): string {
  if (texts == null) return '';
  if (typeof texts === 'string') return texts;
  return texts[language] ?? Object.values(texts)[0] ?? '';
}

/** A filter's term, as the old juicebox's `prepareSearchTerm` made it */
export function searchTerm(property: string, term: string): OrderSearchTerm {
  return {property, term, fullText: true, language: false, languages: null};
}

/**
 * The workflows of the schemas `workflows:workflow`, `workflows:marketplace` and `workflow`, in that order, as the old
 * listing took them: none where the first can't be read, only the first's where another can't.
 */
export async function loadWorkflows(configuration: ConfigurationService): Promise<WorkflowDefinition[]> {
  // Read together; the old listing's rules apply to the answers
  const [first, marketplace, other] = await Promise.all(
    ['workflows:workflow', 'workflows:marketplace', 'workflow'].map(schema => configuration.getBySchema(schema)));
  if (!first?.success) return [];
  const workflows: WorkflowDefinition[] = first.payload ?? [];
  if (!marketplace?.success || !other?.success) return workflows;
  return [...workflows, ...(marketplace.payload ?? []), ...(other.payload ?? [])];
}

/**
 * How an order was paid, as the Details tab shows it: a vendor order's wallet, else the wallet of the first card
 * charge, else the first method type of the payment or of its authorisation, else the payment method's key.
 */
export function paymentMethodOf(order: Order): string | null {
  const payment = order.payment;
  if (!payment?.method) return null;
  return payment.wallet_type
    || payment.authorisation?.charges?.data?.[0]?.payment_method_details?.card?.wallet?.type
    || payment.payment_method_types?.[0]
    || payment.authorisation?.payment_method_types?.[0]
    || payment.method;
}

/** A state's name in the admin's language where the dictionary has one, else as it is stored */
export function stateName(i18n: TranslationPipe, state: string | undefined | null): string {
  if (!state) return '';
  const text = i18n.transform(state);
  return typeof text === 'string' && text && !text.startsWith('@') ? text : state;
}

/** The media type of the invoices and tickets the backend sends */
export const PDF = 'application/pdf';
