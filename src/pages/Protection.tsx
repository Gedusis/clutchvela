import { Link } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";

export default function Protection() {
  const {t}=useLocale();
  return <PageShell reading eyebrow="TradeShield" title="What your boost includes"
    subtitle="Both modes include verified booster assignment, order tracking and messaging. Your order history helps support review a dispute.">
    <dl className="divide-y divide-border border-y border-border">
      <div className="py-5"><dt className="text-lg font-bold">Solo</dt>
        <dd className="mt-2">A booster plays on your account. Only use the designated checkout fields for login details. Appear Offline is a paid extra when available. <Link to="/privacy#credentials">Who can see your login?</Link></dd></div>
      <div className="py-5"><dt className="text-lg font-bold">Duo</dt>
        <dd className="mt-2">You play alongside a booster and keep your login private. The calculator shows available extras separately from the mode price.</dd></div>
    </dl>
    <h2 className="text-xl font-bold">Risks and delays</h2>
    <p>{t("journey.risk")} {t("journey.timing")} If delivery fails, the reason and the amount already played affect your refund. <Link to="/refund-policy#stages">Check order stages</Link> or <Link to="/refund-policy#timing">read the 72-hour non-delivery rule</Link>.</p>
    <h2 className="text-xl font-bold">Get help with an order</h2>
    <p>Include your order reference, the last update and what went wrong. Leave out passwords and payment details.</p>
    <Link className="mt-2 inline-block py-3" to="/contact?topic=Order+question">Contact order support</Link>
  </PageShell>;
}
