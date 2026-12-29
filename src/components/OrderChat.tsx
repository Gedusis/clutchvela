import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, Bot, ChevronDown, CreditCard, Eye, LockKeyhole, Gamepad2, ShieldCheck, UserRound, Headset, History, Loader2, MessageCircle, Pencil, Reply, Send, Smile, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverClose, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useReadAdminAlerts } from "@/hooks/useAdminAlerts";
import { ReportMessage } from "@/components/ReportMessage";
import { OrderFileButton } from "@/components/OrderAttachments";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useLocale } from "@/i18n/LocaleContext";
import { followOrderChat, type ChatMessage } from "@/lib/orderChat";
import { readSessionValue, writeSessionValue } from "@/lib/supportState";
import { cn } from "@/lib/utils";

const roleKeys: Record<string,string> = {order_welcome:"room.welcomeSender",admin:"orderDetail.roleAdmin",customer:"orderDetail.roleCustomer",booster:"orderDetail.roleBooster"};
const sensitiveDraft = /@|\[at\]|\(at\)|(?:\d[\s().-]*){6}|password|passcode|passwd|passwort|mot de passe|contraseña|otp|2fa|mfa|\bpwd\b|discord|telegram|whatsapp|paypal|iban|cvv/i;
const iconButton = "size-11 shrink-0 p-0";
const action = "min-h-11 gap-1 px-2 text-[.8125rem] text-muted-foreground";

function Versions({message}: {message:ChatMessage}) {
  const {t,language}=useLocale();
  const [rows,setRows]=useState<Tables<"order_message_versions">[]>();
  const [failed,setFailed]=useState(false);
  async function load(open:boolean) {
    if (!open) return;
    setRows(undefined);
    setFailed(false);
    try {
      const {data,error}=await supabase.from("order_message_versions").select("*").eq("message_id",message.id).order("replaced_at");
      if(error) throw error;
      setRows(data??[]);
    } catch {setFailed(true);}
  }
  return <Popover onOpenChange={load}>
    <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" title={t("studio.versions")} aria-label={t("studio.versions")}><History aria-hidden/></Button></PopoverTrigger>
    <PopoverContent className="max-h-80 w-96 max-w-[90vw] overflow-auto">
      <h3 className="font-bold">{t("studio.versions")}</h3>
      {failed ? <p role="alert">{t("experience.loadError")}</p> : !rows ? <p role="status">{t("common.loading")}</p> :
        rows.map((row,index)=><div key={row.id} className="mt-3 border-t border-border pt-3">
          <span className="text-sm text-muted-foreground">{index===0 && t("studio.original")+" · "}{new Date(rows[index-1]?.replaced_at??message.created_at).toLocaleString(language)}</span>
          <p dir="auto" className="whitespace-pre-wrap break-words">{row.body}</p>
        </div>)}
    </PopoverContent>
  </Popover>;
}

function ChatRules({assigned,hasLogin}:{assigned:boolean;hasLogin:boolean}){
  const {t}=useLocale();
  const rules=[
    {Icon:MessageCircle,text:t("room.respect")},
    {Icon:LockKeyhole,text:t(hasLogin?"moderation.rules":"studio.rules")},
    {Icon:CreditCard,text:t("room.payments")},
    ...(!assigned?[{Icon:Eye,text:t("room.history")}]:[]),
  ];
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline" type="button" className="cv-room-rules min-h-11 rounded-xl px-3">
        <ShieldCheck aria-hidden/>{t("room.rules")}<ChevronDown aria-hidden/>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} collisionPadding={14} aria-labelledby="room-rules-title"
      className="max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,90vw)] overflow-y-auto rounded-2xl p-4 shadow-xl motion-reduce:!animate-none">
      <div className="flex items-center justify-between">
        <h3 id="room-rules-title" className="text-lg font-bold tracking-tight">{t("room.rules")}</h3>
        <PopoverClose asChild><Button variant="ghost" className={iconButton} aria-label={t("common.close")}><X aria-hidden/></Button></PopoverClose>
      </div>
      <ul className="mt-1 grid gap-3 text-sm leading-relaxed">
        {rules.map(({Icon,text})=><li key={text} className="flex items-start gap-3">
          <Icon aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent"/><span>{text}</span>
        </li>)}
      </ul>
    </PopoverContent>
  </Popover>;
}

