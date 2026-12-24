import {useId} from "react";
import {useLocale} from "@/i18n/LocaleContext";
import {Label} from "@/components/ui/label";
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "@/components/ui/select";
import {centsPerEuro, isBillingCurrency} from "../../supabase/functions/_shared/payments";

export function CheckoutCurrency({disabled}: {disabled: boolean}) {
  const id = useId();
  const {currency, setCurrency, t} = useLocale();
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <Label htmlFor={id}>{t("payment.billingCurrency")}</Label>
    <Select disabled={disabled} value={isBillingCurrency(currency) ? currency : "EUR"}
      onValueChange={value => { if (isBillingCurrency(value)) setCurrency(value); }}>
      <SelectTrigger id={id} className="min-h-11 w-28 hover:border-accent focus-visible:ring-2">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.keys(centsPerEuro).map(code =>
          <SelectItem className="min-h-11" key={code} value={code}>{code}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>;
}
