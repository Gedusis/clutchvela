import type { Tables } from "@/integrations/supabase/types";

// Customer contact fields are available only through the owner/admin receipt view.
export const sharedOrderFields = "id,order_number,user_id,booster_id,game,region,mode,from_rank,to_rank,from_rank_index,to_rank_index,add_ons,priority,total_price,status,created_at,updated_at,paid_at,progress_pct,eta_at,closed_at,checkout_selection,payment_cents,payment_currency,notes";
export type OrderRow = Omit<Tables<"order_receipts">, "contact_email" | "discord_handle" | "checkout_selection"> &
  Partial<Pick<Tables<"orders">, "notes" | "contact_email" | "discord_handle" | "checkout_selection">>;

// Receipts always show the amount originally billed, even after a locale switch.
export function formatOrderTotal(order: Pick<OrderRow, "payment_currency" | "payment_cents" | "total_price">, language: string) {
  const amount = order.payment_cents == null ? Number(order.total_price) : order.payment_cents / 100;
  return formatBilledAmount(amount, order.payment_currency ?? "eur", language);
}

export function formatBilledAmount(amount: number, code: string, language: string) {
  const currency = code.toUpperCase();
  return new Intl.NumberFormat(language, {
    style: "currency", currency, currencyDisplay: currency === "EUR" ? "symbol" : "code",
  }).format(amount);
}

export const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  pending:     { label: "Pending payment",  className: "bg-muted text-muted-foreground border-border" },
  paid:        { label: "Paid — queued",    className: "bg-accent/15 text-accent border-accent/30" },
  in_progress: { label: "In progress",      className: "bg-primary/15 text-primary-glow border-primary/30" },
  completed:   { label: "Completed",        className: "bg-success/15 text-success border-success/30" },
  cancelled:   { label: "Cancelled",        className: "bg-destructive/15 text-destructive border-destructive/30" },
  refunded:    { label: "Refunded",         className: "bg-muted text-muted-foreground border-border" },
};
