import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {Textarea} from '@/components/ui/textarea';
import { useToast } from "@/hooks/use-toast";
import { Headset, Loader2, Send, ShieldCheck, Hand, CheckCircle2, Trash2, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { senderDisplayName, ROLE_BADGE, customerSurname } from "@/lib/displayNames";
import { mergeMessages } from "@/lib/supportState";
import { useLocale } from "@/i18n/LocaleContext";
import { loadInboxReads, saveInboxReads, isUnread, prioritizeInbox, matchesInbox, type ReadReceipts } from "@/lib/supportInbox";

interface Thread {
  id: string;
  user_id: string | null;
  subject: string | null;
  last_message_at: string;
  status: string;
  ticket_type: "support" | "contact";
  guest_name: string | null;
  guest_email: string | null;
  assigned_to: string | null;
  support_messages?: {sender_role:string;created_at:string}[];
}
interface Message { id: string; message: string; sender_id: string | null; sender_role: string; created_at: string; }

const AdminSupport = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const unreadLabel=t("inboxTools.unread");
  const [reads,setReads]=useState<ReadReceipts>(()=>loadInboxReads(user?.id||'guest'));
  const [onlyUnread,setOnlyUnread]=useState(false);
  useEffect(()=>{setReads(loadInboxReads(user?.id||'guest'));},[user?.id]);
  const owner=user?.id;
  const markRead=useCallback((id:string,time:string)=>{setReads(current=>{if(Date.parse(current[id]||'1970-01-01')>=Date.parse(time))return current;const next={...current,[id]:time};if(owner)saveInboxReads(owner,next);return next;});},[owner]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search,setSearch]=useState('');
  const [people,setPeople]=useState<Record<string,{display_name:string|null;email:string|null}>>({});
  const [active, setActive] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const drafts = useRef<Record<string,string>>({});
  useEffect(()=>{
    const unsent=()=>Object.values(drafts.current).some(value=>value.trim());
    const warn=(e:BeforeUnloadEvent)=>{if(unsent()){e.preventDefault();e.returnValue=true;}};
    const navigate=(e:MouseEvent)=>{
      if(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !(e.target instanceof Element))return;
      const link=e.target.closest<HTMLAnchorElement>("a[href]");
      if(!link || link.target==="_blank" || link.origin!==location.origin || link.pathname===location.pathname || !unsent())return;
      if(!window.confirm(t("access.discard"))){e.preventDefault();e.stopPropagation();}
    };
    window.addEventListener("beforeunload",warn);
    document.addEventListener("click",navigate,true);
    return ()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",navigate,true);};
  },[t]);
  const selectedId = useRef<string | null>(null);
  const sendLocks = useRef(new Set<string>());
  const [sending, setSending] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [threadError,setThreadError]=useState(false);
  const [messageError,setMessageError]=useState(false);
  const [messageLoading,setMessageLoading]=useState(false);
  const [messageRetry,setMessageRetry]=useState(0);
  const [tab, setTab] = useState<"support" | "contact">("support");
  const [customerProfile, setCustomerProfile] = useState<{ display_name: string | null; email: string | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadThreads = async () => {
    setThreadError(false);
    try {const { data,error } = await supabase
      .from("support_threads")
      .select("id, user_id, subject, last_message_at, status, ticket_type, guest_name, guest_email, assigned_to, support_messages(sender_role,created_at)")
      .order("created_at",{referencedTable:"support_messages",ascending:false})
      .limit(1,{referencedTable:"support_messages"})
      .order("last_message_at", { ascending: false });
    if(error)throw error;
    setThreads((data ?? []) as Thread[]);
    const ids=[...new Set((data??[]).map(row=>row.user_id).filter((id):id is string=>Boolean(id)))];
    if(ids.length){const profiles=await supabase.from('profiles').select('user_id,display_name,email').in('user_id',ids);if(profiles.error)throw profiles.error;setPeople(Object.fromEntries((profiles.data??[]).map(profile=>[profile.user_id,profile])));}else setPeople({});
    }catch{setThreadError(true);}finally{setLoading(false);}
  };

  useEffect(() => { loadThreads(); }, []);

  // Realtime inbox refresh
  useEffect(() => {
    const ch = supabase
      .channel("admin-support-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_threads" }, (p) => {
        if (p.eventType === "DELETE") {
          const deletedId = (p.old as { id?: string } | null)?.id;
          if (deletedId) {
            delete drafts.current[deletedId];
    setThreads((prev) => prev.filter((t) => t.id !== deletedId));
            setActive((cur) => (cur?.id === deletedId ? null : cur));
            return;
          }
        }
        loadThreads();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const sortedThreads = prioritizeInbox(threads,reads);
  const visibleThreads = sortedThreads.filter((t) => t.ticket_type === tab&&(!onlyUnread||isUnread(t,reads))&&matchesInbox(search,[t.id,t.subject,t.guest_email,t.guest_name,t.user_id?people[t.user_id]?.email:null,t.user_id?people[t.user_id]?.display_name:null]));

  useEffect(() => {
    setActive(current => threads.find(thread => thread.ticket_type === tab && thread.id === current?.id) || prioritizeInbox(threads,loadInboxReads(user?.id||'guest')).find(thread => thread.ticket_type === tab) || null);
  }, [tab, threads,user?.id]);

  useEffect(() => {
    let mounted = true;
    let historyLoaded=false;
    selectedId.current = active?.id || null;
    setMessages([]);
    setMessageError(false);setMessageLoading(Boolean(active));
    setCustomerProfile(null);
    setDraft(active ? drafts.current[active.id] || "" : "");
    if (!active) return;
    if (active.user_id) {
      supabase.from("profiles").select("display_name, email").eq("user_id", active.user_id).maybeSingle()
        .then(({ data }) => {if(mounted)setCustomerProfile((data ?? null) as { display_name: string | null; email: string | null } | null);},()=>{});
    } else if (active.guest_name || active.guest_email) {
      setCustomerProfile({ display_name: active.guest_name, email: active.guest_email });
    }
    supabase.from("support_messages").select("id, message, sender_id, sender_role, created_at").eq("thread_id", active.id).order("created_at").then(({ data,error }) => {
      if(!mounted)return;
      setMessageLoading(false);setMessageError(Boolean(error));
      if(!error){historyLoaded=true;setMessages(current => mergeMessages((data ?? []) as Message[],current));const newest=data?.[data.length-1]?.created_at;if(newest&&document.visibilityState==='visible')markRead(active.id,newest);}
    },()=>{if(mounted){setMessageLoading(false);setMessageError(true);}});
    const ch = supabase
      .channel(`admin-support-${active.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${active.id}` }, (p) => {
        if(mounted){setMessages(prev => mergeMessages(prev,[p.new as Message]));if(historyLoaded&&document.visibilityState==='visible')markRead(active.id,(p.new as Message).created_at);}
      })
      .subscribe();
    return () => { mounted=false; supabase.removeChannel(ch); };
  }, [active,messageRetry,markRead]);

  useEffect(()=>{const onVisible=()=>{const newest=messages[messages.length-1]?.created_at;if(document.visibilityState==='visible'&&active&&newest&&!messageError&&!messageLoading)markRead(active.id,newest);};document.addEventListener('visibilitychange',onVisible);return()=>document.removeEventListener('visibilitychange',onVisible);},[active,messages,messageError,messageLoading,markRead]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }); }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !active || !user || sendLocks.current.has(active.id)) return;
    const id=active.id, text=draft;
    sendLocks.current.add(id); setSending(id);
    try {
      const { error } = await supabase.from("support_messages").insert({
        thread_id:id, sender_id:user.id, sender_role:"admin", message:text.trim().slice(0,2000),
      });
      if(error)throw error;
      if(drafts.current[id]===text){delete drafts.current[id];if(selectedId.current===id)setDraft("");}
    } catch(error) {
      toast({title:"Could not send",description:error instanceof Error?error.message:"Please try again.",variant:"destructive"});
    } finally {sendLocks.current.delete(id);setSending(current=>current===id?null:current);}
  };

  const claim = async () => {
    if (!active || !user) return;
    const { error } = await supabase.from("support_threads").update({ assigned_to: user.id, status: "open" }).eq("id", active.id);
    if (error) { toast({ title: "Could not claim", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Claimed" });
    loadThreads();
  };

  const close = async () => {
    if (!active) return;
    const { error } = await supabase.from("support_threads").update({ status: "closed" }).eq("id", active.id);
    if (error) { toast({ title: "Could not close", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Chat closed" });
    loadThreads();
  };

  const remove = async () => {
    if (!active || !window.confirm("Delete this conversation and all messages?")) return;
    const deletedId = active.id;
    // Thread delete cascades to messages via FK
    const { error } = await supabase.from("support_threads").delete().eq("id", deletedId);
    if (error) { toast({ title: "Could not delete", description: error.message, variant: "destructive" }); return; }
    setThreads((prev) => prev.filter((t) => t.id !== deletedId));
    setActive(null);
    toast({ title: "Ticket deleted" });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container py-10">
        <div className="mb-6 flex items-center gap-2 text-accent">
          <ShieldCheck className="h-5 w-5" /> <span className="text-xs font-bold uppercase tracking-wider">Admin · Support inbox</span>
        </div>
        <h1 className="mb-6 text-3xl font-extrabold tracking-tight flex items-center gap-2"><Headset className="h-7 w-7 text-accent" /> Support chats</h1>
        <p className="mb-5 text-sm text-muted-foreground">{t("access.draft")}</p>
        {threadError&&<div role="alert" className="mb-4 rounded-xl border border-border p-4"><p>{t("experience.loadError")}</p><Button variant="outline" className="mt-3" onClick={()=>void loadThreads()}>{t("common.tryAgain")}</Button></div>}

        <div className="mb-4 inline-flex rounded-xl border border-border bg-card p-1">
          <button onClick={() => setTab("support")} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider", tab === "support" ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
            <Headset className="h-3.5 w-3.5" /> Support ({threads.filter(t => t.ticket_type === "support").length})
          </button>
          <button onClick={() => setTab("contact")} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider", tab === "contact" ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
            <Mail className="h-3.5 w-3.5" /> Contact form ({threads.filter(t => t.ticket_type === "contact").length})
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3"><Button type="button" variant={onlyUnread?"default":"outline"} aria-pressed={onlyUnread} onClick={()=>setOnlyUnread(value=>!value)}>{t("inboxTools.only")} ({threads.filter(thread=>thread.ticket_type===tab&&isUnread(thread,reads)).length})</Button><p className="text-xs text-muted-foreground">{t("inboxTools.local")}</p></div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <aside className="min-w-0 rounded-2xl border border-border bg-card/60 p-2">
              <label htmlFor="ticket-search" className="mb-2 block px-2 text-sm font-medium">{t("polish.search")}</label><Input id="ticket-search" type="search" value={search} maxLength={100} onChange={event=>setSearch(event.target.value)} placeholder={t("polish.searchHint")} className="mb-3" />
              {search&&<Button type="button" variant="ghost" size="sm" className="mb-2" onClick={()=>setSearch('')}>{t("orderTools.clear")}</Button>}
              {search&&visibleThreads.length===0&&!threadError&&<p role="status" className="p-3 text-sm text-muted-foreground">{t("polish.noTickets")}</p>}
              {!search&&!threadError&&visibleThreads.length === 0 && <div className="p-4 text-sm text-muted-foreground">{onlyUnread?t("inboxTools.none"):"No "+(tab === "contact" ? "contact messages" : "support chats")+" yet."}</div>}
              {visibleThreads.map((t) => (
                <button key={t.id} onClick={() => setActive(t)} className={cn("block w-full rounded-xl px-3 py-2 text-left text-sm transition-colors", active?.id === t.id ? "bg-accent/15 text-foreground" : "hover:bg-secondary")}>
                  <div className="font-bold truncate">{t.subject ?? "Support"}</div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">{t.id}</div>
                  {isUnread(t,reads)&&<span className="mt-1 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">{unreadLabel}</span>}
                  <div className="truncate text-[11px] text-muted-foreground">
                    {t.ticket_type === "contact" ? (t.guest_email ?? "Guest") : ""}
                    {t.status === "closed" && " · closed"}
                    {t.assigned_to && " · claimed"}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{new Date(t.last_message_at).toLocaleString()}</div>
                </button>
              ))}
            </aside>

            <div className="flex h-[560px] flex-col rounded-2xl border border-border bg-card/60">
              {active ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
                    <div className="text-sm">
                      <div className="font-bold">{active.subject ?? "Support"}</div>
                      {active.ticket_type === "contact" && (
                        <div className="text-xs text-muted-foreground">{active.guest_name} · <a className="underline" href={"mailto:" + encodeURIComponent(active.guest_email ?? "") + "?subject=" + encodeURIComponent("ClutchVela ticket: " + active.subject)}>Reply by email</a></div>
                      )}
                      {active.ticket_type === "support" && customerProfile && (
                        <div className="text-xs text-muted-foreground">Customer: {customerSurname(customerProfile.display_name, customerProfile.email)}</div>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      {!active.assigned_to && (
                        <Button size="sm" variant="outline" className="gap-1" onClick={claim}><Hand className="h-3.5 w-3.5" /> Claim</Button>
                      )}
                      {active.status !== "closed" && (
                        <Button size="sm" variant="outline" className="gap-1" onClick={close}><CheckCircle2 className="h-3.5 w-3.5" /> Close</Button>
                      )}
                      <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={remove}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                    </div>
                  </div>
                  <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-4">
                    {messageLoading&&<p role="status">{t("common.loading")}</p>}
                    {messageError&&<div role="alert"><p>{t("experience.loadError")}</p><Button variant="outline" className="mt-3" onClick={()=>setMessageRetry(value=>value+1)}>{t("common.tryAgain")}</Button></div>}
                    {!messageLoading&&!messageError&&messages.length === 0 && <div className="text-sm text-muted-foreground">No messages yet.</div>}
                    {messages.map((m) => {
                      const mine = m.sender_role === "admin";
                      const name = senderDisplayName({
                        senderId: m.sender_id,
                        senderRole: m.sender_role,
                        profile: m.sender_role === "customer" ? customerProfile : null,
                      });
                      return (
                        <div key={m.id} className={cn("flex flex-col gap-0.5 max-w-[80%]", mine ? "ml-auto items-end" : "items-start")}>
                          <div className={cn("max-w-full whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl px-3 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary")}>{m.message}</div>
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{name} · {ROLE_BADGE[m.sender_role] ?? m.sender_role}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t border-border px-3 pt-3"><label htmlFor="reply-template" className="mb-2 block text-xs text-muted-foreground">{t('workflow.templates')}</label><select id="reply-template" value="" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" onChange={event=>{const key=event.target.value;if(!['payment','coaching','status'].includes(key))return;const text=t('workflow.'+key+'Template'),next=[draft,text].filter(Boolean).join('\n\n');if(next.length>2000){toast({title:t('common.error'),description:t('workflow.limit'),variant:'destructive'});return;}drafts.current[active.id]=next;setDraft(next);}}><option value="">{t('workflow.choose')}</option><option value="payment">{t('polish.payments')}</option><option value="coaching">{t('workflow.coaching')}</option><option value="status">{t('workflow.status')}</option></select></div>
                  <form onSubmit={send} className="flex gap-2 p-3">
                    <Textarea aria-label="Reply to selected ticket" rows={2} className="min-h-16 max-h-40" value={draft} onChange={(e) => {drafts.current[active.id]=e.target.value;setDraft(e.target.value);}} placeholder="Reply…" maxLength={2000} />
                    <Button type="submit" aria-label="Send reply" variant="hero" disabled={!draft.trim() || sending===active.id}><Send className="h-4 w-4" /></Button>
                  </form>
                </>
              ) : (
                <div className="m-auto text-sm text-muted-foreground">Select a chat to view messages.</div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminSupport;
