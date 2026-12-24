import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { PageShell } from "@/components/sections/PageShell";

const sections = [
  {
    title: "1. Acceptance of terms",
    body: "By placing an order on ClutchVela you agree to these Terms, our Refund Policy, our Privacy Notice and our Disclaimer.",
  },
  {
    title: "2. Service description",
    body: "ClutchVela provides game boosting and coaching services for Valorant and Counter-Strike 2, plus optional Premium Membership subscriptions. Services are provided by independent verified boosters under ClutchVela supervision.",
  },
  {
    title: "3. Refunds",
    body: "Funds are held securely for 24 hours after purchase. You can request a full refund before assignment. If assigned but unstarted, ask support to review your order. After play starts, refunds are prorated for the unplayed portion. Completed games are non-refundable, subject to the Refund Policy protections.",
  },
  {
    title: "4. Account responsibility",
    body: "You are responsible for any account you submit for boosting. You confirm you are the rightful owner of the account, and that providing it to a booster does not violate any agreement you have personally accepted with the game publisher.",
  },
  {
    title: "5. Limitation of liability",
    body: "ClutchVela is not liable for actions taken by game publishers (including warnings, restrictions or bans) beyond the refund protections offered in our Refund Policy.",
  },
  {
    title: "6. Subscriptions",
    body: "Premium Membership renews monthly. You can cancel at any time from the membership page.",
  },
];

const Terms = () => {
  const {t}=useLocale();
  return (
  <PageShell reading
    eyebrow="Terms of Service"
    title="Using ClutchVela"
    subtitle="The basic terms that govern your use of ClutchVela and our services."
  >
    <div className="divide-y divide-border">
      {sections.map((s,i) => (
        <section key={s.title}  className="scroll-mt-24 pb-7">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-muted-foreground">{s.body} {i===5 && t("perks.end")}</p>
          {i===0 && <p className="mt-3"><Link to="/refund-policy">Refund policy</Link> · <Link to="/privacy">Privacy notice</Link> · <Link to="/disclaimer">Disclaimer</Link></p>}
          {i===2 && <p className="mt-3"><Link to="/refund-policy#stages">Refunds by order stage</Link> · <Link to="/refund-policy#example">Prorated refund example</Link></p>}
        </section>
      ))}
    </div>
  </PageShell>
  );
};

export default Terms;