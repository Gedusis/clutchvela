import { Link } from "react-router-dom";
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
    body: "Card checkout uses Stripe. The PayPal inquiry link opens a Discord support ticket and takes no payment. We do not store card details. Stripe is PCI-DSS Level 1 certified — the highest security standard in the payments industry.",
  },
  {
    title: "4. Account credentials",
    body: "For Solo orders, use the optional game login fields in checkout. Never put passwords in order chat, contact forms or Discord. If you skip these fields, ask support how to arrange access before play.",
  },
  {
    title: "5. Your rights",
    body: "You can request a copy or deletion of your personal data at any time via the contact page. We retain order metadata for accounting purposes as required by applicable law.",
  },
];

const Privacy = () => {
 const {t}=useLocale();
 return (
  <PageShell reading
    eyebrow="Privacy Notice"
    title="Your data and account access"
    subtitle="What we collect, how we use it, and how your payments stay protected."
  >
    <div className="divide-y divide-border">
      {[...sections,{title:t("experience.privacyTrainingTitle"),body:t("experience.privacyTrainingBody")}].map((s,i) => (
        <section key={s.title} id={i===3?"credentials":undefined} className="scroll-mt-24 pb-7">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-muted-foreground">{s.body}</p>
          {i===3 && <p className="mt-2">{t("journey.handoff")} Change your game password after play to end access with the old login. <Link to="/contact?topic=Saved+login+removal">Ask about removing stored details</Link>.</p>}
          {i===4 && <Link className="mt-2 inline-block py-2" to="/contact?topic=Data+request">Request a copy or deletion</Link>}
          {i===5 && <p className="mt-2"><Link to="/coaching-studio#coaching-clip-workspace">Review clip sharing</Link> · <Link to="/contact?topic=Clip+removal">Request clip removal</Link></p>}
        </section>
      ))}
    </div>
  </PageShell>
);
};

export default Privacy;