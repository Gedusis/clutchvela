import { useLocale } from "@/i18n/LocaleContext";
import { PageShell } from "@/components/sections/PageShell";

const sections = [
  {
    title: "1. What we collect",
    body: "Account email, display name, optional Discord handle, order details, and — for solo orders only — game account credentials supplied by you. Payment details are entered directly with Stripe and never reach our servers.",
  },
  {
    title: "2. How we use your data",
    body: "Strictly to deliver and support your orders: matching you with a verified booster, providing order updates, processing payments, and answering support requests. We do not sell your data and do not share it with third parties for marketing.",
  },
  {
    title: "3. Payment security",
    body: "All payments are securely processed via Stripe. We do not store card details. Stripe is PCI-DSS Level 1 certified — the highest security standard in the payments industry.",
  },
  {
    title: "4. Account credentials",
    body: "Game-account credentials provided for solo boosts are encrypted at rest and only made available to your assigned, verified booster for the duration of the order. You can rotate your password the moment your boost is complete.",
  },
  {
    title: "5. Your rights",
    body: "You can request a copy or deletion of your personal data at any time via the contact page. We retain order metadata for accounting purposes as required by applicable law.",
  },
];

const Privacy = () => {
 const {t}=useLocale();
 return (
  <PageShell
    eyebrow="Privacy Notice"
    title="Your data is handled securely."
    subtitle="What we collect, how we use it, and how your payments stay protected."
  >
    <div className="mx-auto max-w-3xl space-y-5">
      {[...sections,{title:t("experience.privacyTrainingTitle"),body:t("experience.privacyTrainingBody")}].map((s) => (
        <div key={s.title} className="rounded-2xl border border-border bg-card/60 p-6">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{s.body}</p>
        </div>
      ))}
    </div>
  </PageShell>
);
};

export default Privacy;