import type { Tables } from "@/integrations/supabase/types";

export type OrderRow = Tables<"orders"> & { checkout_selection?: string | null };

export const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  pending:     { label: "Pending payment",  className: "bg-muted text-muted-foreground border-border" },
  paid:        { label: "Paid — queued",    className: "bg-accent/15 text-accent border-accent/30" },
  in_progress: { label: "In progress",      className: "bg-primary/15 text-primary-glow border-primary/30" },
  completed:   { label: "Completed",        className: "bg-success/15 text-success border-success/30" },
  cancelled:   { label: "Cancelled",        className: "bg-destructive/15 text-destructive border-destructive/30" },
  refunded:    { label: "Refunded",         className: "bg-muted text-muted-foreground border-border" },
};