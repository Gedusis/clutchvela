import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Mail, MessageCircle, Clock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

function readSession(key:string) {
  try { return sessionStorage.getItem(key) || ""; } catch { return ""; }
}
function writeSession(key:string,value:string) {
  try { if (value) sessionStorage.setItem(key,value); else sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
}
const ContactForm = () => {
  const { t } = useLocale();
  const params = new URLSearchParams(location.search);
  const game = params.get("game");
  const assistantHandoff = params.get("source") === "assistant";
  const topics = ["Account leveling","Online coaching",...(game === "Valorant" ? [] : ["FACEIT coaching"]),"Order question","Other"];
  const serviceTicket = game === "Valorant" || game === "Counter-Strike 2";
  const draftKey = "cv-contact:" + JSON.stringify([game,params.get("topic")]);
  const receiptKey = draftKey + ":receipt";
  const [confirmation,setConfirmation] = useState(() => readSession(receiptKey));
  const [draft] = useState<Record<string,string>>(() => {
    try {
      const stored = JSON.parse(readSession(draftKey) || "null") || {};
      const incoming = assistantHandoff ? readSession("cv-assistant-handoff") : params.get("source") === "training-plan" ? readSession("cv-training-request") : "";
      return incoming ? {...stored,subject:params.get("topic") || "Assistant support request",msg:incoming} : stored;
    } catch { return {}; }
  });
  const [sending, setSending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmation("");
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
      const receipt = "Ticket #" + data + " · Status at submission: Open. Support will reply to " + email + ". Quote this number when contacting support.";
      writeSession(receiptKey,receipt);
      setConfirmation(receipt);
      writeSession(draftKey,"");
      if (params.get("source")==="training-plan") writeSession("cv-training-request","");
      if (assistantHandoff) writeSession("cv-assistant-handoff","");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
      return;
    } finally {
      setSending(false);
    }
    toast.success("Message sent to ClutchVela support.");
    form.reset();
    for (const field of form.querySelectorAll<HTMLInputElement>("input,textarea,select")) field.value = "";
  };

  return (
    <PageShell
      eyebrow={serviceTicket ? game! + " / Personal service" : "Contact"}
      title={serviceTicket ? params.get("topic") || "Plan your service" : "Talk to a real human."}
      subtitle={serviceTicket ? "Tell us your goal. Our team will confirm the plan, availability and price before you pay." : "Send your question to ClutchVela support."}
    >
      <div data-boost-game={game === "Counter-Strike 2" ? "cs2" : "valorant"} className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <form onChange={event => writeSession(draftKey,JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))))} onSubmit={onSubmit} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          {assistantHandoff && <p className="mb-5 text-sm text-muted-foreground">Your conversation is included below. Review or edit it before sending. Remove any passwords, codes or payment details.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">Your name</Label>
              <Input defaultValue={draft.name} maxLength={100} id="name" name="name" required className="mt-1.5" placeholder="Jett Main" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input defaultValue={draft.email} maxLength={255} id="email" name="email" type="email" required className="mt-1.5" placeholder="you@example.com" />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="subject">Subject</Label>
            {serviceTicket ? <select id="subject" name="subject" required defaultValue={draft.subject ?? (topics.includes(params.get("topic") || "") ? params.get("topic")! : "")} className="mt-1.5 w-full rounded-md border border-input bg-background p-3"><option value="" disabled>Choose a topic</option>{topics.map(topic=><option key={topic}>{topic}</option>)}</select> : <Input defaultValue={draft.subject} maxLength={200} id="subject" name="subject" required className="mt-1.5" placeholder="What can we help with?" />}
          </div>
          <div className="mt-4">
            <Label htmlFor="msg">Message</Label>
            <Textarea defaultValue={draft.msg} maxLength={2000} id="msg" name="msg" required rows={6} className="mt-1.5" placeholder={serviceTicket ? (params.get("topic") === "Account leveling" ? "Current level, target level, region and preferred deadline…" : "Current rank, region, goals and preferred session times…") : "Tell us what you need."} />
          </div>
          <Button type="submit" variant="hero" size="lg" className="mt-5 w-full" disabled={sending}>
            {sending ? "Sending…" : serviceTicket ? "Request a personal quote" : "Send message"}
          </Button>
          {confirmation && <p role="status" className="mt-4 text-sm">{confirmation}</p>}
        </form>

        <aside className="space-y-4">
          {serviceTicket && /coaching/.test(params.get("topic") || "") && <Link to={"/aim-training?game=" + (game === "Counter-Strike 2" ? "cs2" : "valorant")} className="block rounded-2xl border border-accent/30 bg-accent/5 p-5 text-sm font-semibold text-accent transition-colors hover:bg-accent/10">{t("training.seeExample")} →</Link>}
          {serviceTicket && <div className="rounded-2xl border border-border bg-card/60 p-6">
            <h2 className="text-xl font-bold">Prefer Discord?</h2>
            <p className="mt-3 text-sm text-muted-foreground">Meet your support team and arrange your service in a private ticket.</p>
            <ol className="my-5 space-y-3 text-sm"><li>1. Join ClutchVela and verify in <strong>#verify</strong>.</li><li>2. Open <strong>#ticket-for-order</strong>.</li><li>3. Share your goal. Staff will help you choose the next step.</li></ol>
            <a className="inline-flex w-full justify-center rounded-lg bg-[#5865f2] px-4 py-3 font-semibold text-white transition hover:brightness-110" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer">Continue in Discord ↗</a>
          </div>}
          {[
            { icon: MessageCircle, title: "Discord", body: "Fastest channel — 24/7 mods.", value: "Join Discord", href:"https://discord.gg/N4J4NG8EW" },
            { icon: Mail,           title: "Email",   body: "Replies within a few hours.", value: "ClutchVela Support", href: "mailto:ekbservicehelp@gmail.com" },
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

export default function Contact() { return <ContactForm key={location.search} />; }
