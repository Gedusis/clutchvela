import { useLocale } from "@/i18n/LocaleContext";
import { Link } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";

const sections = [
  {
    title: "1. Eligibility for a refund",
    body: "Check the latest status in your order before contacting support.",
  },
  {
    title: "2. Pro-rated refunds",
    body: "If your boost is partially complete (for example, 4 of 10 wins delivered, with 6 remaining), you will be refunded the unstarted portion in full. Completed games are non-refundable.",
  },
  {
    title: "3. Cancellations by ClutchVela",
    body: "If we cannot deliver your order due to game outages, account restrictions, or booster availability lasting longer than 72 hours, you receive a 100% refund automatically — no ticket required.",
  },
  {
    title: "4. Refunds after a qualifying suspension",
    body: "If your account is suspended by Riot or Valve as a direct result of our boosting activity (excluding pre-existing infractions), you are entitled to a full refund of the affected order plus 1 month of free Premium Membership.",
  },
  {
    title: "5. How to request a refund",
    body: "Use the support link in your order, contact us here, or message support on Discord. Include your order number and reason. Refunds are processed back to the original payment method within 3–5 business days.",
  },
  {
    title: "6. Membership refunds",
    body: "Premium Membership is billed monthly and can be cancelled at any time. There are no partial refunds for unused days.",
  },
  {
    title: "7. Credits & cashback",
    body: "Cashback credits are non-refundable in cash but never expire. They can be applied toward any future order, up to 50% of the order total.",
  },
];

const Refund = () => {
  const {t}=useLocale();
  return (
  <PageShell reading
    eyebrow="Refund Policy"
    title="Refunds by order stage"
    subtitle="Find your order status, check which work is refundable and contact the team."
  >
    <div className="divide-y divide-border">
      {sections.map((s,i) => (
        <section key={s.title} id={["stages","example","timing","safety","request","membership","credit"][i]} className="scroll-mt-24 pb-7">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-muted-foreground">{s.body} {i===5 && t("perks.end")}</p>
          {i===0 && <dl className="mt-4 space-y-4">
            <div><dt className="font-semibold">Before assignment</dt><dd>You can request a full refund.</dd></div>
            <div><dt className="font-semibold">Assigned, play hasn’t started</dt><dd>Contact support immediately to check eligibility before play begins. Include your order reference.</dd></div>
            <div><dt className="font-semibold">In progress</dt><dd>Request a prorated refund for the unplayed portion.</dd></div>
            <div><dt className="font-semibold">Completed</dt><dd>Completed games are non-refundable. Report a delivery issue or suspension for review under the sections below.</dd></div>
          </dl>}
          {(i===0 || i===4) && <Link className="mt-3 inline-block py-2" to="/contact?topic=Order+question">Ask support about a refund</Link>}
        </section>
      ))}
    </div>
  </PageShell>
  );
};
export default Refund;