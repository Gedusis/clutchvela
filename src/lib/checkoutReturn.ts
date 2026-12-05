import { readSelection } from "../../supabase/functions/_shared/selection";
import { readSessionValue, writeSessionValue } from "./supportState";

const fields = ["game", "service", "region", "mode", "addons", "priority", "wins", "winRank", "winRR", "winRating", "fromRating", "toRating", "from", "to", "map", "bundle"];
export const isOrderId = (id: string | null | undefined): id is string => Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

/** Restore product options only. Never copy checkout contact details or credentials. */
export function calculatorReturnPath(query: string | null | undefined) {
  if (!query || query.length > 1800) return "/configure#calculator";
  try {
    readSelection(query);
    const source = new URLSearchParams(query), clean = new URLSearchParams();
    for (const field of fields) if (source.has(field)) clean.set(field, source.get(field)!);
    return "/configure?" + clean.toString() + "#calculator";
  } catch { return "/configure#calculator"; }
}
export function rememberCheckoutSelection(id: string, query: string) {
  const path = calculatorReturnPath(query);
  if (isOrderId(id) && path.startsWith("/configure?")) writeSessionValue("cv-checkout-return:" + id, path.slice("/configure?".length, -"#calculator".length));
}
export function cachedCalculatorPath(id: string | null | undefined) {
  return calculatorReturnPath(isOrderId(id) ? readSessionValue("cv-checkout-return:" + id) : null);
}
