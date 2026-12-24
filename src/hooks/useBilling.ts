import {useLocale} from "@/i18n/LocaleContext";
import {isBillingCurrency, paymentQuote} from "../../supabase/functions/_shared/payments";

export function useBilling() {
  const {currency, language, languages} = useLocale();
  // The other storefront currencies remain estimates. Always show the actual
  // billing currency in the form, including when falling back to EUR.
  const code = isBillingCurrency(currency) ? currency : "EUR";
  const formatter = new Intl.NumberFormat(languages.find(l => l.code === language)?.intlLocale, {
    style: "currency", currency: code,
  });
  const quote = (euros: number) => paymentQuote(euros, code);
  const formatCents = (cents: number) => formatter.format(cents / 100);
  const format = (euros: number) => formatCents(quote(euros).cents);
  return {code, quote, format, formatCents, fallback: code !== currency};
}
