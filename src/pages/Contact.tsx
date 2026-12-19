import {requestedLevels} from "@/lib/levelGoal";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MessageCircle, Clock, CheckCircle2, Copy } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Link, useLocation } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { useAuth } from "@/hooks/useAuth";
import { contactStateKey, readContactDraft, readContactReceipt, readSessionValue as readSession, writeSessionValue as writeSession, type ContactDraft } from "@/lib/supportState";

const ContactForm = ({ search, owner, signedIn }: {search:string;owner:string;signedIn:boolean}) => {
  const { t } = useLocale();
  const params = new URLSearchParams(search);
  const rawGame = params.get("game")?.toLowerCase();
  const game = rawGame === "valorant" ? "Valorant" : ["cs2","counter-strike 2"].includes(rawGame || "") ? "Counter-Strike 2" : null;
  const assistantHandoff = params.get("source") === "assistant";
  const topics = ["Account leveling","Online coaching",...(game === "Valorant" ? [] : ["FACEIT coaching"]),"Order question","Other"];
  const serviceTicket = game === "Valorant" || game === "Counter-Strike 2";
  const goal=requestedLevels(params);
  const draftKey = contactStateKey(owner,game,goal?"Account leveling "+goal.from+"-"+goal.to:params.get("topic"));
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
    const msg = String(fd.get("msg") ?? "").trim().slice(0, 2000);

    try {
      const submit = supabase.rpc.bind(supabase) as (name: "submit_contact", args: Record<string,string>) => PromiseLike<{data:string|null,error:{message:string}|null}>;
      const {data,error} = await submit("submit_contact",{contact_name:name,email,title:serviceTicket ? game + " — " + subject : subject,body:msg});
      if (error || !data) throw Error(error?.message || "Ticket reference missing");
      const receipt = {id:data,email,submittedAt:new Date().toISOString()};
      writeSession(receiptKey,JSON.stringify(receipt));
      setConfirmation(receipt);
      setDraft({name,email});
      setSaved(false);
      writeSession(draftKey,"");
      if (params.get("source")==="training-plan") writeSession("cv-training-request","");
      if (assistantHandoff) writeSession("cv-assistant-handoff","");
    } catch (error) {
      const message = error instanceof Error ? error.message : t("contact.toastSendError");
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
    <PageShell
      eyebrow={serviceTicket ? game! + " / " + t("supportFlow.personal") : t("contact.eyebrow")}
      title={goal?t("productFlow.leveling"):serviceTicket ? params.get("topic") || t("supportFlow.plan") : t("contact.title")}
      subtitle={serviceTicket ? t("supportFlow.intro") : t("contact.subtitle")}
    >
      <div data-boost-game={game === "Counter-Strike 2" ? "cs2" : "valorant"} className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {confirmation ? <section className="rounded-2xl border border-accent/30 bg-card/70 p-6 sm:p-8" aria-labelledby="ticket-confirmation-title">
          <CheckCircle2 className="mb-4 h-10 w-10 text-accent" aria-hidden />
          <h2 id="ticket-confirmation-title" className="text-2xl font-bold" tabIndex={-1}>{t("supportFlow.received")}</h2>
          <p role="status" className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("supportFlow.next")}</p>
          <Label htmlFor="ticket-reference" className="mt-6 block">{t("supportFlow.reference")}</Label>
          <Input id="ticket-reference" readOnly value={confirmation.id} className="mt-2 font-mono text-xs" onFocus={event=>event.target.select()} />
          <Button type="button" variant="outline" className="mt-3" onClick={async()=>{try{await navigator.clipboard.writeText(confirmation.id);toast.success(t("supportFlow.copied"));}catch{toast.error(t("supportFlow.copyFailed"));}}}><Copy className="h-4 w-4" />{t("supportFlow.copy")}</Button>
          <dl className="my-6 space-y-3 text-sm"><div><dt className="text-muted-foreground">{t("supportFlow.initialStatus")}</dt><dd className="font-semibold">{t("supportFlow.open")}</dd></div><div><dt className="text-muted-foreground">{t("supportFlow.contact")}</dt><dd className="break-words">{confirmation.email}</dd></div><div><dt className="text-muted-foreground">{t("supportFlow.submitted")}</dt><dd>{new Date(confirmation.submittedAt).toLocaleString()}</dd></div></dl>
          <div className="flex flex-wrap gap-3">{signedIn && <Button asChild><Link to="/dashboard#support-tickets">{t("supportFlow.account")}</Link></Button>}<Button type="button" variant="outline" onClick={()=>{setConfirmation(null);writeSession(receiptKey,"");}}>{t("supportFlow.another")}</Button></div>
        </section> : <form onChange={event => {const next=Object.fromEntries(new FormData(event.currentTarget)) as ContactDraft;setDraft(next);setSaved(writeSession(draftKey,JSON.stringify(next)));}} onSubmit={onSubmit} aria-busy={sending} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          {assistantHandoff && <p className="mb-5 text-sm text-muted-foreground">{t("supportFlow.handoff")}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">{t("contact.form.name")}</Label>
              <Input defaultValue={draft.name} maxLength={100} id="name" name="name" autoComplete="name" required className="mt-1.5" placeholder="Jett Main" />
            </div>
            <div>
              <Label htmlFor="email">{t("contact.form.email")}</Label>
              <Input defaultValue={draft.email} maxLength={255} id="email" name="email" type="email" autoComplete="email" required className="mt-1.5" placeholder="you@example.com" />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="subject">{t("contact.form.subject")}</Label>
            {serviceTicket ? <select id="subject" name="subject" required defaultValue={draft.subject ?? (topics.includes(params.get("topic") || "") ? params.get("topic")! : "")} className="mt-1.5 w-full rounded-md border border-input bg-background p-3"><option value="" disabled>{t("supportFlow.choose")}</option>{topics.map(topic=><option key={topic}>{topic}</option>)}</select> : <Input defaultValue={draft.subject} maxLength={200} id="subject" name="subject" required className="mt-1.5" placeholder={t("contact.form.subjectPlaceholder")} />}
          </div>
          <div className="mt-4">
            <Label htmlFor="msg">{t("contact.form.message")}</Label>
            <Textarea defaultValue={draft.msg} maxLength={2000} id="msg" name="msg" required rows={6} className="mt-1.5" placeholder={serviceTicket ? t(params.get("topic") === "Account leveling" ? "supportFlow.levelHint" : "supportFlow.coachHint") : t("contact.form.messagePlaceholder")} />
          </div>
          {saved && <p className="mt-2 text-xs text-muted-foreground">{t("supportFlow.draft")}</p>}
          {sendError && <p role="alert" className="mt-3 text-sm text-destructive">{sendError}</p>}
          <Button type="submit" variant="hero" size="lg" className="mt-5 w-full" disabled={sending}>
            {t(sending ? "contact.form.sending" : serviceTicket ? "supportFlow.quote" : "contact.form.send")}
          </Button>
        </form>}

        <aside className="space-y-4">
          {serviceTicket && /coaching/.test(params.get("topic") || "") && <Link to={"/coaching?game=" + (game === "Counter-Strike 2" ? "cs2" : "valorant")} className="block rounded-2xl border border-accent/30 bg-accent/5 p-5 text-sm font-semibold text-accent transition-colors hover:bg-accent/10">{t("coachingPage.nav")}</Link>}
          {serviceTicket && <div className="rounded-2xl border border-border bg-card/60 p-6">
            <h2 className="text-xl font-bold">{t("supportFlow.prefer")}</h2>
            <p className="mt-3 text-sm text-muted-foreground">{t("supportFlow.discordIntro")}</p>
            <ol className="my-5 list-inside list-decimal space-y-3 text-sm"><li>{t("supportFlow.verify")}</li><li>{t("supportFlow.ticket")}</li><li>{t("supportFlow.goal")}</li></ol>
            <a className="inline-flex w-full justify-center rounded-lg bg-[#5865f2] px-4 py-3 font-semibold text-white transition hover:brightness-110" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer">{t("supportFlow.discord")}</a>
          </div>}
          {[
            { icon: MessageCircle, title: "Discord", body: "Fastest channel — 24/7 mods.", value: "Join Discord", href:"https://discord.gg/N4J4NG8EW" },
            { icon: Clock,          title: "Hours",   body: "Live chat 24 / 7 / 365.",      value: "Always on" },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="rounded-2xl border border-border bg-card/60 p-5">
                <div className="mb-2 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-accent" />
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{c.title}</span>
                </div>
                <div className="font-semibold">{c.href ? <a href={c.href} className="hover:underline">{c.value}</a> : c.value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{c.body}</div>
              </div>
            );
          })}
        </aside>
      </div>
    </PageShell>
  );
};

export default function Contact() { const {search}=useLocation(); const {user}=useAuth(); const owner=user?.id||"guest"; return <ContactForm key={owner+search} owner={owner} search={search} signedIn={Boolean(user&&!user.is_anonymous)} />; }
