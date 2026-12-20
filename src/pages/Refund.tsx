import { useLocale } from "@/i18n/LocaleContext";
import { Link } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";

const sections = [
  {
    title: "1. Eligibility for a refund",
    body: "You may request a full refund at any time before a booster has been assigned to your order. Once a booster has logged in and started playing, refunds are pro-rated against work completed.",
  },
  {
    title: "2. Pro-rated refunds",
    body: "If your boost is partially complete (for example, 4 of 10 wins played), you will be refunded the unstarted portion in full. Completed games are non-refundable.",
  },
  {
    title: "3. Cancellations by ClutchVela",
    body: "If we cannot deliver your order due to game outages, account restrictions, or booster availability lasting longer than 72 hours, you receive a 100% refund automatically — no ticket required.",
  },
  {
    title: "4. Account safety guarantee",
    body: "If your account is suspended by Riot or Valve as a direct result of our boosting activity (excluding pre-existing infractions), you are entitled to a full refund of the affected order plus 1 month of free Premium Membership.",
  },
  {
    title: "5. How to request a refund",
    body: "Contact support through our contact page or on Discord. Include your order number and reason for requesting a refund. Refunds are processed back to the original payment method within 3–5 business days.",
  },
  {
    title: "6. Membership refunds",
    body: "Premium Membership is billed monthly and can be cancelled at any time. Benefits end immediately when you cancel — no partial refunds for unused days.",
  },
  {
    title: "7. Credits & cashback",
    body: "Cashback credits are non-refundable in cash but never expire. They can be applied toward any future order, up to 50% of the order total.",
  },
];

const Refund = () => {
 const {t}=useLocale();
 return (
  <PageShell
    eyebrow="Refund Policy"
    title="Fair, fast, no fine print."
    subtitle="If something goes wrong, we make it right. Here's exactly how refunds work at ClutchVela."
  >
    <div className="mx-auto max-w-3xl space-y-5">
      {sections.map((s,index) => (
        <div key={s.title} className="rounded-2xl border border-border bg-card/60 p-6">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{s.body}</p>
          {index===4&&<Link className="mt-2 inline-flex min-h-11 items-center text-accent underline" to="/contact">{t("polish.contact")}</Link>}
        </div>
      ))}
      <p className="pt-4 text-center text-xs text-muted-foreground">
        Last updated: {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}
      </p>
    </div>
  </PageShell>
);

};
export default Refund;