import { PageShell } from "@/components/sections/PageShell";
import { Crown, Shield, Zap, Users } from "lucide-react";

const stats = [
  { value: "12k+", label: "Boosts completed" },
  { value: "4.8 / 5", label: "Average rating" },
  { value: "24/7",   label: "Live support" },
  { value: "60+",    label: "Pro boosters" },
];

const values = [
  { icon: Shield, title: "Account-safe by design", body: "VPN matched to your region, appear-offline mode, and zero chat with your friends. Your account looks like you played it." },
  { icon: Zap, title: "Speed without shortcuts", body: "Boosters start within minutes of payment. Most orders finish before the ETA we quote at checkout." },
  { icon: Users, title: "Real humans, real ranks", body: "Every booster is hand-tested. No bots, no scripts, no AI play — just verified high-elo players." },
  { icon: Crown, title: "Built for the long game", body: "Members earn cashback, friend codes, and priority slots. The more you play, the more we give back." },
];

const About = () => (
  <PageShell
    eyebrow="About ClutchVela"
    title="Boosting, but kingly."
    subtitle="ClutchVela is a small team of competitive players who got tired of slow, sketchy boosting services. We built the platform we wanted to use ourselves."
  >
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-2xl border border-border bg-card/60 p-6 text-center">
          <div className="text-3xl font-extrabold text-accent">{s.value}</div>
          <div className="mt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{s.label}</div>
        </div>
      ))}
    </div>

    <div className="mt-12 grid gap-4 md:grid-cols-2">
      {values.map((v) => {
        const Icon = v.icon;
        return (
          <div key={v.title} className="rounded-2xl border border-border bg-card/60 p-6">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold">{v.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{v.body}</p>
          </div>
        );
      })}
    </div>

    <div className="mt-12 rounded-3xl border border-accent/30 bg-gradient-to-br from-card to-background p-8 sm:p-10">
      <h2 className="text-2xl font-extrabold">Our story</h2>
      <div className="mt-4 space-y-4 text-sm text-muted-foreground sm:text-base">
        <p>ClutchVela started as a Discord between three Immortal-tier friends who kept getting messages from their teammates: <em>"Can you boost my account?"</em> What began as casual help turned into a queue, then a waitlist — and finally a platform.</p>
        <p>Today we run boosts across Valorant and CS2 in EU and NA, with a roster of fully vetted boosters. Every order is monitored, every booster is rated, and every customer has a direct line to the team that owns the company.</p>
        <p>No outsourcing. No farms. Just a small crew that takes ranked seriously.</p>
      </div>
    </div>
  </PageShell>
);

export default About;