function useTyping(orderId:string,userId:string) {
  const [typing,setTyping]=useState("");
  const last=useRef(0);
  useEffect(()=>{
    let timer: ReturnType<typeof setTimeout>;
    const channel=supabase.channel("typing-"+orderId).on("postgres_changes",{
      event:"*",schema:"public",table:"order_typing",filter:"order_id=eq."+orderId,
    },payload=>{
      const row=payload.new as {actor:string;until_at:string;sender_role:string};
      if (!row?.actor || row.actor===userId || !roleKeys[row.sender_role]) return;
      clearTimeout(timer);
      const delay=Math.min(5000,Date.parse(row.until_at)-Date.now());
      setTyping(delay>0?row.sender_role:"");
      timer=setTimeout(()=>setTyping(""),Math.max(0,delay));
    }).subscribe();
    return ()=>{clearTimeout(timer);void supabase.removeChannel(channel);};
  },[orderId,userId]);
  function signal(active:boolean) {
    if (active ? Date.now()-last.current<2500 : !last.current) return;
    last.current=active?Date.now():0;
    void Promise.resolve(supabase.rpc("set_order_typing",{_order_id:orderId,_active:active})).catch(()=>{});
  }
  return {typing,signal};
}

type Props = {messages:ChatMessage[];orderId:string;userId:string;admin:boolean;assigned:boolean;hasLogin:boolean;requestClip:boolean;anchor:string;onUpdate:(message:ChatMessage)=>void};

