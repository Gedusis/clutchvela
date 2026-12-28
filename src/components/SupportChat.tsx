import { forwardRef, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, X, Send, Loader2, Headset, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "react-router-dom";
import { senderDisplayName, ROLE_BADGE } from "@/lib/displayNames";
import { useLocale } from "@/i18n/LocaleContext";
import { mergeMessages, readSessionValue, writeSessionValue } from "@/lib/supportState";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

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
  const where = useLocation();
  const accountPage = ["/auth","/reset-password"].includes(where.pathname);
  const returnParams = new URLSearchParams(accountPage ? "" : where.search);
  returnParams.set("chat","open");
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get("chat") === "open");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threadStatus, setThreadStatus] = useState<string>("open");
  const [messages, setMessages] = useState<Message[]>([]);
  const draftKey = "cv-support-draft:" + (user?.id || "guest");
  const [draft, setDraft] = useState(() => readSessionValue(draftKey).slice(0,2000));
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [unread, setUnread] = useState(false);
  const [confirmClose,setConfirmClose] = useState(false);
  const [closing,setClosing] = useState(false);
  const sendLock = useRef(false);
  const pendingMessage = useRef<{id:string;body:string} | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const followLatest = useRef(true);
  const [myProfile, setMyProfile] = useState<{ display_name: string | null; email: string | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if(user) writeSessionValue(draftKey,draft); },[draftKey,draft,user]);
  useEffect(() => {
    if (!open || isAdmin) return;
    if (user && !loading) inputRef.current?.focus();
    else if (!user) closeRef.current?.focus();
  },[open,user,isAdmin,loading]);
  const closeChat = () => { setOpen(false); setTimeout(()=>launcherRef.current?.focus(),0); };

  useEffect(() => {
    if (!user) { setMyProfile(null); return; }
    supabase.from("profiles").select("display_name, email").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setMyProfile((data ?? null) as { display_name: string | null; email: string | null } | null));
  }, [user]);

  // Opening the widget only reads. Create a thread when the first message is sent.
  useEffect(() => {
    if (!open || !user || isAdmin) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    (async () => {
      try {
        const { data: thread, error } = await supabase.from("support_threads").select("id, status").eq("user_id", user.id).eq("ticket_type","support").order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        if (!active) return;
        setThreadId(thread?.id || null);
        setThreadStatus(thread?.status || "open");
      } catch { if(active) setLoadError(true); }
      finally { if(active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [open, user, isAdmin, retry]);

  // Realtime new messages
  useEffect(() => {
    if (!threadId) return;
    let active = true;
    const refresh = async () => {
      try {
        const { data, error } = await supabase.from("support_messages").select("id, message, sender_id, sender_role, created_at").eq("thread_id",threadId).order("created_at");
        if(error) throw error;
        if(active) { setMessages(current=>mergeMessages((data || []) as Message[],current)); setLoadError(false); }
      } catch { if(active) setLoadError(true); }
    };
    void refresh();
    const ch = supabase
      .channel(`support-${threadId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${threadId}` }, (p) => {
        if(active) setMessages(current=>mergeMessages([p.new as Message],current));
      })
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"support_threads",filter:"id=eq."+threadId},({new:row})=>setThreadStatus(row.status))
      ;
    subscribeWithSnapshot(ch,refresh);
    return () => { active=false; supabase.removeChannel(ch); };
  }, [threadId,retry]);

  useEffect(() => {
    if (followLatest.current || !open) { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }); setUnread(false); }
    else setUnread(true);
  }, [messages, open]);

  // Hide entirely for admins (they have a dedicated inbox in /admin)
  useEffect(()=>{
    const show=()=>{followLatest.current=true;setOpen(true)};
    window.addEventListener('cv-open-support',show);
    return ()=>window.removeEventListener('cv-open-support',show);
  },[]);
  if (isAdmin) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendLock.current || loading || loadError || !draft.trim() || !user) return;
    sendLock.current = true;
    setBusy(true);
    const body = draft.trim().slice(0,2000);
    if(pendingMessage.current?.body !== body) pendingMessage.current = {id:crypto.randomUUID(),body};
    try {
      let id = threadId;
      const orderId=where.pathname.match(/^\/orders\/([0-9a-f-]{36})\/?$/i)?.[1];
      if(!id) {
        const {data:created,error} = await supabase.from("support_threads").insert({user_id:user.id,subject:body.replace(/\s+/g," ").slice(0,100)}).select("id").single();
        if(error) throw error;
        id=created.id;
        setThreadId(id);
      }
      const requestId = pendingMessage.current!.id;
      let {data,error} = await supabase.from("support_messages").insert({id:requestId,thread_id:id,sender_id:user.id,sender_role:"customer",message:body,...(orderId?{order_id:orderId}:{})}).select("id,message,sender_id,sender_role,created_at").single();
      // A retry after a lost response must not create another copy of the message.
      if(error?.code === "23505") ({data,error} = await supabase.from("support_messages").select("id,message,sender_id,sender_role,created_at").eq("id",requestId).eq("thread_id",id).single());
      if(error) throw error;
      followLatest.current=true;
      if(data) setMessages(current=>mergeMessages([data],current));
      setDraft(current=>current.trim()===body ? "" : current);
      pendingMessage.current=null;
      setThreadStatus("open");
    } catch (error) {
      toast({title:t("support.toastCouldNotSend"),description:error instanceof Error ? error.message : t("auth.toastSomethingWrong"),variant:"destructive"});
    } finally { setBusy(false); sendLock.current=false; }
  };

  const closeMyTicket = async () => {
    if (!threadId || closing || busy) return;
    setClosing(true);
    try {const { error } = await supabase.from("support_threads").update({ status: "closed" }).eq("id", threadId);
      if(error) throw error;
      setThreadStatus("closed");setConfirmClose(false);
      toast({ title: t("support.toastTicketClosedTitle"), description: t("support.toastTicketClosedDesc") });
    }catch(error){toast({title:t("support.toastCouldNotClose"),description:error instanceof Error?error.message:t("common.somethingWentWrong"),variant:"destructive"});}
    finally{setClosing(false);}
  };

  return (
    <>
      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("support.closeTicket")}</AlertDialogTitle><AlertDialogDescription>{t("support.confirmClose")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={closing}>{t("common.cancel")}</AlertDialogCancel><AlertDialogAction disabled={closing} onClick={event=>{event.preventDefault();void closeMyTicket();}}>{closing?t("common.loading"):t("support.closeTicket")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      {!open && (
        <button
          ref={launcherRef}
          onClick={() => {followLatest.current=true;setOpen(true);}}
          className="support-launcher hidden xl:grid fixed bottom-5 right-5 z-50 h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-accent to-primary text-primary-foreground shadow-[var(--glow-accent,0_10px_30px_-10px_hsl(var(--primary)/0.6))] transition-transform hover:scale-105"
          aria-label={t("support.openChatAria")}
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div ref={ref} role="dialog" aria-label={t("support.title")} onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();closeChat();}}} className="support-panel fixed right-5 z-50 flex h-[480px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <header className="flex shrink-0 items-center justify-between border-b border-border bg-gradient-to-r from-primary/10 to-accent/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <Headset className="h-4 w-4 text-accent" />
              <div>
                <div className="text-sm font-bold">{t("support.title")}</div>
                <div className="text-xs text-muted-foreground">
                  {threadStatus === "closed" ? t("support.subtitleClosed") : t("support.subtitleOpen")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {user && threadId && threadStatus !== "closed" && (
                <button
                  onClick={()=>setConfirmClose(true)}
                  disabled={busy || closing}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
                  title={t("support.closeTicketTitle")}
                >
                  <CheckCircle2 className="h-3 w-3" /> {t("support.closeTicket")}
                </button>
              )}
              <button ref={closeRef} onClick={closeChat} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={t("support.closeAria")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
              <p className="text-muted-foreground">{t("support.signInPrompt")}</p>
              <Button asChild variant="hero" size="sm"><Link to="/auth" state={{from:{pathname:accountPage?"/dashboard":where.pathname,search:"?"+returnParams.toString(),hash:where.hash}}}>{t("support.signIn")}</Link></Button>
            </div>
          ) : (
            <>
              <div ref={scrollRef} tabIndex={0} role="log" aria-label={t("support.title")} aria-live="polite" onScroll={event=>{followLatest.current=event.currentTarget.scrollHeight-event.currentTarget.scrollTop-event.currentTarget.clientHeight<80;if(followLatest.current)setUnread(false);}} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent">
                {loading && <p role="status" className="p-3 text-sm text-muted-foreground">{t("supportFlow.connecting")}</p>}
                {loadError && <div role="alert" className="rounded-xl bg-secondary p-3 text-sm"><p>{t("supportFlow.failed")}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>setRetry(current=>current+1)}>{t("supportFlow.retry")}</Button></div>}
                {!loading && !loadError && messages.length === 0 && (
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
                      <div className={cn("whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground")}>{m.message}</div>
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {name} · {ROLE_BADGE[m.sender_role] ?? m.sender_role}
                      </div>
                    </div>
                  );
                })}
              </div>
              {unread && <Button type="button" variant="outline" size="sm" className="mx-auto mb-2" onClick={()=>{followLatest.current=true;scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight,behavior:"smooth"});setUnread(false);}}>{t("supportFlow.newReply")}</Button>}
              <form onSubmit={send} aria-busy={busy} className="flex shrink-0 gap-2 border-t border-border p-2">
                <Input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t("supportFlow.messageLabel")} placeholder={t("support.placeholder")} maxLength={2000} className="h-9 min-w-0" disabled={loading} />
                <Button type="submit" aria-label={t("supportFlow.send")} size="sm" variant="hero" disabled={busy || loading || loadError || !draft.trim()}>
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
