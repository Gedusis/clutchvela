import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Headset, Loader2, Send, ShieldCheck, Hand, CheckCircle2, Trash2, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { senderDisplayName, ROLE_BADGE, customerSurname } from "@/lib/displayNames";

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
}
interface Message { id: string; message: string; sender_id: string | null; sender_role: string; created_at: string; }

const AdminSupport = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"support" | "contact">("support");
  const [customerProfile, setCustomerProfile] = useState<{ display_name: string | null; email: string | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadThreads = async () => {
    const { data } = await supabase
      .from("support_threads")
      .select("id, user_id, subject, last_message_at, status, ticket_type, guest_name, guest_email, assigned_to")
      .order("last_message_at", { ascending: false });
    setThreads((data ?? []) as Thread[]);
    setLoading(false);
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

  const visibleThreads = threads.filter((t) => t.ticket_type === tab);

  useEffect(() => {
    if (active && active.ticket_type !== tab) setActive(null);
    if (!active && visibleThreads[0]) setActive(visibleThreads[0]);
  }, [tab, threads]);

  useEffect(() => {
    if (!active) return;
    setCustomerProfile(null);
    if (active.user_id) {
      supabase.from("profiles").select("display_name, email").eq("user_id", active.user_id).maybeSingle()
        .then(({ data }) => setCustomerProfile((data ?? null) as { display_name: string | null; email: string | null } | null));
    } else if (active.guest_name || active.guest_email) {
      setCustomerProfile({ display_name: active.guest_name, email: active.guest_email });
    }
    supabase.from("support_messages").select("id, message, sender_id, sender_role, created_at").eq("thread_id", active.id).order("created_at").then(({ data }) => {
      setMessages((data ?? []) as Message[]);
    });
    const ch = supabase
      .channel(`admin-support-${active.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${active.id}` }, (p) => {
        setMessages((prev) => prev.some((m) => m.id === (p.new as Message).id) ? prev : [...prev, p.new as Message]);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [active]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }); }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !active || !user) return;
    const { error } = await supabase.from("support_messages").insert({
      thread_id: active.id, sender_id: user.id, sender_role: "admin", message: draft.trim().slice(0, 2000),
    });
    if (error) { toast({ title: "Could not send", description: error.message, variant: "destructive" }); return; }
    setDraft("");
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

        <div className="mb-4 inline-flex rounded-xl border border-border bg-card p-1">
          <button onClick={() => setTab("support")} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider", tab === "support" ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
            <Headset className="h-3.5 w-3.5" /> Support ({threads.filter(t => t.ticket_type === "support").length})
          </button>
          <button onClick={() => setTab("contact")} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider", tab === "contact" ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
            <Mail className="h-3.5 w-3.5" /> Contact form ({threads.filter(t => t.ticket_type === "contact").length})
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <aside className="rounded-2xl border border-border bg-card/60 p-2">
              {visibleThreads.length === 0 && <div className="p-4 text-sm text-muted-foreground">No {tab === "contact" ? "contact messages" : "support chats"} yet.</div>}
              {visibleThreads.map((t) => (
                <button key={t.id} onClick={() => setActive(t)} className={cn("block w-full rounded-xl px-3 py-2 text-left text-sm transition-colors", active?.id === t.id ? "bg-accent/15 text-foreground" : "hover:bg-secondary")}>
                  <div className="font-bold truncate">{t.subject ?? "Support"}</div>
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
                    {messages.length === 0 && <div className="text-sm text-muted-foreground">No messages yet.</div>}
                    {messages.map((m) => {
                      const mine = m.sender_role === "admin";
                      const name = senderDisplayName({
                        senderId: m.sender_id,
                        senderRole: m.sender_role,
                        profile: m.sender_role === "customer" ? customerProfile : null,
                      });
                      return (
                        <div key={m.id} className={cn("flex flex-col gap-0.5 max-w-[80%]", mine ? "ml-auto items-end" : "items-start")}>
                          <div className={cn("whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary")}>{m.message}</div>
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{name} · {ROLE_BADGE[m.sender_role] ?? m.sender_role}</div>
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
                    <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Reply…" maxLength={2000} />
                    <Button type="submit" variant="hero" disabled={!draft.trim()}><Send className="h-4 w-4" /></Button>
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