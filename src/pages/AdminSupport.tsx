import { useReadAdminAlerts } from "@/hooks/useAdminAlerts";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLocation } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {Textarea} from '@/components/ui/textarea';
import { useToast } from "@/hooks/use-toast";
import { Headset, Loader2, Send, Search, Hand, CheckCircle2, Trash2, Mail, ArrowLeft, MessagesSquare } from "lucide-react";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { WorkspaceAvatar } from "@/components/WorkspaceAvatar";
import "@/styles/dashboard.css";
import "@/styles/inbox.css";
import { senderDisplayName, ROLE_BADGE, customerSurname, staffAliasFor } from "@/lib/displayNames";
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
  support_messages?: {sender_role:string;created_at:string;message:string}[];
}
interface Message { id: string; message: string; sender_id: string | null; sender_role: string; created_at: string; }

const AdminSupport = () => {
  const { user, isAdmin } = useAuth();
  const requestedTicket=new URLSearchParams(useLocation().search).get("ticket");
  const handledTicket=useRef<string|null>(null);
  const [detail,setDetail]=useState<{thread:string;info:Database["public"]["Functions"]["admin_ticket_context"]["Returns"][number]}>();
  const [contextFailed,setContextFailed]=useState(false);
  const { toast } = useToast();
  const { t,language } = useLocale();
  const unreadLabel=t("inboxTools.unread");
  const [reads,setReads]=useState<ReadReceipts>(()=>loadInboxReads(user?.id||'guest'));
  const [onlyUnread,setOnlyUnread]=useState(false);
  useEffect(()=>{setReads(loadInboxReads(user?.id||'guest'));},[user?.id]);
  const owner=user?.id;
  const markRead=useCallback((id:string,time:string)=>{setReads(current=>{if(Date.parse(current[id]||'1970-01-01')>=Date.parse(time))return current;const next={...current,[id]:time};if(owner)saveInboxReads(owner,next);return next;});},[owner]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search,setSearch]=useState('');
  const [people,setPeople]=useState<Record<string,{display_name:string|null;email:string|null;avatar_url:string|null}>>({});
  const [selected,setSelected] = useState<string|null>(null);
  const [claiming,setClaiming] = useState(false);
  const conversation = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLElement>(null);
  const [lastSelected,setLastSelected] = useState<string|null>(null);
  const request = useRef(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const drafts = useRef<Record<string,string>>({});
  const unsent=useCallback(()=>Object.values(drafts.current).some(value=>value.trim()),[]);
  useUnsavedChanges(unsent,t("access.discard"));
  const messagesFor = useRef<string|null>(null);
  const selectedId = useRef<string | null>(null);
  const sendLocks = useRef(new Set<string>());
  const [sending, setSending] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [threadError,setThreadError]=useState(false);
  const [messageError,setMessageError]=useState(false);
  const [messageLoading,setMessageLoading]=useState(false);
  const [messageRetry,setMessageRetry]=useState(0);
  const [tab, setTab] = useState<"support" | "contact">("support");
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadThreads = async () => {
    const version=++request.current;
    setThreadError(false);
    try {const { data,error } = await supabase
      .from("support_threads")
      .select("id, user_id, subject, last_message_at, status, ticket_type, guest_name, guest_email, assigned_to, support_messages(sender_role,created_at,message)")
      .order("created_at",{referencedTable:"support_messages",ascending:false})
      .limit(1,{referencedTable:"support_messages"})
      .order("last_message_at", { ascending: false });
    if(version!==request.current)return;
    if(error)throw error;
    setThreads((data ?? []) as Thread[]);
    const ids=[...new Set((data??[]).flatMap(row=>[row.user_id,row.assigned_to]).filter((id):id is string=>Boolean(id)))];
    if(ids.length){const profiles=await supabase.from('profiles').select('user_id,display_name,email,avatar_url').in('user_id',ids);if(version!==request.current)return;if(profiles.error)throw profiles.error;setPeople(Object.fromEntries((profiles.data??[]).map(profile=>[profile.user_id,profile])));}else setPeople({});
    }catch{if(version===request.current)setThreadError(true);}finally{if(version===request.current)setLoading(false);}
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
            request.current++;
            delete drafts.current[deletedId];
            setThreads((prev) => prev.filter((t) => t.id !== deletedId));
            setSelected(cur=>cur===deletedId?null:cur);
          }
        }
        loadThreads();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  useEffect(()=>{
    if(!requestedTicket){handledTicket.current=null;return;}
    const thread=threads.find(row=>row.id===requestedTicket);
    if(!thread || handledTicket.current===thread.id)return;
    handledTicket.current=thread.id;
    setTab(thread.ticket_type);setOnlyUnread(false);setSearch("");setLastSelected(thread.id);setSelected(thread.id);
  },[threads,requestedTicket]);

  const sortedThreads = prioritizeInbox(threads,reads);
  const matching = sortedThreads.filter(thread=>thread.ticket_type===tab && matchesInbox(search,[
    thread.id,thread.subject,thread.guest_email,thread.guest_name,thread.user_id,thread.support_messages?.[0]?.message,
    thread.user_id?people[thread.user_id]?.email:null,thread.user_id?people[thread.user_id]?.display_name:null,
  ]));
  const visibleThreads = matching.filter(thread=>!onlyUnread||isUnread(thread,reads));
  const active = matching.find(thread=>thread.id===selected);
  const activeId = active?.id;
  useReadAdminAlerts(isAdmin && activeId && messagesFor.current===activeId && !messageLoading ? "/admin/support?ticket="+activeId : undefined);
  const context = detail?.thread===activeId ? detail?.info : undefined;
  useEffect(()=>{
    setContextFailed(false);
    if(!isAdmin || !activeId)return;
    let current=true;
    void Promise.resolve(supabase.rpc("admin_ticket_context",{_thread_id:activeId})).then(({data,error})=>{
      if(!current)return;
      if(error||!data?.[0])setContextFailed(true);
      else setDetail({thread:activeId,info:data[0]});
    }).catch(()=>{if(current)setContextFailed(true);});
    return ()=>{current=false;};
  },[isAdmin,activeId,active?.last_message_at,messageRetry]);

  useEffect(() => {
    let mounted = true;
    selectedId.current = activeId || null;
    messagesFor.current=null;
    setMessages([]);
    setMessageError(false);setMessageLoading(Boolean(activeId));

    setDraft(activeId ? drafts.current[activeId] || "" : "");
    if (!activeId) return;
    supabase.from("support_messages").select("id, message, sender_id, sender_role, created_at").eq("thread_id", activeId).order("created_at").then(({ data,error }) => {
      if(!mounted)return;
      setMessageLoading(false);setMessageError(Boolean(error));
      if(!error){messagesFor.current=activeId;setMessages(current => mergeMessages((data ?? []) as Message[],current));}
    },()=>{if(mounted){setMessageLoading(false);setMessageError(true);}});
    const ch = supabase
      .channel(`admin-support-${activeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${activeId}` }, (p) => {
        if(mounted) setMessages(prev=>mergeMessages(prev,[p.new as Message]));
      })
      .subscribe();
    return () => { mounted=false; supabase.removeChannel(ch); };
  }, [activeId,messageRetry]);

  useEffect(()=>{const onVisible=()=>{const newest=messages[messages.length-1]?.created_at;if(document.visibilityState==='visible'&&active&&messagesFor.current===active.id&&newest&&!messageError&&!messageLoading)markRead(active.id,newest);};onVisible();document.addEventListener('visibilitychange',onVisible);return()=>document.removeEventListener('visibilitychange',onVisible);},[active,messages,messageError,messageLoading,markRead]);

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
    if (!active || !user || claiming || active.assigned_to) return;
    setClaiming(true);
    try {
      const {data,error} = await supabase.from("support_threads").update({assigned_to:user.id,status:"open"})
        .eq("id",active.id).is("assigned_to",null).neq("status","closed").select("id").maybeSingle();
      if(error) throw error;
      toast({title:t(data?"workspace.claimed":"workspace.changed")});
      await loadThreads();
    } catch {toast({title:t("workspace.claimFailed"),variant:"destructive"});}
    finally {setClaiming(false);}
  };

  const close = async () => {
    if (!active) return;
    const { error } = await supabase.from("support_threads").update({ status: "closed" }).eq("id", active.id);
    if (error) { toast({ title: "Could not close", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Chat closed" });
    loadThreads();
  };

  const remove = async () => {
    if (!active || !window.confirm(t("workspace.confirmDelete"))) return;
    const deletedId = active.id;
    // Thread delete cascades to messages via FK
    const { error } = await supabase.from("support_threads").delete().eq("id", deletedId);
    if (error) { toast({ title: "Could not delete", description: error.message, variant: "destructive" }); return; }
    delete drafts.current[deletedId];
    setThreads((prev) => prev.filter((t) => t.id !== deletedId));
    setSelected(current=>current===deletedId?null:current);
    toast({ title: "Ticket deleted" });
  };

  const tickets = sortedThreads.filter(thread=>thread.ticket_type===tab);
  const unreadCount = tickets.filter(thread=>isUnread(thread,reads)).length;
  function person(thread: Thread) {
    const profile = thread.user_id ? people[thread.user_id] : null;
    const email=thread.guest_email || profile?.email || (thread.id===activeId?context?.email:null);
    return {
      email,
      name: profile?.display_name || thread.guest_name || (email?customerSurname(null,email):t("orderDetail.roleCustomer")+" · "+(thread.user_id||thread.id).slice(0,8)),
      url: profile?.avatar_url,
    };
  }
  function subject(thread:Thread) {
    if(thread.subject?.trim() && thread.subject.toLowerCase()!=="support") return thread.subject;
    const first=thread.id===activeId && messagesFor.current===thread.id ? messages.find(m=>["customer","guest"].includes(m.sender_role))?.message : undefined;
    return ((thread.id===activeId && context?.first_question) || first || thread.support_messages?.[0]?.message || t("workspace.support")).slice(0,100);
  }
  function assignment(thread: Thread) {
    if (!thread.assigned_to) return t("workspace.unassigned");
    return thread.assigned_to === user?.id ? t("workspace.mine") :
      people[thread.assigned_to]?.display_name || staffAliasFor(thread.assigned_to);
  }
  const time = (iso:string)=>new Date(iso).toLocaleString(language,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  function openTicket(id:string) {
    setLastSelected(id);
    setSelected(id);
    requestAnimationFrame(()=>conversation.current?.focus({preventScroll:true}));
  }
  function backToQueue() {
    setSelected(null);
    requestAnimationFrame(()=> {
      const row = list.current?.querySelector<HTMLButtonElement>('[data-selected="true"]');
      (row ?? list.current?.querySelector("input"))?.focus();
    });
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container cv-workspace cv-inbox py-6 sm:py-8">
        <div className="cv-dash-heading">
          <h1>{t("nav.supportInbox")}</h1>
          <div className="cv-inbox-tabs" role="group" aria-label={t("nav.supportInbox")}>
            {(["support","contact"] as const).map(type=>{
              const Icon = type==="support" ? Headset : Mail;
              const unread = threads.filter(thread=>thread.ticket_type===type && isUnread(thread,reads)).length;
              return <Button key={type} variant="ghost" aria-pressed={tab===type} onClick={()=>{
                if(tab!==type){setTab(type);setSelected(null);setSearch("");}
              }}>
                <Icon aria-hidden/>{t("workspace."+type)}
                {unread>0 && <b><span className="sr-only">{unreadLabel} </span>{unread}</b>}
              </Button>;
            })}
          </div>
        </div>
        {threadError && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3">
          {t("experience.loadError")}<Button variant="outline" onClick={()=>void loadThreads()}>{t("common.tryAgain")}</Button>
        </div>}
        <div className="cv-inbox-split" data-open={!!active}>
          <aside ref={list} aria-label={t("inboxTools.all")}>
            <div className="cv-ticket-search">
              <div className="relative">
                <Search aria-hidden size={17} className="absolute left-3 top-3.5 text-muted-foreground"/>
                <Input id="ticket-search" aria-label={t("polish.search")} type="search" value={search} maxLength={100}
                  onChange={event=>setSearch(event.target.value)} placeholder={t("polish.search")} className="pl-10"/>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <button className="cv-unread-switch" type="button" aria-pressed={onlyUnread} onClick={()=>setOnlyUnread(value=>!value)}>
                  {onlyUnread?<CheckCircle2 size={16} aria-hidden/>:<Mail size={16} aria-hidden/>}{t("inboxTools.only")} ({unreadCount})
                </button>
                {search && <Button variant="ghost" onClick={()=>setSearch("")}>{t("orderTools.clear")}</Button>}
              </div>
            </div>
            <div className="cv-tickets">
              {loading ? <p role="status">{t("common.loading")}</p> :
                !threadError && !visibleThreads.length && <p role="status">{t(search?"polish.noTickets":onlyUnread?"inboxTools.none":"workspace.noTickets")}</p>}
              {visibleThreads.map(thread=>{
                const customer = person(thread);
                const unread = isUnread(thread,reads);
                const last = thread.support_messages?.[0];
                const title = subject(thread);
                return <button type="button" key={thread.id} onClick={()=>openTicket(thread.id)}
                  className="cv-ticket" aria-current={active?.id===thread.id?"true":undefined}
                  data-selected={lastSelected===thread.id} data-unread={unread}>
                  <WorkspaceAvatar name={customer.name} url={customer.url}/>
                  <span className="cv-ticket-body">
                    <strong>{title}</strong>
                    <span>{customer.name}</span>
                    {last?.message && last.message!==title && <span className="cv-snippet">{last.message.slice(0,160)}</span>}
                    <span className="cv-ticket-meta">
                      {unread && <b>{unreadLabel}</b>}
                      <span>{thread.status==="closed"?t("workflow.closed"):assignment(thread)}</span>
                      <time dateTime={thread.last_message_at}>{time(thread.last_message_at)}</time>
                    </span>
                  </span>
                </button>;
              })}
            </div>
            <p className="cv-read-note">{t("inboxTools.local")}</p>
          </aside>

          <section data-no-reveal aria-label={t("nav.supportInbox")} className="cv-conversation">
            {active ? <>
              <div className="cv-conversation-header">
                <button type="button" onClick={backToQueue} className="cv-back"><ArrowLeft size={18} aria-hidden/>{t("inboxTools.all")}</button>
                <div className="cv-ticket-title">
                  <WorkspaceAvatar name={person(active).name} url={person(active).url}/>
                  <div>
                    <h2 ref={conversation} tabIndex={-1}>{subject(active)}</h2>
                    <p>{person(active).name} · {active.status==="closed"?t("workflow.closed"):assignment(active)}</p>
                    <div className="cv-ticket-details">
                      <span>{t("studio.ticket")} #{active.id.slice(0,8)}</span>
                      {person(active).email && <a href={"mailto:"+encodeURIComponent(person(active).email!)}>{person(active).email}</a>}
                      {active.user_id && <span>{t("studio.account")} · {active.user_id.slice(0,8)}</span>}
                    </div>
                    {context?.order_id && <a className="cv-related-order" href={"/orders/"+context.order_id}>
                      {t(context.linked?"studio.linked":"studio.recent")} · {context.order_number} · {context.summary}
                    </a>}
                    {contextFailed && <p role="alert">{t("experience.loadError")} <Button variant="ghost" onClick={()=>setMessageRetry(v=>v+1)}>{t("common.tryAgain")}</Button></p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!active.assigned_to && active.status!=="closed" && <Button disabled={claiming} variant="outline" onClick={claim}><Hand aria-hidden/>{t("workspace.claim")}</Button>}
                  {active.status!=="closed" && <Button variant="outline" onClick={close}><CheckCircle2 aria-hidden/>{t("common.close")}</Button>}
                  <Button variant="ghost" className="text-destructive" aria-label={t("workspace.delete")} onClick={remove}><Trash2 aria-hidden/></Button>
                </div>
              </div>
              <div ref={scrollRef} className="cv-messages" key={active.id} role="log" aria-label={active.subject || t("workspace.support")}>
                {messageLoading&&<p role="status">{t("common.loading")}</p>}
                {messageError&&<div role="alert">{t("experience.loadError")}<Button variant="outline" className="ml-3" onClick={()=>setMessageRetry(value=>value+1)}>{t("common.tryAgain")}</Button></div>}
                {!messageLoading&&!messageError&&!messages.length&&<p className="text-muted-foreground">{t("workspace.noMessages")}</p>}
                {messages.map(m=>{
                  const customer = ["guest","customer"].includes(m.sender_role);
                  const name = customer ? person(active).name :
                    senderDisplayName({senderId:m.sender_id,senderRole:m.sender_role});
                  return <div key={m.id} className="cv-message" data-mine={m.sender_id===user?.id}>
                    <WorkspaceAvatar name={name} url={customer?person(active).url:null}/>
                    <div className="min-w-0">
                      <div className="cv-byline"><strong>{name}</strong>
                        {!customer && <span>{ROLE_BADGE[m.sender_role] ?? m.sender_role}</span>}
                        <time dateTime={m.created_at}>{time(m.created_at)}</time>
                      </div>
                      <p dir="auto">{m.message}</p>
                    </div>
                  </div>;
                })}
              </div>
              <form className="cv-composer" onSubmit={send}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select className="rounded-md border border-input px-3" id="reply-template" aria-label={t("workflow.templates")} value="" onChange={event=>{
                    const key=event.target.value;
                    if(!["payment","coaching","status"].includes(key))return;
                    const next=[draft,t("workflow."+key+"Template")].filter(Boolean).join("\n\n");
                    if(next.length>2000){toast({title:t("common.error"),description:t("workflow.limit"),variant:"destructive"});return;}
                    drafts.current[active.id]=next;setDraft(next);
                  }}>
                    <option value="">{t("workflow.choose")}</option>
                    <option value="payment">{t("workspace.payments")}</option>
                    <option value="coaching">{t("workflow.coaching")}</option>
                    <option value="status">{t("workflow.status")}</option>
                  </select>
                  <span className="text-xs text-muted-foreground tabular-nums">{draft.length} / 2000</span>
                </div>
                <div className="flex items-end gap-2">
                  <Textarea aria-label={t("workspace.reply")} rows={2} className="min-h-16 max-h-40 min-w-0" value={draft}
                    onChange={e=>{drafts.current[active.id]=e.target.value;setDraft(e.target.value);}} placeholder={t("workspace.write")} maxLength={2000}/>
                  <Button type="submit" aria-label={t("workspace.send")} disabled={!draft.trim() || sending===active.id}>
                    {sending===active.id?<Loader2 aria-hidden className="motion-safe:animate-spin"/>:<Send aria-hidden/>}
                  </Button>
                </div>
                {draft && <p className="text-xs text-muted-foreground">{t("access.draft")}</p>}
              </form>
            </> : <div className="cv-inbox-empty">
              <MessagesSquare aria-hidden size={32}/><h2>{t("workspace.select")}</h2>
            </div>}
          </section>
        </div>
      </main>
    </div>
  );
};

export default AdminSupport;
