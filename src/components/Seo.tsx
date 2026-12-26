import {useLocale} from '@/i18n/LocaleContext';
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE = window.location.origin;
const DEFAULT_TITLE = "ClutchVela | Valorant & CS2 Rank Boosting";
const DEFAULT_DESC =
  "Fast, safe Valorant and CS2 rank boosting by pro players. Live support, sub-30 min start, 100% satisfaction guarantee.";

interface Meta { title: string; description: string; noindex?: boolean }

/** Per-route metadata. Dynamic routes fall back to a prefix match. */
const ROUTE_META: Record<string, Meta> = {
  "/": { title: DEFAULT_TITLE, description: DEFAULT_DESC },
  "/aim-training": {title:"Coaching | ClutchVela",description:"Human-led coaching for Valorant and CS2.",noindex:true},
  "/coaching-studio": {title:"Coaching | ClutchVela",description:"Private coaching clips, timestamp notes and session requests.",noindex:true},
  "/request": {title:"Service Request | ClutchVela",description:"Discuss your goals with ClutchVela support.",noindex:true},
  "/team": {title:"Meet the Team | ClutchVela",description:"Active verified boosters, their games, languages and profiles."},
  "/results": {title:"Verified Order Reviews | ClutchVela",description:"Customer feedback for completed ClutchVela orders, filtered by game and service."},
  "/membership": {
    title: "ClutchVela Membership — Discounts, Order Credit & Priority Boosts",
    description: "Three membership tiers with boost discounts, credit for future orders and priority queue slots. Cancel any time.",
  },
  "/about": {
    title: "About ClutchVela — Verified Pro Boosters",
    description: "Meet the team behind ClutchVela: hand-tested high-elo boosters, account-safe practices and 24/7 live support.",
  },
  "/contact": {
    title: "Contact ClutchVela Support — Valorant & CS2 Boosting Help",
    description: "Reach the ClutchVela team about orders, payments or your account. Live chat and ticket support.",
  },
  "/protection": {
    title: "ClutchVela Protection — Account Safety & Order Guarantees",
    description: "How ClutchVela protects your account and your payment: VPN matching, offline mode and refund guarantees.",
  },
  "/refund-policy": {
    title: "Refund Policy — ClutchVela",
    description: "When and how refunds are issued for Valorant and CS2 boosting orders at ClutchVela.",
  },
  "/disclaimer": {
    title: "Disclaimer — ClutchVela",
    description: "Legal disclaimer covering third-party game publishers, account risk and service limitations.",
  },
  "/privacy": {
    title: "Privacy Policy — ClutchVela",
    description: "What data ClutchVela collects, how it is stored, and how to request deletion under GDPR.",
  },
  "/terms": {
    title: "Terms of Service — ClutchVela",
    description: "The terms that govern boosting orders and memberships at ClutchVela.",
  },
  "/become-a-booster": {
    title: "Become a ClutchVela Booster — Apply & Get Paid",
    description: "Apply to boost for ClutchVela. Submit your peak rank proof, get verified and claim paid orders.",
  },
  "/auth": { title: "Sign in — ClutchVela", description: "Sign in or create your ClutchVela account to track your orders.", noindex: true },
  "/account": { title: "Account Settings | ClutchVela", description: "Manage your ClutchVela profile, password and current session.", noindex: true },
};

const PREFIX_META: [string, Meta][] = [
  ["/bundles/", { title: "Rank Bundle — ClutchVela", description: "Pre-priced rank bundles for Valorant and CS2 with fixed ETAs." }],
  ["/boosters/", { title: "Booster Profile — ClutchVela", description: "Verified ClutchVela booster profile with rank, games, languages and reviews." }],
  ["/coming-soon/", { title: "Coming Soon — ClutchVela", description: "This ClutchVela service is launching soon.", noindex: true }],
  ["/checkout", { title: "Checkout — ClutchVela", description: "Complete your boosting order securely.", noindex: true }],
  ["/dashboard", { title: "Dashboard — ClutchVela", description: "Your orders, membership and referrals.", noindex: true }],
  ["/orders/", { title: "Order — ClutchVela", description: "Track your boost progress.", noindex: true }],
  ["/admin", { title: "Admin — ClutchVela", description: "Staff area.", noindex: true }],
  ["/boosters", { title: "Open Orders — ClutchVela", description: "Claimable boost orders for verified boosters.", noindex: true }],
  ["/reset-password", { title: "Reset password — ClutchVela", description: "Set a new password for your ClutchVela account.", noindex: true }],
];

const upsert = (selector: string, attrs: Record<string, string>) => {
  let el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement(selector.startsWith("link") ? "link" : "meta");
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
};

/** Keeps document title, description, canonical, OG/Twitter tags and robots
 *  directives in sync with the current route. */
export const Seo = () => {
  const { pathname } = useLocation();
  const {t}=useLocale();

  useEffect(() => {
    const meta =
      pathname==='/accounts'||pathname.startsWith('/accounts/')?{title:t("market.heading")+" | ClutchVela",description:t("market.intro"),noindex:pathname!=="/accounts"}:
      pathname==='/account-leveling'?{title:t("productFlow.leveling")+" | ClutchVela",description:t("leveling.levelRange")}:
      pathname==='/coaching'?{title:t('coachingPage.nav')+' | ClutchVela',description:t('coachingPage.heroBody')}:ROUTE_META[pathname] ??
      PREFIX_META.find(([p]) => pathname.startsWith(p))?.[1] ??
      { title: DEFAULT_TITLE, description: DEFAULT_DESC };

    document.title = meta.title;
    upsert('meta[name="description"]', { name: "description", content: meta.description });
    upsert('link[rel="canonical"]', { rel: "canonical", href: `${SITE}${pathname}` });
    upsert('meta[name="robots"]', { name: "robots", content: meta.noindex ? "noindex, nofollow" : "index, follow" });
    upsert('meta[property="og:title"]', { property: "og:title", content: meta.title });
    upsert('meta[property="og:description"]', { property: "og:description", content: meta.description });
    upsert('meta[property="og:url"]', { property: "og:url", content: `${SITE}${pathname}` });
    upsert('meta[name="twitter:title"]', { name: "twitter:title", content: meta.title });
    upsert('meta[name="twitter:description"]', { name: "twitter:description", content: meta.description });
  }, [pathname,t]);

  return null;
};
