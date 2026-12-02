import { Link } from "react-router-dom";
import { ShieldCheck, EyeOff, Wallet, Globe, LockKeyhole, Headset, CheckCircle2, ArrowRight } from "lucide-react";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";

const pillars = [
  {
    icon: ShieldCheck,
    title: "Verified boosters only",
    body: "Every booster is manually reviewed before they can take orders, and only active verified accounts can work on live boosts.",
  },
  {
    icon: EyeOff,
    title: "Private by default",
    body: "Offline mode, muted comms, and account-handling rules are designed to keep your boosting session discreet.",
  },
  {
    icon: Globe,
    title: "Region-matched routing",
    body: "We match you with the right region setup to reduce suspicious login patterns and keep gameplay natural.",
  },
  {
    icon: LockKeyhole,
    title: "Protected credentials",
    body: "Solo-order credentials stay protected and are only visible where needed for order delivery.",
  },
  {
    icon: Wallet,
    title: "Refund protection",
    body: "If we cannot start within our promised window or the order cannot be completed, you get a fair refund under our policy.",
  },
  {
    icon: Headset,
    title: "Human support 24/7",
    body: "Real support agents can step in on active orders, payment issues, or safety questions any time.",
  },
];

const Protection = () => (
  <PageShell
    eyebrow="TradeShield"
    title="TradeShield protection for every boost"
    subtitle="Clear protection standards, safer account handling, and human support before, during, and after your order."
  >
    <div className="space-y-10">
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {pillars.map((item) => (
          <article key={item.title} className="rounded-2xl border border-border bg-card/60 p-6">
            <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-accent/15 text-accent">
              <item.icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold">{item.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 rounded-2xl border border-border bg-card/50 p-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Included automatically
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">What TradeShield covers</h2>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span>Verified booster assignment and monitored order flow.</span></li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span>Protected order messaging and a support trail for dispute resolution.</span></li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span>Refund eligibility when delivery timelines or completion standards are not met.</span></li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span>Priority support escalation for active high-value or urgent orders.</span></li>
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-background/50 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Fast facts</div>
          <div className="mt-4 space-y-4">
            <div>
              <div className="text-sm font-semibold">Safer booster matching</div>
              <div className="text-sm text-muted-foreground">Only reviewed boosters can claim customer orders.</div>
            </div>
            <div>
              <div className="text-sm font-semibold">Support-first dispute handling</div>
              <div className="text-sm text-muted-foreground">You can contact support directly from the site while an order is active.</div>
            </div>
            <div>
              <div className="text-sm font-semibold">Refund terms stay visible</div>
              <div className="text-sm text-muted-foreground">Protection language matches the live refund policy instead of vague promises.</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="hero" className="gap-2">
              <Link to="/#calculator">Start protected order <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/refund-policy">Refund policy</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  </PageShell>
);

export default Protection;