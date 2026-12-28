import { useEffect, useId, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, Gift, Users, Coins, Loader2, CheckCircle2, Clock3, Receipt } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLocale } from "@/i18n/LocaleContext";

type Stats = {
  code: string;
  referredCount: number;
  earned: number;
};

type Row = {
  id: string;
  status: string;
  credit_amount: number;
  created_at: string;
  order_id: string | null;
  referred_user_id: string;
};

export const ReferralPanel = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const linkId = useId();
  const [stats, setStats] = useState<Stats | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: prof } = await supabase
        .from("profiles")
        .select("referral_code, referred_count, referral_credits_earned")
        .eq("user_id", user.id)
        .maybeSingle();
      const { data: refs } = await supabase
        .from("referrals")
        .select("id, status, credit_amount, created_at, order_id, referred_user_id")
        .eq("referrer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (prof) {
        setStats({
          code: prof.referral_code ?? "",
          referredCount: prof.referred_count ?? 0,
          earned: Number(prof.referral_credits_earned ?? 0),
        });
      }
      setRows((refs ?? []) as Row[]);
      setLoading(false);
    })();
  }, [user]);

  const link = stats?.code
    ? `${window.location.origin}/auth?mode=signup&ref=${stats.code}`
    : "";

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: t("referral.toastCopiedTitle"), description: t("referral.toastCopiedDesc") });
    } catch {
      toast({ title: t("referral.toastCopyFailed"), variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center rounded-2xl border border-border bg-card/40 p-10">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
      </div>
    );
  }
  if (!stats) return null;

  return (
    <div className="rounded-2xl border border-border bg-card/60 p-6 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-accent/15 p-2 text-accent"><Gift className="h-5 w-5" /></div>
        <div>
          <h3 className="text-lg font-bold">{t("referral.title")}</h3>
          <p className="text-sm text-muted-foreground">{t("referral.subtitle")}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-background/50 p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground"><Users className="h-3.5 w-3.5" /> {t("referral.friendsJoined")}</div>
          <div className="mt-1 text-2xl font-extrabold">{stats.referredCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-background/50 p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground"><Coins className="h-3.5 w-3.5" /> {t("referral.creditEarned")}</div>
          <div className="mt-1 text-2xl font-extrabold">€{stats.earned.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-border bg-background/50 p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{t("referral.yourCode")}</div>
          <div className="mt-1 flex items-center gap-2">
            <div className="text-xl font-extrabold tracking-wider">{stats.code}</div>
            <Button size="icon" variant="outline" aria-label={t("referral.copyBtn") + ": " + t("referral.yourCode")} className="h-7 w-7" onClick={() => copy(stats.code)}><Copy className="h-3.5 w-3.5" /></Button>
          </div>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor={linkId} className="text-xs uppercase tracking-wide text-muted-foreground">{t("referral.yourLink")}</label>
        <div className="mt-2 flex flex-wrap gap-2">
          <Input id={linkId} readOnly value={link} className="min-h-11 min-w-0 flex-[1_1_12rem] font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
          <Button variant="default" onClick={() => copy(link)} className="min-h-11 shrink-0 gap-2 [white-space:nowrap] [overflow-wrap:normal]"><Copy className="h-4 w-4" /> {t("referral.copyBtn")}</Button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">{t("referral.recentActivity")}</div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-background/40">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between px-4 py-2 text-sm">
                <span className="capitalize text-muted-foreground">{r.status === "earned" ? t("referral.orderCompleted") : t("referral.friendSignedUp")}</span>
                <span className="font-semibold">{r.credit_amount > 0 ? `+€${Number(r.credit_amount).toFixed(2)}` : "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6">
        <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
          <Receipt className="h-3.5 w-3.5" /> {t("referral.historyTitle")}
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-background/40">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("referral.tableOrder")}</TableHead>
                <TableHead>{t("referral.tableStatus")}</TableHead>
                <TableHead className="text-right">{t("referral.tableCredited")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.filter((row) => row.order_id || row.status === "earned").length > 0 ? (
                rows
                  .filter((row) => row.order_id || row.status === "earned")
                  .map((row) => {
                    const earned = row.status === "earned";

                    return (
                      <TableRow key={`${row.id}-history`}>
                        <TableCell>
                          <div className="font-medium text-foreground">{row.order_id ? `#${row.order_id.slice(0, 8).toUpperCase()}` : t("referral.pendingOrder")}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(row.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
                            {earned ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <Clock3 className="h-3.5 w-3.5 text-muted-foreground" />}
                            {earned ? t("referral.credited") : t("referral.pending")}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {earned ? `+€${Number(row.credit_amount).toFixed(2)}` : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                    {t("referral.emptyHistory")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};
