import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
const db = supabase as SupabaseClient;
type Session = {
  id: string;
  user_id: string;
  requested_at: string;
  updated_at: string;
  game: string;
  status: string;
  timezone: string;
};
export function CoachingSessions() {
  const { user, isAdmin, isSupport } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState<Session[]>([]),
    [time, setTime] = useState(""),
    [game, setGame] = useState("valorant"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const staff = isAdmin || isSupport;
  useEffect(() => {
    if (!user) return;
    let active = true;
    setRows([]);
    setError("");
    const query = db
      .from("coaching_sessions")
      .select("*")
      .order("requested_at", { ascending: false })
      .limit(30);
    if (!staff) query.eq("user_id", user.id);
    const refresh = () =>
      query.then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        else
          setRows((current) => {
            const merged = new Map(
              (data || []).map((row) => [row.id, row as Session]),
            );
            for (const row of current) {
              const fetched = merged.get(row.id);
              if (!fetched || row.updated_at > fetched.updated_at)
                merged.set(row.id, row);
            }
            return [...merged.values()]
              .sort((a, b) => b.requested_at.localeCompare(a.requested_at))
              .slice(0, 30);
          });
      });
    void refresh();
    const channel = supabase.channel("sessions-" + user.id + "-" + staff).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "coaching_sessions",
        ...(!staff ? { filter: "user_id=eq." + user.id } : {}),
      },
      ({ new: row }) => {
        if (!("id" in row)) return;
        setRows((current) =>
          [row as Session, ...current.filter((item) => item.id !== row.id)]
            .sort((a, b) => b.requested_at.localeCompare(a.requested_at))
            .slice(0, 30),
        );
      },
    );
    subscribeWithSnapshot(channel, refresh);
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user, staff]);
  async function request(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const requested = new Date(time);
      if (
        !Number.isFinite(requested.getTime()) ||
        requested.getTime() <= Date.now()
      )
        throw Error(t("experience.preferredTime"));
      const result = await db
        .from("coaching_sessions")
        .insert({
          user_id: user.id,
          requested_at: requested.toISOString(),
          timezone: zone,
          game,
        })
        .select("*")
        .single();
      if (result.error) throw result.error;
      setRows((current) => [
        result.data,
        ...current.filter((row) => row.id !== result.data.id),
      ]);
      setSent(true);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function decide(id: string, status: string) {
    if (!user || busy) return;
    setBusy(true);
    const { data, error } = await db
      .from("coaching_sessions")
      .update({ status, coach_id: status === "confirmed" ? user.id : null })
      .eq("id", id)
      .select("*")
      .single();
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setRows((current) => current.map((row) => (row.id === id ? data : row)));
  }
  if (!user || user.is_anonymous) return null;
  return (
    <section className="mb-8 rounded-2xl border border-border bg-card/70 p-6">
      <h2 className="mb-5 text-xl font-bold">
        {t("experience.requestSession")}
      </h2>
      {!staff && (
        <form onSubmit={request} className="flex flex-wrap items-end gap-4">
          <label className="text-sm">
            {t("experience.preferredTime")}
            <input
              type="datetime-local"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              required
              className="mt-2 block rounded-lg border border-border bg-background p-3"
            />
          </label>
          <select
            aria-label={t("training.yourGame")}
            value={game}
            onChange={(event) => setGame(event.target.value)}
            className="rounded-lg border border-border bg-background p-3"
          >
            <option value="valorant">Valorant</option>
            <option value="cs2">CS2</option>
          </select>
          <Button disabled={busy}>{t("experience.requestTime")}</Button>
          <span className="text-xs text-muted-foreground">
            30 min · {t("experience.timezone")} · {zone}
          </span>
        </form>
      )}
      {sent && (
        <p role="status" className="mt-4 text-sm text-accent">
          {t("experience.requestSent")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-5 grid gap-3">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 text-sm"
          >
            <span>
              {row.game.toUpperCase()} ·{" "}
              {new Date(row.requested_at).toLocaleString()}
              <br />
              <span className="text-xs text-muted-foreground">
                {t("experience." + row.status)}
              </span>
            </span>
            {staff && row.status === "requested" && (
              <div className="flex gap-2">
                <Button
                  disabled={busy}
                  size="sm"
                  onClick={() => decide(row.id, "confirmed")}
                >
                  {t("experience.confirmed")}
                </Button>
                <Button
                  disabled={busy}
                  size="sm"
                  variant="outline"
                  onClick={() => decide(row.id, "declined")}
                >
                  {t("experience.declined")}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
