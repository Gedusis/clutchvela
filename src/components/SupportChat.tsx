import { forwardRef, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, X, Send, Loader2, Headset, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { senderDisplayName, ROLE_BADGE } from "@/lib/displayNames";
import { useLocale } from "@/i18n/LocaleContext";

interface Message {
  id: string;
  message: string;
  sender_id: string | null;
  sender_role: string;
  created_at: string;
}

/** Floating site-wide support chat. Stored in support_threads / support_messages. */
const SupportChatSession = forwardRef<HTMLDivElement, object>((_, ref) => {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get("chat") === "open");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threadStatus, setThreadStatus] = useState<string>("open");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [myProfile, setMyProfile] = useState<{ display_name: string | null; email: string | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) { setMyProfile(null); return; }
    supabase.from("profiles").select("display_name, email").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setMyProfile((data ?? null) as { display_name: string | null; email: string | null } | null));
  }, [user]);

  // Load or create the user's thread when chat opens.
  useEffect(() => {
    if (!open || !user || isAdmin) return;
    let active = true;
    (async () => {
      const { data: thread } = await supabase.from("support_threads").select("id, status").eq("user_id", user.id).eq("ticket_type","support").order("created_at", { ascending: false }).limit(1).maybeSingle();
      let id = thread?.id;
      let status = thread?.status ?? "open";
      if (!id) {
        const { data: created, error } = await supabase.from("support_threads").insert({ user_id: user.id, subject: "Support" }).select("id").single();
        if (error) { toast({ title: t("support.toastCouldNotStart"), description: error.message, variant: "destructive" }); return; }
        id = created.id;
        status = "open";
      }
      if (!active) return;
      setThreadId(id);
      setThreadStatus(status);
      const { data: msgs } = await supabase.from("support_messages").select("id, message, sender_id, sender_role, created_at").eq("thread_id", id).order("created_at");
      if(active)setMessages((msgs ?? []) as Message[]);
    })();
    return () => { active = false; };
  }, [open, user, toast, isAdmin, t]);

  // Realtime new messages
  useEffect(() => {
    if (!threadId) return;
    const ch = supabase
      .channel(`support-${threadId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${threadId}` }, (p) => {
        setMessages((prev) => prev.some((m) => m.id === (p.new as Message).id) ? prev : [...prev, p.new as Message]);
      })
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"support_threads",filter:"id=eq."+threadId},({new:row})=>setThreadStatus(row.status))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [threadId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, open]);

  // Hide entirely for admins (they have a dedicated inbox in /admin)
  if (isAdmin) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !draft.trim() || !user || !threadId) return;
    setBusy(true);
    const { data, error } = await supabase.from("support_messages").insert({
      thread_id: threadId,
      sender_id: user.id,
      sender_role: "customer",
      message: draft.trim().slice(0, 2000),
    }).select("id,message,sender_id,sender_role,created_at").single();
    setBusy(false);
    if (error) { toast({ title: t("support.toastCouldNotSend"), description: error.message, variant: "destructive" }); return; }
    if(data)setMessages(current=>current.some(row=>row.id===data.id)?current:[...current,data]);
    setDraft("");
    setThreadStatus("open");
  };

  const closeMyTicket = async () => {
    if (!threadId) return;
    if (!window.confirm(t("support.confirmClose"))) return;
    const { error } = await supabase.from("support_threads").update({ status: "closed" }).eq("id", threadId);
    if (error) { toast({ title: t("support.toastCouldNotClose"), description: error.message, variant: "destructive" }); return; }
    setThreadStatus("closed");
    toast({ title: t("support.toastTicketClosedTitle"), description: t("support.toastTicketClosedDesc") });
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-accent to-primary text-primary-foreground shadow-[var(--glow-accent,0_10px_30px_-10px_hsl(var(--primary)/0.6))] transition-transform hover:scale-105"
          aria-label={t("support.openChatAria")}
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div ref={ref} className="fixed bottom-5 right-5 z-50 flex h-[480px] max-h-[calc(100dvh-2.5rem)] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <header className="flex items-center justify-between border-b border-border bg-gradient-to-r from-primary/10 to-accent/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <Headset className="h-4 w-4 text-accent" />
              <div>
                <div className="text-sm font-bold">{t("support.title")}</div>
                <div className="text-[10px] text-muted-foreground">
                  {threadStatus === "closed" ? t("support.subtitleClosed") : t("support.subtitleOpen")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {user && threadId && threadStatus !== "closed" && (
                <button
                  onClick={closeMyTicket}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground"
                  title={t("support.closeTicketTitle")}
                >
                  <CheckCircle2 className="h-3 w-3" /> {t("support.closeTicket")}
                </button>
              )}
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={t("support.closeAria")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
              <p className="text-muted-foreground">{t("support.signInPrompt")}</p>
              <Button asChild variant="hero" size="sm"><Link to="/auth">{t("support.signIn")}</Link></Button>
            </div>
          ) : (
            <>
              <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
                {messages.length === 0 && (
                  <div className="rounded-xl bg-secondary p-3 text-sm">
                    {t("support.welcomeMsg")}
                  </div>
                )}
                {messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  const name = senderDisplayName({
                    senderId: m.sender_id,
                    senderRole: m.sender_role,
                    profile: mine ? myProfile : null,
                  });
                  return (
                    <div key={m.id} className={cn("flex flex-col gap-0.5 max-w-[85%]", mine ? "ml-auto items-end" : "items-start")}>
                      <div className={cn("rounded-2xl px-3 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground")}>{m.message}</div>
                      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
                        {name} · {ROLE_BADGE[m.sender_role] ?? m.sender_role}
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-border p-2">
                <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("support.placeholder")} maxLength={2000} className="h-9" />
                <Button type="submit" size="sm" variant="hero" disabled={busy || !draft.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
});

SupportChatSession.displayName = "SupportChatSession";
export const SupportChat=forwardRef<HTMLDivElement,object>((props,ref)=>{
 const {user}=useAuth();
 return <SupportChatSession key={user?.id||"guest"} ref={ref} {...props}/>;
});
SupportChat.displayName="SupportChat";
