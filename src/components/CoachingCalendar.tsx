import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import { localDate } from "@/lib/trainingPlan";
const db = supabase as SupabaseClient;
type Slot = {
  id: string;
  starts_at: string;
  game: string;
  coach_name?: string;
};

export function CoachingCalendar({
  replace,
  onBooked,
  onStop,
}: {
  replace: string | null;
  onBooked: () => void;
  onStop: () => void;
}) {
  const { user, isAdmin, isSupport } = useAuth();
  const { t, language } = useLocale();
  const staff = isAdmin || isSupport;
  const [offset, setOffset] = useState(0),
    [game, setGame] = useState("valorant"),
    [date, setDate] = useState(localDate());
  const [slots, setSlots] = useState<Slot[]>([]),
    [time, setTime] = useState("");
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = new Date(),
    start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset * 7,
    );
  const from = start.toISOString(),
    until = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 7,
    ).toISOString();
  const dates = Array.from(
    { length: 7 },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12),
  );
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSlots([]);
    const query = staff
      ? db
          .from("coaching_slots")
          .select("id,starts_at,game")
          .eq("coach_id", user!.id)
          .gte("starts_at", from)
          .lt("starts_at", until)
          .order("starts_at")
      : db.rpc("available_coaching_slots", {
          _game: game,
          _from: from,
          _until: until,
        });
    Promise.resolve(query).then(({ data, error }) => {
      if (!active) return;
      if (error) setError(t("experience.loadError"));
      else setSlots(data || []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [staff, user, from, until, game, revision, t]);
  async function book(slot: Slot) {
    if (busy) return;
    setBusy(true);
    setError("");
    const result = await db.rpc("book_coaching_slot", {
      _slot: slot.id,
      _timezone: zone,
      _replace: replace,
    });
    setBusy(false);
    setRevision((v) => v + 1);
    if (result.error) setError(t("finish.slotUnavailable"));
    else onBooked();
  }
  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError("");
    const parsed = new Date(time);
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.getTime() < Date.now() + 30 * 60 * 1000
    ) {
      setError(t("finish.futureSlot"));
      setBusy(false);
      return;
    }
    const result = await db
      .from("coaching_slots")
      .insert({ coach_id: user.id, starts_at: parsed.toISOString(), game });
    setBusy(false);
    if (result.error) setError(t("finish.slotConflict"));
    else {
      setTime("");
      setRevision((v) => v + 1);
    }
  }
  const selected = slots.filter(
    (slot) =>
      localDate(new Date(slot.starts_at)) === date && slot.game === game,
  );
  return (
    <section
      id="coaching-calendar"
      className="mb-6 rounded-xl border border-border bg-background/50 p-4 sm:p-5"
    >
      <h3 className="flex items-center gap-2 text-lg font-bold">
        <CalendarDays size={20} className="text-accent" />
        {t(
          staff
            ? "finish.publishSlots"
            : replace
              ? "finish.chooseNewSlot"
              : "finish.availableSlots",
        )}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        30 min · {zone} · {t("finish.timesLocal")}
      </p>
      {!staff && <p className="mt-2 text-sm text-muted-foreground">{t("finish.bookingScope")}</p>}
      {replace && (
        <Button variant="ghost" onClick={onStop} className="my-2">
          {t("finish.stopReschedule")}
        </Button>
      )}
      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label={t("training.yourGame")}
          className="rounded-lg border border-border bg-background p-3 text-sm"
          value={game}
          onChange={(event) => setGame(event.target.value)}
        >
          <option value="valorant">Valorant</option>
          <option value="cs2">CS2</option>
        </select>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            disabled={offset === 0}
            onClick={() => {
              setOffset((v) => v - 1);
              setDate(
                localDate(
                  new Date(
                    start.getFullYear(),
                    start.getMonth(),
                    start.getDate() - 7,
                  ),
                ),
              );
            }}
            aria-label={t("finish.previousWeek")}
          >
            <ChevronLeft size={18} />
          </Button>
          <span className="text-sm">
            {start.toLocaleDateString(language, {
              month: "short",
              day: "numeric",
            })}
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={offset === 12}
            onClick={() => {
              setOffset((v) => v + 1);
              setDate(
                localDate(
                  new Date(
                    start.getFullYear(),
                    start.getMonth(),
                    start.getDate() + 7,
                  ),
                ),
              );
            }}
            aria-label={t("finish.nextWeek")}
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>
      <div
        role="group"
        aria-label={t("finish.availableSlots")}
        className="grid grid-cols-4 gap-2 sm:grid-cols-7"
      >
        {dates.map((day) => (
          <button
            key={localDate(day)}
            data-date={localDate(day)}
            type="button"
            aria-pressed={date === localDate(day)}
            onClick={() => setDate(localDate(day))}
            className="min-h-16 rounded-lg border border-border p-2 text-sm transition hover:border-accent/50 aria-pressed:border-accent aria-pressed:bg-accent/10"
          >
            <span className="block text-muted-foreground">
              {day.toLocaleDateString(language, { weekday: "short" })}
            </span>
            <b>{day.getDate()}</b>
            <span className="ml-1 text-xs text-accent">
              {slots.filter(
                (slot) =>
                  localDate(new Date(slot.starts_at)) === localDate(day) &&
                  slot.game === game,
              ).length || ""}
            </span>
          </button>
        ))}
      </div>
      <div
        className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        aria-busy={loading}
      >
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("common.loading")}
          </p>
        ) : (
          selected.map((slot) => (
            <div
              key={slot.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <div>
                <time className="font-bold">
                  {new Date(slot.starts_at).toLocaleTimeString(language, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                {slot.coach_name && (
                  <p className="text-sm text-muted-foreground">
                    {slot.coach_name}
                  </p>
                )}
              </div>
              {staff ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const result = await db
                      .from("coaching_slots")
                      .delete()
                      .eq("id", slot.id);
                    setBusy(false);
                    if (result.error) setError(t("experience.loadError"));
                    else setRevision((v) => v + 1);
                  }}
                >
                  {t("finish.removeSlot")}
                </Button>
              ) : (
                <Button disabled={busy} onClick={() => book(slot)}>
                  {t(replace ? "finish.reschedule" : "finish.bookSlot")}
                </Button>
              )}
            </div>
          ))
        )}
        {!loading && !selected.length && (
          <p className="col-span-full text-sm text-muted-foreground">
            {t("finish.noSlots")}
          </p>
        )}
      </div>
      {staff && (
        <form
          className="mt-6 flex flex-wrap items-end gap-3 border-t border-border pt-5"
          onSubmit={publish}
        >
          <label className="text-sm">
            {t("experience.preferredTime")}
            <input
              type="datetime-local"
              required
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-2 block max-w-full rounded-lg border border-border bg-background p-3"
            />
          </label>
          <Button disabled={busy}>{t("finish.publishSlot")}</Button>
          <p className="w-full text-sm text-muted-foreground">
            {t("finish.slotNotice")}
          </p>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
