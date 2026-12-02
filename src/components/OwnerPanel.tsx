import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Crown, Copy, RefreshCw, Loader2 } from "lucide-react";

type TargetRole = "admin" | "support" | "owner";
type ExpiryChoice = "1d" | "7d" | "30d" | "never";

interface InviteRow {
  id: string;
  code: string;
  target_role: string;
  expires_at: string | null;
  redeemed_at: string | null;
  note: string | null;
  created_at: string;
}

const expiryToDate = (c: ExpiryChoice): string | null => {
  if (c === "never") return null;
  const days = c === "1d" ? 1 : c === "7d" ? 7 : 30;
  return new Date(Date.now() + days * 86_400_000).toISOString();
};

export const OwnerPanel = () => {
  const { toast } = useToast();
  const [monthCode, setMonthCode] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState(false);
  const [target, setTarget] = useState<TargetRole>("admin");
  const [expiry, setExpiry] = useState<ExpiryChoice>("7d");
  const [note, setNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [invites, setInvites] = useState<InviteRow[]>([]);

  const loadCode = async () => {
    setBusyCode(true);
    const { data, error } = await supabase.rpc("ensure_current_owner_code");
    setBusyCode(false);
    if (error) {
      toast({ title: "Could not load monthly code", description: error.message, variant: "destructive" });
      return;
    }
    setMonthCode(data as string);
  };

  const loadInvites = async () => {
    const { data } = await supabase
      .from("admin_invite_codes")
      .select("id, code, target_role, expires_at, redeemed_at, note, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    setInvites((data ?? []) as InviteRow[]);
  };

  useEffect(() => { loadCode(); loadInvites(); }, []);

  const generate = async () => {
    setGenerating(true);
    const { data, error } = await supabase.rpc("create_invite_code", {
      _target_role: target,
      _expires_at: expiryToDate(expiry) as unknown as string,
      _note: note || null,
    });
    setGenerating(false);
    if (error) {
      toast({ title: "Could not generate code", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `${target.toUpperCase()} code created`, description: data as string });
    setNote("");
    loadInvites();
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: text });
  };

  const ym = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long" });

  return (
    <section className="mt-10 rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/5 to-transparent p-5">
      <div className="mb-4 flex items-center gap-2 text-accent">
        <Crown className="h-4 w-4" />
        <h2 className="text-lg font-bold">Owner controls</h2>
      </div>

      {/* Monthly owner code */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Owner code · {ym}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="rounded-md bg-background/60 px-3 py-2 font-mono text-sm">
            {busyCode ? "…" : monthCode ?? "—"}
          </code>
          {monthCode && (
            <Button size="sm" variant="ghost" onClick={() => copy(monthCode)}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={loadCode} disabled={busyCode}>
            <RefreshCw className={`h-3.5 w-3.5 ${busyCode ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Share this code only with people you want to make owners. It rotates automatically at the start of every month.
        </p>
      </div>

      {/* Generate invite codes */}
      <div className="mt-4 rounded-2xl border border-border bg-card p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Generate staff invite code
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]">
          <Select value={target} onValueChange={(v) => setTarget(v as TargetRole)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="support">Support</SelectItem>
              <SelectItem value="owner">Owner</SelectItem>
            </SelectContent>
          </Select>
          <Select value={expiry} onValueChange={(v) => setExpiry(v as ExpiryChoice)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1d">Expires in 1 day</SelectItem>
              <SelectItem value="7d">Expires in 7 days</SelectItem>
              <SelectItem value="30d">Expires in 30 days</SelectItem>
              <SelectItem value="never">Never expires</SelectItem>
            </SelectContent>
          </Select>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. 'For Alex')" maxLength={120} />
          <Button onClick={generate} disabled={generating} variant="hero">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate"}
          </Button>
        </div>
      </div>

      {/* Recent codes */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="p-3 text-left">Code</th>
              <th className="p-3 text-left">Role</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Expires</th>
              <th className="p-3 text-left">Note</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {invites.length === 0 && (
              <tr><td colSpan={6} className="p-4 text-center text-xs text-muted-foreground">No codes yet.</td></tr>
            )}
            {invites.map((c) => {
              const expired = c.expires_at && new Date(c.expires_at) < new Date();
              const status = c.redeemed_at ? "Used" : expired ? "Expired" : "Active";
              return (
                <tr key={c.id} className="border-b border-border/50 last:border-0">
                  <td className="p-3 font-mono text-xs">{c.code}</td>
                  <td className="p-3 text-xs uppercase">{c.target_role}</td>
                  <td className="p-3 text-xs">{status}</td>
                  <td className="p-3 text-xs text-muted-foreground">
                    {c.expires_at ? new Date(c.expires_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">{c.note ?? "—"}</td>
                  <td className="p-3 text-right">
                    {!c.redeemed_at && !expired && (
                      <Button size="sm" variant="ghost" onClick={() => copy(c.code)}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};