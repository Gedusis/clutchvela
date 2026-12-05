import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { mergeMessages, readSessionValue, writeSessionValue } from "@/lib/supportState";
type Thread = {
  id: string;
  subject: string | null;
  status: string;
  created_at: string;
};
type Message = {
  id: string;
  message: string;
  sender_role: string;
  created_at: string;
};
function SupportTicketsSession() {
  const { user } = useAuth();
  const { t } = useLocale();
  const [threads, setThreads] = useState<Thread[]>([]),
    [active, setActive] = useState<Thread | null>(null),
    [messages, setMessages] = useState<Message[]>([]),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const activeRef = useRef<string | undefined>(undefined);
  activeRef.current = active?.id;
  const sendLock = useRef(false);
  const draftKey = "cv-ticket-draft:" + user?.id + ":" + active?.id;
  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const refresh = async () => { try {const {data,error} = await supabase
      .from("support_threads")
      .select("id,subject,status,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
        if (!mounted) return;
        if (error) setError(error.message);
        else {setError("");setThreads(current=>mergeMessages(current,data || []).reverse());}
      }catch{if(mounted)setError(t("experience.loadError"));}
      };
    void refresh();
    const channel = supabase
      .channel("my-tickets-" + user.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"support_threads",filter:"user_id=eq."+user.id},({new:row})=>{if(mounted)setThreads(current=>mergeMessages([row as Thread],current).reverse());})
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "support_threads",
          filter: "user_id=eq." + user.id,
        },
        ({ new: row }) => {
          setThreads((current) =>
            current.map((item) =>
              item.id === row.id ? (row as Thread) : item,
            ),
          );
          setActive((current) =>
            current?.id === row.id ? (row as Thread) : current,
          );
        },
      )
      ;
    subscribeWithSnapshot(channel,refresh);
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [user,t]);
  const activeId = active?.id;
  useEffect(() => {
    setMessages([]);
    setDraft(readSessionValue(draftKey).slice(0,2000));
    setError("");
    if (!activeId) return;
    let mounted = true;
    const refresh = async () => { try {const {data,error} = await supabase
      .from("support_messages")
      .select("id,message,sender_role,created_at")
      .eq("thread_id", activeId)
      .order("created_at");
        if (!mounted) return;
        if (error) setError(error.message);
        else {setError("");
          setMessages((current) => {
            const all = new Map(
              [...(data || []), ...current].map((row) => [row.id, row]),
            );
            return [...all.values()].sort((a, b) =>
              a.created_at.localeCompare(b.created_at),
            );
          });}
      }catch{if(mounted)setError(t("experience.loadError"));}
      };
    void refresh();
    const channel = supabase
      .channel("ticket-panel-" + activeId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: "thread_id=eq." + activeId,
        },
        ({ new: row }) =>
          setMessages((current) =>
            current.some((item) => item.id === row.id)
              ? current
              : [...current, row as Message],
          ),
      )
      ;
    subscribeWithSnapshot(channel,refresh);
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [activeId,draftKey,t]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !active || sendLock.current || active.status === "closed" || !draft.trim())
      return;
    setBusy(true);
    sendLock.current=true;
    setError("");
    const threadId=active.id, body=draft.trim();
    try { const { data, error } = await supabase
      .from("support_messages")
      .insert({
        thread_id: active.id,
        sender_id: user.id,
        sender_role: "customer",
        message: body,
      })
      .select("id,message,sender_role,created_at")
      .single();
    if (error) throw error;
    if(activeRef.current !== threadId) return;
    setDraft(current=>{if(current.trim()===body){writeSessionValue(draftKey,"");return "";}return current;});
    setMessages((current) =>
      current.some((row) => row.id === data.id) ? current : [...current, data],
    );
    } catch (error) {if(activeRef.current===threadId)setError(error instanceof Error ? error.message : t("common.somethingWentWrong"));}
    finally {setBusy(false);sendLock.current=false;}
  }
  return (
    <section id="support-tickets" className="my-8 rounded-2xl border border-border bg-card/60 p-5">
      <h2 className="mb-4 text-xl font-bold">
        {t("experience.supportTickets")}
      </h2>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-[240px_1fr]">
        <nav className="space-y-2">
          {threads.map((thread) => (
            <button
              disabled={busy}
              key={thread.id}
              className="block w-full rounded-lg [overflow-wrap:anywhere] border border-border p-3 text-left text-sm aria-pressed:border-accent"
              aria-pressed={thread.id === active?.id}
              onClick={() => setActive(thread)}
            >
              {thread.subject || t("support.title")}
              <span className="mt-1 block text-xs text-muted-foreground">
                {t("experience.ticketStatus")}: {thread.status}
              </span>
            </button>
          ))}
        </nav>
        {active ? (
          <div>
            <div tabIndex={0} role="log" aria-label={t("support.title")} className="max-h-80 space-y-3 overflow-auto">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={
                    "rounded-xl border border-border p-4 text-sm " +
                    (message.sender_role === "customer"
                      ? "bg-background/30"
                      : "bg-accent/5")
                  }
                >
                  <p className="whitespace-pre-wrap">{message.message}</p>
                  <time className="mt-2 block text-xs text-muted-foreground">
                    {new Date(message.created_at).toLocaleString()}
                  </time>
                </div>
              ))}
            </div>
            <form onSubmit={send} className="mt-4">
              <Textarea
                value={draft}
                onChange={(event) => {setDraft(event.target.value);writeSessionValue(draftKey,event.target.value);}}
                required
                maxLength={2000}
                disabled={active.status === "closed"}
                aria-label={t("support.title")}
              />
              <Button
                className="mt-3"
                disabled={busy || active.status === "closed"}
              >
                {t("common.send")}
              </Button>
            </form>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("experience.noTickets")}
          </p>
        )}
      </div>
      <Button asChild variant="outline" className="mt-5">
        <Link to="/contact">{t("support.title")} →</Link>
      </Button>
    </section>
  );
}
export function SupportTickets() { const {user}=useAuth(); return <SupportTicketsSession key={user?.id||"guest"}/>; }
