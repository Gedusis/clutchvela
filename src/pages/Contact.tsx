import {requestedLevels} from "@/lib/levelGoal";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Copy } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { useAuth } from "@/hooks/useAuth";
import { contactStateKey, readContactDraft, readContactReceipt, readSessionValue as readSession, writeSessionValue as writeSession, type ContactDraft } from "@/lib/supportState";

const ContactForm = ({ search, owner, signedIn }: {search:string;owner:string;signedIn:boolean}) => {
  const { t } = useLocale();
  const params = new URLSearchParams(search);
  const navigate = useNavigate();
  const {pathname} = useLocation();
  const ref = params.get("order") || "";
  const order = /^[a-z0-9_-]{1,48}$/i.test(ref) ? ref : "";
  const rawGame = params.get("game")?.toLowerCase();
  const game = ["cs2","counter-strike 2"].includes(rawGame || "") ? "Counter-Strike 2" :
    rawGame === "valorant" || pathname === "/request" ? "Valorant" : null;
  const listing=params.get("source")==="catalog"?params.get("listing")?.slice(0,140):null;
  const assistantHandoff = params.get("source") === "assistant";
  const topics = ["Account leveling","Online coaching",...(game === "Valorant" ? [] : ["FACEIT coaching"]),"Order question","Other"];
  const serviceTicket = game === "Valorant" || game === "Counter-Strike 2";
  const goal=requestedLevels(params);
  const topic = goal ? "Account leveling" : [...topics,...(!game ? ["Checkout support","Team match","Account recovery","Data request","Clip removal","Saved login removal"] : [])].find(item => item === params.get("topic")) || "";
  const draftKey = contactStateKey(owner,game,goal?"Account leveling "+goal.from+"-"+goal.to:params.get("topic")) + (order ? ":"+order : "");
  const receiptKey = draftKey + ":receipt";
  const [confirmation,setConfirmation] = useState(() => readContactReceipt(receiptKey));
  const [draft,setDraft] = useState<ContactDraft>(() => {
    try {
      const stored = readContactDraft(draftKey);
      if(goal)return {...stored,subject:stored.subject??"Account leveling",msg:stored.msg??[
        t("leveling.current")+" · "+goal.from,
        t("leveling.target")+" · "+goal.to,
        t("calculator.region")+" · "
      ].join("\n")};
      if(params.get("source")==="catalog") return {...stored,subject:stored.subject||params.get("topic")?.slice(0,200)};
      const incoming = params.get("coaching")==="1" ? (params.get("details")||"").slice(0,2000) : assistantHandoff ? readSession("cv-assistant-handoff") : params.get("source") === "training-plan" ? readSession("cv-training-request") : "";
      return incoming&&(stored.msg===undefined||params.get("coaching")==="1") ? {...stored,subject:params.get("topic") || "Assistant support request",msg:incoming} : stored;
    } catch { return {}; }
  });
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sendError, setSendError] = useState("");
  const sendingRef = useRef(false);

  const changeBrief = (event: React.FormEvent<HTMLFormElement>) => {
    const values = new FormData(event.currentTarget);
    const next = Object.fromEntries(values) as ContactDraft;
    const target = event.target as HTMLInputElement;
    let saveKey=draftKey;
    if (game && ["game","subject"].includes(target.name)) {
      const selected = String(values.get("game"));
      if (selected === "Valorant" && next.subject === "FACEIT coaching") next.subject = "Online coaching";
      if (goal) for (const key of ["source","from","to"]) params.delete(key);
      params.set("game", selected);
      if (next.subject) params.set("topic", next.subject);
      else params.delete("topic");
      saveKey=contactStateKey(owner,selected,next.subject||null)+(order ? ":"+order : "");
      navigate({pathname,search:params.toString()}, {replace:true});
    }
    setDraft(next);
    setSaved(writeSession(saveKey, JSON.stringify(next)));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSendError("");
    setSending(true);
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const name = String(fd.get("name") ?? "").trim().slice(0, 100);
    const email = String(fd.get("email") ?? "").trim().slice(0, 255);
    const subject = String(fd.get("subject") ?? "").trim().slice(0, 200) || "Contact form";
    const reference = String(fd.get("order") || "").trim();
    const msg = String(fd.get("msg") ?? "").trim().slice(0, 2000);

    try {
      const submit = supabase.rpc.bind(supabase) as (name: "submit_contact", args: Record<string,string>) => PromiseLike<{data:string|null,error:{message:string}|null}>;
      const {data,error} = await submit("submit_contact",{contact_name:name,email,title:serviceTicket ? game + " — " + subject : subject,body:reference ? "Order " + reference + "\n" + msg : msg});
      if (error || !data) throw Error(error?.message || "Ticket reference missing");
      const receipt = {id:data,email,submittedAt:new Date().toISOString()};
      writeSession(receiptKey,JSON.stringify(receipt));
      setConfirmation(receipt);
      setDraft({name,email});
      setSaved(false);
      writeSession(draftKey,"");
      if (params.get("source")==="training-plan") writeSession("cv-training-request","");
      if (assistantHandoff) writeSession("cv-assistant-handoff","");
    } catch {
      const message = t("brief.retry");
      setSendError(message);
      toast.error(message);
      return;
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
    toast.success(t("supportFlow.saved"));
  };

  return (
    <PageShell game={game==="Counter-Strike 2"?"cs2":"valorant"}
      eyebrow={serviceTicket ? game! + " / " + t("supportFlow.personal") : undefined}
      title={listing|| (goal?t("productFlow.leveling"):serviceTicket ? topic || t("supportFlow.plan") : t("contact.title"))}
      subtitle={listing?t("purchase.listingInquiry"):serviceTicket ? t("supportFlow.intro") : t("contact.subtitle")}
    >
      <div data-boost-game={game === "Counter-Strike 2" ? "cs2" : "valorant"} className="grid gap-8 items-start lg:grid-cols-[minmax(0,1fr)_360px]">
        {confirmation ? <section className="rounded-2xl border border-accent/30 bg-card/70 p-6 sm:p-8" aria-labelledby="ticket-confirmation-title">
          <CheckCircle2 className="mb-4 h-10 w-10 text-accent" aria-hidden />
          <h2 id="ticket-confirmation-title" className="text-2xl font-bold" tabIndex={-1}>{t("supportFlow.received")}</h2>
          <p role="status" className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("supportFlow.next")}</p>
          <Label htmlFor="ticket-reference" className="mt-6 block">{t("supportFlow.reference")}</Label>
          <Input id="ticket-reference" readOnly value={confirmation.id} className="mt-2 font-mono text-xs" onFocus={event=>event.target.select()} />
          <Button type="button" variant="outline" className="mt-3" onClick={async()=>{try{await navigator.clipboard.writeText(confirmation.id);toast.success(t("supportFlow.copied"));}catch{toast.error(t("supportFlow.copyFailed"));}}}><Copy className="h-4 w-4" />{t("supportFlow.copy")}</Button>
          <dl className="my-6 space-y-3 text-sm"><div><dt className="text-muted-foreground">{t("supportFlow.initialStatus")}</dt><dd className="font-semibold">{t("supportFlow.open")}</dd></div><div><dt className="text-muted-foreground">{t("supportFlow.contact")}</dt><dd className="break-words">{confirmation.email}</dd></div><div><dt className="text-muted-foreground">{t("supportFlow.submitted")}</dt><dd>{new Date(confirmation.submittedAt).toLocaleString()}</dd></div></dl>
          <div className="flex flex-wrap gap-3">{signedIn && <Button asChild><Link to="/dashboard#support-tickets">{t("supportFlow.account")}</Link></Button>}<Button type="button" variant="outline" onClick={()=>{setConfirmation(null);writeSession(receiptKey,"");}}>{t("supportFlow.another")}</Button></div>
        </section> : <form onChange={changeBrief} onSubmit={onSubmit} aria-busy={sending} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          {assistantHandoff && <p className="mb-5 text-pretty text-sm text-muted-foreground">{t("supportFlow.handoff")}</p>}
          {game && <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="game">{t("brief.game")}</Label>
            <select id="game" name="game" disabled={sending} value={game} onChange={()=>{}} className="mt-1.5 w-full rounded-md border border-input bg-background p-3"><option>Valorant</option><option>Counter-Strike 2</option></select></div>
            <div><Label htmlFor="subject">{t("contact.form.subject")}</Label>
            <select id="subject" name="subject" disabled={sending} required value={topic} onChange={()=>{}} className="mt-1.5 w-full rounded-md border border-input bg-background p-3"><option value="" disabled>{t("supportFlow.choose")}</option>{topics.map(item=><option key={item}>{item}</option>)}</select></div>
          </div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">{t("contact.form.name")}</Label>
              <Input defaultValue={draft.name} maxLength={100} id="name" name="name" autoComplete="name" required className="mt-1.5" placeholder="Player name" />
            </div>
            <div>
              <Label htmlFor="email">{t("contact.form.email")}</Label>
              <Input defaultValue={draft.email} maxLength={255} id="email" name="email" type="email" autoComplete="email" required className="mt-1.5" placeholder="you@example.com" />
            </div>
          </div>
          {!game && <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="subject">{t("contact.form.subject")}</Label>
            <Input defaultValue={draft.subject ?? topic} maxLength={200} id="subject" name="subject" required className="mt-1.5" placeholder={t("contact.form.subjectPlaceholder")} /></div>
            <div><Label htmlFor="order">{t("brief.reference")}</Label>
            <Input defaultValue={draft.order ?? order} maxLength={48} id="order" name="order" className="mt-1.5" /></div>
          </div>}
          <div className="mt-4">
            <Label htmlFor="msg">{t("contact.form.message")}</Label>
            {serviceTicket && (topic.includes("coaching")||topic==="Account leveling") &&
              <p id="brief-hint" className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(topic==="Account leveling"?"supportFlow.levelHint":"supportFlow.coachHint")}</p>}
            <Textarea aria-describedby={serviceTicket && (topic.includes("coaching")||topic==="Account leveling")?"brief-hint":undefined} defaultValue={draft.msg} maxLength={game ? 2000 : 1944} id="msg" name="msg" required rows={6} className="mt-1.5" placeholder={serviceTicket ? undefined : t("contact.form.messagePlaceholder")} />
          </div>
          <p className="mt-3 max-w-[65ch] text-pretty text-sm text-muted-foreground">{t("brief.reply")}</p>
          {saved && <p className="mt-2 text-xs text-muted-foreground">{t("supportFlow.draft")}</p>}
          {sendError && <p role="alert" className="mt-3 text-sm text-destructive">{sendError}</p>}
          <Button type="submit" variant="hero" size="lg" className="mt-5 w-full" disabled={sending}>
            {t(sending ? "contact.form.sending" : serviceTicket ? "supportFlow.quote" : "contact.form.send")}
          </Button>
        </form>}

        <aside className="space-y-4">
          {serviceTicket && topic.includes("coaching") && <Link to={"/coaching?game=" + (game === "Counter-Strike 2" ? "cs2" : "valorant") + (topic==="FACEIT coaching"?"&service=faceit":"")} className="block rounded-2xl border border-accent/30 bg-accent/5 p-5 text-sm font-semibold text-accent transition-colors hover:bg-accent/10">{t("coachingPage.nav")}</Link>}
          <div className="rounded-2xl border border-border bg-card/60 p-6">
            <h2 className="text-xl font-bold">{t("supportFlow.prefer")}</h2>
            <p className="mt-3 text-pretty text-sm text-muted-foreground">{t("purchase.discordTarget")}</p>
            <a className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-secondary px-4 py-3 font-semibold text-foreground transition-colors hover:border-accent focus-visible:outline focus-visible:outline-accent" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer">{t("supportFlow.discord")}</a>
          </div>
        </aside>
      </div>
    </PageShell>
  );
};

export default function Contact() { const {search}=useLocation(); const {user}=useAuth(); const owner=user?.id||"guest"; return <ContactForm key={owner + (new URLSearchParams(search).get("order") || "")} owner={owner} search={search} signedIn={Boolean(user&&!user.is_anonymous)} />; }
