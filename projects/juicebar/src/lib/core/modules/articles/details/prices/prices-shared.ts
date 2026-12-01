import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {Currency, currencies} from '../../currencies';

/** One price term, a configuration of the schema `pricing:term` */
export interface PriceTerm {
  key: string;
  name?: string;
  currency?: string;
  [key: string]: unknown;
}

/** The currencies by their code in lower case, to find a price's currency in any case */
const CURRENCIES_BY_CODE = new Map<string, Currency>(currencies.map(currency => [currency.iso.toLowerCase(), currency]));

/** A price's currency in the list, by its code in any case */
export function currencyOf(code: string | null | undefined): Currency | undefined {
  return code ? CURRENCIES_BY_CODE.get(code.toLowerCase()) : undefined;
}

/** The price terms, the configurations of the schema `pricing:term`; none where they can't be read */
export async function loadPriceTerms(configuration: ConfigurationService): Promise<PriceTerm[]> {
  const result = await configuration.getBySchema('pricing:term');
  return result?.success ? result.payload ?? [] : [];
}

/** An amount with two decimals, followed by the currency's symbol where the list has one */
export function amountText(amount: number, currency: string | null | undefined): string {
  const symbol = currencyOf(currency)?.symbol;
  const text = Number(amount).toFixed(2);
  return symbol ? text + ' ' + symbol : text;
}
