import { useLocation, Link } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Hourglass, Bell, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";

const FEATURE_META: Record<string, { title: string; subtitle: string }> = {
  faceit:   { title: "Faceit Boosting", subtitle: "Faceit ELO and level boosting is in private beta. Drop your email to get the launch invite." },
  coaching: { title: "Pro Coaching",    subtitle: "1-on-1 sessions with Immortal+ and 25k+ Premier coaches. Spots open soon." },
  twitter:  { title: "X (Twitter)",     subtitle: "Our X account is launching soon. Follow us on Discord, Instagram or TikTok in the meantime." },
  facebook: { title: "Facebook",        subtitle: "Our Facebook page is launching soon. Follow us on Discord, Instagram or TikTok in the meantime." },
  youtube:  { title: "YouTube",         subtitle: "Our YouTube channel is launching soon. Follow us on Discord, Instagram or TikTok in the meantime." },
};

const ComingSoon = () => {
  const { pathname } = useLocation();
  const slug = pathname.split("/").pop() || "";
  const meta = FEATURE_META[slug] ?? { title: "Coming Soon", subtitle: "This feature is being polished. Check back shortly." };

  const [email, setEmail] = useState("");
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    toast.success("You're on the list — we'll email you at launch.");
    setEmail("");
  };

  return (
    <PageShell eyebrow="Coming Soon" title={meta.title} subtitle={meta.subtitle}>
      <div className="mx-auto max-w-xl">
        <div className="rounded-3xl border border-accent/30 bg-gradient-to-br from-card to-background p-8 text-center sm:p-12">
          <div className="mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Hourglass className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-extrabold">We're cooking.</h2>
          <p className="mt-2 text-sm text-muted-foreground">Get notified the moment {meta.title} goes live.</p>

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1"
            />
            <Button type="submit" variant="hero" className="gap-2">
              <Bell className="h-4 w-4" /> Notify me
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-5">
            <Button asChild variant="ghost" size="sm" className="gap-2 text-muted-foreground">
              <Link to="/"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  );
};

export default ComingSoon;