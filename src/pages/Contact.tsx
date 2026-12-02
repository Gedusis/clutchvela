import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Mail, MessageCircle, Clock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const Contact = () => {
  const [sending, setSending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const name = String(fd.get("name") ?? "").trim().slice(0, 100);
    const email = String(fd.get("email") ?? "").trim().slice(0, 255);
    const subject = String(fd.get("subject") ?? "").trim().slice(0, 200) || "Contact form";
    const msg = String(fd.get("msg") ?? "").trim().slice(0, 2000);

    try {
      const submit = supabase.rpc.bind(supabase) as (name: "submit_contact", args: Record<string,string>) => PromiseLike<{error:{message:string}|null}>;
      const {error} = await submit("submit_contact",{contact_name:name,email,title:subject,body:msg});
      if (error) throw Error(error.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
      return;
    } finally {
      setSending(false);
    }
    toast.success("Message sent to ClutchVela support.");
    form.reset();
  };

  return (
    <PageShell
      eyebrow="Contact"
      title="Talk to a real human."
      subtitle="Pre-sales questions, custom orders, partnership requests — we read every message."
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <form onSubmit={onSubmit} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">Your name</Label>
              <Input id="name" required className="mt-1.5" placeholder="Jett Main" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required className="mt-1.5" placeholder="you@example.com" />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="subject">Subject</Label>
            <Input id="subject" required className="mt-1.5" placeholder="Order question, partnership, etc." />
          </div>
          <div className="mt-4">
            <Label htmlFor="msg">Message</Label>
            <Textarea id="msg" required rows={6} className="mt-1.5" placeholder="Tell us what's up." />
          </div>
          <Button type="submit" variant="hero" size="lg" className="mt-5 w-full" disabled={sending}>
            {sending ? "Sending…" : "Send message"}
          </Button>
        </form>

        <aside className="space-y-3">
          {[
            { icon: MessageCircle, title: "Discord", body: "Fastest channel — 24/7 mods.", value: "discord.gg/N4J4NG8EW" },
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

export default Contact;
