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
    body: "Funds are held securely for 24 hours after purchase. No refunds are issued once a service has started or been delivered, except where covered by our Refund Policy. Refunds are available before a booster has been assigned. See the Refund Policy for full terms.",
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
    body: "Premium Membership renews monthly. You can cancel at any time from your dashboard; cancellation takes effect at the end of the current billing cycle.",
  },
];

const Terms = () => (
  <PageShell
    eyebrow="Terms of Service"
    title="Clear rules, fair use."
    subtitle="The basic terms that govern your use of ClutchVela and our services."
  >
    <div className="mx-auto max-w-3xl space-y-5">
      {sections.map((s) => (
        <div key={s.title} className="rounded-2xl border border-border bg-card/60 p-6">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{s.body}</p>
        </div>
      ))}
    </div>
  </PageShell>
);

export default Terms;