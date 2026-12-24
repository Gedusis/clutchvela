import "./coaching-page.css";

import "./coaching-studio.css";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { CoachingSessions } from "@/components/CoachingSessions";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/i18n/LocaleContext";
import { toast } from "sonner";
type Clip = {
  id: string;
  user_id: string;
  title: string;
  game: string;
  storage_path: string;
  publication_consent: boolean;
};
type Note = {
  id: string;
  sender_id: string;
  message: string;
  at_seconds: number;
  created_at: string;
};
const db = supabase as SupabaseClient;

function StudioForm() {
  const { user, isAdmin, isSupport } = useAuth();
  const { t,language } = useLocale();
  const copy = (key: string) => t("training." + key);
  const [fileName,setFileName]=useState("");
  const [clips, setClips] = useState<Clip[]>([]);
  const [active, setActive] = useState<Clip | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [game, setGame] = useState("valorant");
  const [note, setNote] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [consent, setConsent] = useState(false);
  const [compareId, setCompareId] = useState(""),
    [compareSource, setCompareSource] = useState("");
  const activeId = active?.id,
    activePath = active?.storage_path;
  const file = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null);
  useEffect(()=>{if(file.current&&!file.current.value)setFileName("")},[clips.length]);
  useEffect(() => {
    if (!user) return;
    let current = true;
    setClips([]);
    setActive(null);
    const query = db
      .from("coaching_clips")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!isAdmin && !isSupport) query.eq("user_id", user.id);
    query.then(({ data, error }) => {
      if (!current) return;
      if (error) setError(error.message);
      else setClips(data || []);
    });
    return () => {
      current = false;
    };
  }, [user, isAdmin, isSupport]);
  useEffect(() => {
    setNotes([]);
    setSource("");
    setSeconds(0);
    setNote("");
    setCompareId("");
    setCompareSource("");
    if (!activeId || !activePath) return;
    let current = true;
    Promise.all([
      supabase.storage.from("coaching-clips").createSignedUrl(activePath, 3600),
      db
        .from("coaching_notes")
        .select("*")
        .eq("clip_id", activeId)
        .order("created_at"),
    ]).then(([url, comments]) => {
      if (!current) return;
      if (url.error || comments.error) {
        setError(url.error?.message || comments.error?.message || "");
        return;
      }
      setSource(url.data.signedUrl);
      setNotes((existing) =>
        [
          ...new Map(
            [...(comments.data || []), ...existing].map((row) => [row.id, row]),
          ).values(),
        ].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      );
    });
    const refreshNotes = () =>
      db
        .from("coaching_notes")
        .select("*")
        .eq("clip_id", activeId)
        .order("created_at")
        .then(({ data, error }) => {
          if (!current) return;
          if (error) {
            setError(error.message);
            return;
          }
          setNotes((existing) =>
            [
              ...new Map(
                [...(data || []), ...existing].map((row) => [
                  row.id,
                  row as Note,
                ]),
              ).values(),
            ].sort((a, b) => a.created_at.localeCompare(b.created_at)),
          );
        });
    const channel = supabase.channel("clip-notes-" + activeId).on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "coaching_notes",
        filter: "clip_id=eq." + activeId,
      },
      ({ new: row }) => {
        setNotes((existing) =>
          existing.some((item) => item.id === row.id)
            ? existing
            : [...existing, row as Note],
        );
      },
    );
    subscribeWithSnapshot(channel, refreshNotes);
    return () => {
      current = false;
      supabase.removeChannel(channel);
    };
  }, [activeId, activePath]);
  useEffect(() => {
    setCompareSource("");
    if (!compareId) return;
    let current = true;
    const clip = clips.find((item) => item.id === compareId);
    if (!clip) return;
    supabase.storage
      .from("coaching-clips")
      .createSignedUrl(clip.storage_path, 3600)
      .then((result) => {
        if (!current) return;
        if (result.error) setError(result.error.message);
        else setCompareSource(result.data.signedUrl);
      });
    return () => {
      current = false;
    };
  }, [compareId, clips]);
  async function upload(event: React.FormEvent) {
    event.preventDefault();
    const media = file.current?.files?.[0];
    if (!media || !user || busy) return;
    if (
      media.size > 50 * 1024 * 1024 ||
      !["video/mp4", "video/webm", "video/quicktime"].includes(media.type)
    ) {
      toast.error(copy("fileLimit"));
      return;
    }
    setBusy(true);
    setError("");
    const path =
      user.id +
      "/" +
      crypto.randomUUID() +
      "." +
      { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" }[
        media.type
      ];
    try {
      const stored = await supabase.storage
        .from("coaching-clips")
        .upload(path, media, { upsert: false, contentType: media.type });
      if (stored.error) throw stored.error;
      const record = await db
        .from("coaching_clips")
        .insert({
          user_id: user.id,
          title: title.trim(),
          game,
          storage_path: path,
          publication_consent: consent,
        })
        .select("*")
        .single();
      if (record.error) {
        await supabase.storage.from("coaching-clips").remove([path]);
        throw record.error;
      }
      setClips((current) => [record.data, ...current]);
      setActive(record.data);
      setTitle("");
      if (file.current) file.current.value = "";
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : String((error as { message?: string }).message || error),
      );
    } finally {
      setBusy(false);
    }
  }
  async function addNote(event: React.FormEvent) {
    event.preventDefault();
    if (!active || !user || busy) return;
    setBusy(true);
    try {
      const { data, error } = await db
        .from("coaching_notes")
        .insert({
          clip_id: active.id,
          sender_id: user.id,
          at_seconds: Math.round(seconds * 10) / 10,
          message: note.trim(),
        })
        .select("*")
        .single();
      if (error) throw error;
      setNotes((current) =>
        current.some((row) => row.id === data.id)
          ? current
          : [...current, data],
      );
      setNote("");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="coaching-workspace">
      <section id="coaching-clip-workspace" className="studio-upload-flow" aria-labelledby="studio-upload-title">
      <span id="studio-upload-title" className="sr-only">{t("coachingPage.sendClip")}</span>
      <p className="mb-5 max-w-prose text-sm leading-relaxed text-muted-foreground">
        {t("coachingPage.faqClipsA")} <Link className="context-link" to="/coaching?focus=analysis">{t("coachingPage.plans")}</Link>
      </p>
      <CoachingSessions />
      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-destructive/40 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {!user || user.is_anonymous ? (
        <div className="studio-signin-card"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><p>{copy("studioIntro")}</p><Button asChild>
          <Link to="/auth" state={{from:{pathname:"/coaching-studio",hash:"#coaching-clip-workspace"}}}>{copy("signInUpload")}</Link>
        </Button></div>
      ) : (
        <>
          <form
            onSubmit={upload}
            className="mb-8 grid gap-4 rounded-2xl border border-border bg-card/70 p-6 sm:grid-cols-2"
          >
            <label className="text-sm">
              {copy("clipTitle")}
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={120}
                className="mt-2"
              />
            </label>
            <label className="text-sm">
              {copy("yourGame")}
              <Select value={game} onValueChange={setGame}><SelectTrigger aria-label={copy('yourGame')} className="mt-2"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="valorant">Valorant</SelectItem><SelectItem value="cs2">CS2</SelectItem></SelectContent></Select>
            </label>
            <label className="coaching-dropzone"><strong>{t("coachingPage.chooseFile")}</strong><span>{fileName?t("coachingPage.fileSelected",{name:fileName}):copy("fileLimit")}</span>
              <input
                ref={file}
                aria-label={copy("fileLimit")}
                onChange={event=>setFileName(event.currentTarget.files?.[0]?.name||"")}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                required
                className="mt-2 block w-full text-sm"
              />
            </label>
            <label className="flex items-start gap-3 text-xs text-muted-foreground sm:col-span-2">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
              {t("experience.publicationConsent")}
            </label>
            <Button type="submit" disabled={busy} className="self-end">
              {copy(busy ? "uploading" : "uploadClip")}
            </Button>
          </form>
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            <nav aria-label={copy("yourClips")} className="space-y-2">
              {clips.map((clip) => (
                <button
                  type="button"
                  key={clip.id}
                  disabled={busy}
                  aria-pressed={active?.id === clip.id}
                  onClick={() => setActive(clip)}
                  className="block w-full rounded-xl [overflow-wrap:anywhere] border border-border bg-card p-4 text-left text-sm aria-pressed:border-accent"
                >
                  {clip.title}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {clip.game.toUpperCase()}
                  </span>
                </button>
              ))}
            </nav>
            {active && (
              <section className="rounded-2xl border border-border bg-card/70 p-5">
                <h2 className="mb-4 font-bold">{active.title}</h2>
                {clips.filter(
                  (clip) => clip.id !== active.id && clip.game === active.game,
                ).length > 0 && (
                  <label className="mb-4 block text-sm">
                    {t("experience.compareClips")}
                    <Select value={compareId||'none'} onValueChange={value=>setCompareId(value==='none'?'':value)}><SelectTrigger className="mt-2" aria-label={t('experience.compareClips')}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{clips.filter(clip=>clip.id!==active.id&&clip.game===active.game).map(clip=><SelectItem key={clip.id} value={clip.id}>{clip.title}</SelectItem>)}</SelectContent></Select>
                  </label>
                )}
                <div
                  className={
                    "grid gap-3 " + (compareSource ? "xl:grid-cols-2" : "")
                  }
                >
                  {source && (
                    <video
                      ref={video}
                      controls
                      playsInline
                      src={source}
                      className="max-h-[480px] w-full rounded-xl bg-black"
                      onTimeUpdate={(e) =>
                        setSeconds(e.currentTarget.currentTime)
                      }
                    />
                  )}
                  {compareSource && (
                    <video
                      controls
                      playsInline
                      src={compareSource}
                      className="max-h-[480px] w-full rounded-xl bg-black"
                      aria-label={t("experience.comparison")}
                    />
                  )}
                </div>
                {active.user_id === user.id && (
                  <label className="my-4 flex items-start gap-3 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={active.publication_consent}
                      disabled={busy}
                      onChange={async (event) => {
                        const value = event.target.checked;
                        const clipId = active.id;
                        setBusy(true);
                        setError("");
                        try {
                          const result = await db
                          .from("coaching_clips")
                          .update({ publication_consent: value })
                          .eq("id", clipId).select("id,publication_consent").single();
                          if (result.error) throw result.error;
                          setActive(current=>current?.id===clipId ? { ...current, publication_consent: result.data.publication_consent } : current);
                          setClips((current) =>
                            current.map((clip) =>
                              clip.id === clipId
                                ? { ...clip, publication_consent: result.data.publication_consent }
                                : clip,
                            ),
                          );
                        } catch { setError(t("finish.saveError")); }
                        finally { setBusy(false); }
                      }}
                    />
                    {t("experience.publicationConsent")}
                  </label>
                )}
                <form onSubmit={addNote} className="my-5 flex flex-wrap gap-3">
                  <label className="min-w-[220px] flex-1 text-sm">
                    {copy("timestampNote")} · {seconds.toFixed(1)}s
                    <Input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={1000}
                      required
                      className="mt-2"
                    />
                  </label>
                  <Button disabled={busy} className="self-end">
                    {copy("addNote")}
                  </Button>
                </form>
                <div className="space-y-3">
                  {notes.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border p-4 text-sm"
                    >
                      <button
                        type="button"
                        className="mb-2 text-xs font-semibold text-accent"
                        onClick={() => {
                          if (video.current)
                            video.current.currentTime = Number(item.at_seconds);
                        }}
                      >
                        {Number(item.at_seconds).toFixed(1)}s ↗
                      </button>
                      <p className="whitespace-pre-wrap">{item.message}</p>
                      <time className="mt-2 block text-xs text-muted-foreground">
                        {new Date(item.created_at).toLocaleString(language==='en'?'en-GB':language)}
                      </time>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}
      </section>

    </div>
  );
}

export default function CoachingStudio() {
  const { user } = useAuth();
  return <StudioForm key={user?.id || "guest"} />;
}

export {CoachingStudio as CoachingWorkspace};