export function OrderChat({messages,orderId,userId,admin,assigned,hasLogin,requestClip,anchor,onUpdate}:Props){
  const {t,language}=useLocale();
  useReadAdminAlerts(admin ? "/orders/"+orderId+"#order-chat" : undefined);
  const key="cv-order-draft:"+JSON.stringify([userId,orderId]);
  const [draft,setDraft]=useState(()=>readSessionValue(key).slice(0,2000));
  const [saved,setSaved]=useState(false);
  const [context,setContext]=useState<{kind:"reply"|"edit";message:ChatMessage}>();
  const [edit,setEdit]=useState("");
  const [emoji,setEmoji]=useState(false);
  const [notify,setNotify]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [unread,setUnread]=useState(false);
  const {typing,signal}=useTyping(orderId,userId);
  const editMode=context?.kind==="edit";
  const value=editMode?edit:draft;
  const input=useRef<HTMLTextAreaElement>(null);
  const log=useRef<HTMLDivElement>(null);
  const follow=useRef(!anchor.startsWith("#message-"));
  const revision=useRef(0);
  const lock=useRef(false);
  const byId=new Map(messages.map(m=>[m.id,m]));
  const newest=messages.at(-1);
  const previous=useRef(newest?.id);
  const label=(role:string)=>roleKeys[role]?t(roleKeys[role]):role;
  const messageText=(message:ChatMessage)=>message.sender_role==="order_welcome"
    ? t("room.welcome",{action:t("studio.ask")}) : message.message;
  function latest(){
    if(log.current)log.current.scrollTop=log.current.scrollHeight;
    follow.current=true;setUnread(false);
  }
  useLayoutEffect(()=>{
    if(follow.current || (previous.current!==newest?.id && newest?.sender_id===userId))latest();
    else if(previous.current!==newest?.id)setUnread(true);
    previous.current=newest?.id;
  },[newest?.id,newest?.sender_id,userId]);
  useEffect(()=>{
    const save=!sensitiveDraft.test(draft.normalize("NFKC"));
    setSaved(writeSessionValue(key,save?draft:"")&&save);
  },[draft,key]);

  function change(text:string){
    revision.current++;
    setError("");
    if(editMode)setEdit(text);else setDraft(text);
    signal(Boolean(text.trim()));
  }
  function select(kind:"reply"|"edit",message:ChatMessage){
    if (busy) return;
    setContext({kind,message});
    setError("");
    if(kind==="edit")setEdit(message.message);
    input.current?.focus();
  }
  function addEmoji(symbol:string){
    const from=input.current?.selectionStart??value.length;
    const to=input.current?.selectionEnd??value.length;
    const next=value.slice(0,from)+symbol+value.slice(to);
    if(next.length<=2000)change(next);
    setEmoji(false);
    requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(from+symbol.length,from+symbol.length);});
  }
  async function send(event:React.FormEvent){
    event.preventDefault();
    const body=value.trim();
    if(lock.current || !body)return;
    const sentRevision=revision.current;
    lock.current=true;setBusy(true);setError("");signal(false);
    try {
      const result=editMode
        ? await supabase.rpc("edit_order_message",{_message_id:context.message.id,_message:body,_expected_edit:context.message.edited_at})
        : await supabase.rpc("send_order_message",{_order_id:orderId,_message:body,
            ...(context?{_reply_to:context.message.id}:{}),...(notify?{_request_admin:true}:{})});
      if(result.error||!result.data)throw result.error;
      if(result.data!=="sent"){
        if(!editMode && sentRevision===revision.current){writeSessionValue(key,"");setSaved(false);}
        setError(t(result.data==="outdated"?"studio.outdated":"moderation.blocked."+result.data));
        return;
      }
      if(editMode) {
        const {data}=await supabase.from("order_messages").select("*").eq("id",context.message.id).maybeSingle();
        if(data)onUpdate(data);
        setEdit("");
      } else {
        if(sentRevision===revision.current)setDraft("");
        setNotify(false);latest();
      }
      setContext(undefined);
    }catch{setError(t("common.somethingWentWrong"));}
    finally{lock.current=false;setBusy(false);}
  }
  return <section id="order-chat" data-no-reveal className="cv-room-chat scroll-mt-24">
    <div className="cv-room-head">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="cv-room-symbol"><MessageCircle aria-hidden size={21}/></span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight tracking-tight">{t("orderDetail.orderChat")}</h2>
            <p className="mt-0.5 text-[.8125rem] leading-snug text-muted-foreground">{t(assigned ? "room.team" : "room.unassigned")}</p>
          </div>
        </div>
        <ChatRules assigned={assigned} hasLogin={hasLogin}/>
      </div>
      <Link id="chat-rules" to="/privacy#order-chat" className="cv-room-notice">
        <ShieldCheck aria-hidden size={15}/>{t("moderation.notice")}
      </Link>
      {requestClip && <p className="text-sm">{t("coachingPage.clipRequest")}</p>}
    </div>
    <div className="relative">
      <div tabIndex={0} role="log" ref={log} aria-label={t("orderDetail.orderChat")} aria-live="polite"
        onScroll={e=>{follow.current=followOrderChat(e.currentTarget);if(follow.current)setUnread(false);}}
        className="cv-room-log focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {!messages.length && <p className="m-auto text-sm text-muted-foreground">{t("orderDetail.noMessages")}</p>}
        {messages.map((m,index)=>{
          const welcome=m.sender_role==="order_welcome";
          const mine=!welcome && m.sender_id===userId;
          const parent=m.reply_to?byId.get(m.reply_to):undefined;
          const Icon = welcome ? Bot : m.sender_role==="admin" ? ShieldCheck : m.sender_role==="booster" ? Gamepad2 : UserRound;
          const sent = new Date(m.created_at);
          const day = !index || sent.toDateString() !== new Date(messages[index-1].created_at).toDateString();
          return <Fragment key={m.id}>
            {day && <div className="cv-room-day">{sent.toLocaleDateString(language,{dateStyle:"medium"})}</div>}
            <article id={"message-"+m.id} data-mine={mine} data-role={m.sender_role} className={cn("cv-room-message target:ring-2 target:ring-accent",mine?"ml-auto items-end":"items-start")}>
              <div className="cv-room-byline">
                <strong className={cn("inline-flex items-center gap-1.5 text-sm",welcome || m.sender_role==="admin"?"text-accent":"text-foreground")}>
                  <span className="cv-room-avatar"><Icon aria-hidden size={15}/></span>{mine && t("room.you")+" · "}{label(m.sender_role)}
                </strong>
                <time dateTime={m.created_at} title={sent.toLocaleString(language)}>{sent.toLocaleTimeString(language,{timeStyle:"short"})}</time>
                {m.edited_at && <span title={new Date(m.edited_at).toLocaleString(language)}>{t("studio.edited")}</span>}
                {m.admin_requested && <span className="font-semibold text-accent">{t("studio.requested")}</span>}
                {!welcome && <div className="cv-room-actions">
                  <Button type="button" variant="ghost" size="icon" title={t("studio.reply")} aria-label={t("studio.reply")} disabled={busy} onClick={()=>select("reply",m)}><Reply aria-hidden/></Button>
                  {mine?<Button type="button" variant="ghost" size="icon" title={t("common.edit")} aria-label={t("common.edit")} disabled={busy} onClick={()=>select("edit",m)}><Pencil aria-hidden/></Button>:<ReportMessage messageId={m.id}/>}
                  {admin && m.edited_at && <Versions message={m}/>}
                </div>}
              </div>
              <div className="cv-room-bubble">
                {parent && <a className="mb-2 block border-l-2 border-current pl-2 text-sm hover:underline" href={"#message-"+parent.id}>
                  <strong>{label(parent.sender_role)}</strong><span className="line-clamp-2">{messageText(parent)}</span>
                </a>}
                <p dir="auto" className="whitespace-pre-wrap">{messageText(m)}</p>
                {m.completion_image && (m.sender_role==="admin" || m.sender_role==="booster") && <div className="mt-3">
                  <OrderFileButton path={m.completion_image} label={t("completion.view")}/>
                </div>}
              </div>
            </article>
          </Fragment>;
        })}
      </div>
      {unread && <Button type="button" onClick={latest} className="absolute bottom-2 left-1/2 min-h-11 -translate-x-1/2 shadow-lg"><ArrowDown aria-hidden/>{t("studio.new")}</Button>}
    </div>
    <form onSubmit={send} aria-busy={busy} className="cv-room-form">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span role="status" className="text-sm text-muted-foreground">{typing?t("studio.typing",{role:label(typing)}):""}</span>
        {!admin && !editMode && <Button type="button" aria-pressed={notify} variant={notify?"secondary":"ghost"} disabled={busy} className={cn(action,"cv-room-ask")} onClick={()=>setNotify(v=>!v)}><Headset aria-hidden/>{t(notify?"studio.willNotify":"studio.ask")}</Button>}
      </div>
      {context && <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border-l-2 border-accent bg-secondary pl-3 text-sm">
        <div className="min-w-0"><strong>{editMode?t("studio.editing"):t("studio.replyTo",{role:label(context.message.sender_role)})}</strong>
          <p className="truncate text-muted-foreground">{context.message.message}</p></div>
        <Button type="button" variant="ghost" className={iconButton} aria-label={t("common.cancel")} disabled={busy} onClick={()=>{setContext(undefined);setError("");setEdit("");input.current?.focus();}}><X aria-hidden/></Button>
      </div>}
      <div className="cv-room-composer">
        <Popover open={emoji} onOpenChange={setEmoji}>
          <PopoverTrigger asChild><Button type="button" variant="ghost" className={iconButton} aria-label={t("studio.emoji")} disabled={busy}><Smile aria-hidden/></Button></PopoverTrigger>
          <PopoverContent align="start" className="grid w-fit grid-cols-4 p-1">{["👍","🙌","🎯","🔥","😊","😅","🤝","👏","💪","🎉","❤️","✅"].map(symbol=>
            <Button type="button" key={symbol} variant="ghost" className="size-11 p-0 text-xl" onClick={()=>addEmoji(symbol)}>{symbol}</Button>)}</PopoverContent>
        </Popover>
        <Textarea ref={input} rows={1}
          onKeyDown={e=>{
            if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing){
              e.preventDefault();
              if(!e.repeat) e.currentTarget.form?.requestSubmit();
            }
          }} value={value} onChange={e=>change(e.target.value)} onBlur={()=>signal(false)} readOnly={busy&&editMode}
          aria-describedby="chat-rules" autoComplete="off" aria-label={t("orderDetail.orderChat")} placeholder={t("orderDetail.messagePlaceholder")} maxLength={2000}
          className="max-h-36 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2.5 text-base leading-6 focus-visible:ring-0 focus-visible:ring-offset-0" />
        <Button type="submit" className={cn(iconButton,"cv-room-send")} aria-label={t(editMode?"common.save":"common.send")} disabled={busy || !value.trim()}>
          {busy?<Loader2 aria-hidden className="motion-safe:animate-spin"/>:<Send aria-hidden/>}
        </Button>
      </div>
      {error && <p role="alert" className="mt-3 border-l-2 border-destructive pl-3 text-sm leading-relaxed text-foreground"><strong>{t("orderDetail.couldNotSend")}</strong> · {error}</p>}
      {draft && !editMode && <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm text-muted-foreground">
        {saved && <span>{t("supportFlow.draft")}</span>}
        <Button type="button" variant="ghost" className={action} onClick={()=>change("")}>{t("orderTools.clearDraft")}</Button>
      </div>}
    </form>
  </section>;
}
