import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { mountDiscordStats } from "@/lib/communityStats";

const preview = import.meta.env.MODE === "public-preview";
const discordInvite = "https://discord.gg/N4J4NG8EW";
const socials = [
  ["instagram", "https://www.instagram.com/clutchvela/", "footer.instagram"],
  ["x", "https://x.com/ClutchVela", "footer.x"],
  ["tiktok", "https://www.tiktok.com/@clutchvela", "footer.tiktok"],
  ["youtube", "https://www.youtube.com/@ClutchVela", "footer.youtube"],
  ["discord", discordInvite, "footer.discord"],
  ["email", "/contact", "footer.contact"],
] as const;

type Column = {
  title: string;
  game?: "val" | "cs";
  links: [label: string, href: string][];
};

// Keep these in the same order as the authored landing footer (footer-socials.test.tsx).
const columns: Column[] = [
  {
    title: "calculator.game.valorant", game: "val",
    links: [
      ["footer.rankBoost", "/configure?game=valorant&service=rank"],
      ["productFlow.leveling", "/account-leveling?game=valorant&from=1&to=2"],
      ["footer.coaching", "/coaching?game=valorant&service=coaching"],
      ["footer.placementGames", "/configure?game=valorant&service=placement"],
      ["footer.winBoost", "/configure?game=valorant&service=wins"],
      ["nav.accounts", "/accounts"],
    ],
  },
  {
    title: "calculator.game.cs2", game: "cs",
    links: [
      ["footer.premier", "/configure?game=cs2&service=rank"],
      ["footer.mapBoost", "/configure?game=cs2&service=map"],
      ["footer.coaching", "/coaching?game=cs2&service=coaching"],
      ["productFlow.faceit", "/coaching?game=cs2&service=faceit"],
      ["productFlow.leveling", "/account-leveling?game=cs2&from=1&to=2"],
      ["calculator.service.premierPlacements", "/configure?game=cs2&service=placement"],
      ["footer.winBoost", "/configure?game=cs2&service=wins"],
      ["footer.wingman", "/configure?game=cs2&service=wingman"],
    ],
  },
  {
    title: "footer.colCompany",
    links: [
      ["experience.teamTitle", "/team"],
      ["experience.resultsTitle", "/results"],
      ["footer.about", "/about"],
      ["footer.becomeBooster", "/become-a-booster"],
      ["productFlow.why", "/#why"],
    ],
  },
  {
    title: "journey.help",
    links: [
      ["coachingPage.nav", "/coaching"],
      ["auth.createAccount", "/auth?mode=signup"],
      ["nav.membership", "/membership"],
      ["footer.contact", "/contact"],
      ["productFlow.reviews", "/#reviews"],
      ["nav.faq", "/#faq"],
      ["footer.backTop", "#root"],
    ],
  },
  {
    title: "footer.legal",
    links: [
      ["footer.terms", "/terms"],
      ["footer.privacyNotice", "/privacy"],
      ["footer.refundPolicy", "/refund-policy"],
      ["footer.tradeShield", "/protection"],
      ["footer.disclaimer", "/disclaimer"],
    ],
  },
];

const previewHidden = new Set(["/team", "/results", "/about", "/become-a-booster", "/contact", "/auth?mode=signup", "/membership", "/#reviews"]);
function visible(href: string) {
  if (preview) return !previewHidden.has(href);
  return import.meta.env.MODE !== "storefront" || href !== "/#reviews";
}

function CommunityLink() {
  const { t } = useLocale();
  const link = useRef<HTMLAnchorElement>(null);

  // Avoid polling Discord on product pages unless the footer is actually in view.
  useEffect(() => {
    const node = link.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        stop ??= mountDiscordStats(node, discordInvite);
      } else {
        stop?.();
        stop = undefined;
      }
    });
    observer.observe(node);
    return () => { observer.disconnect(); stop?.(); };
  }, []);

  return (
    <a ref={link} className="footerCommunity" href="/#community" aria-label={t("footer.community")}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><use href="/social-icons.svg#discord-color" /></svg>
      <span data-discord-fallback>{t("footer.community")}</span>
      <span data-discord-stat hidden><b data-member-total /> {t("footer.members")}</span>
      <span className="footerPresence" data-discord-stat hidden><i /><b data-presence-total /> {t("footer.online")}</span>
    </a>
  );
}

export const Footer = () => {
  const { t } = useLocale();
  return (
    <footer id="footer" className="siteFooter">
      <div className="footerMain">
        <div className="footerIntro">
          <a className="footerBrand" href="/" aria-label="ClutchVela">Clutch<span>Vela</span></a>
          <p>{t("detail.tagline")}</p>
          <CommunityLink />
          <div className="footerSocials" role="group" aria-label={t("footer.channels")}>
            {socials.filter(([, href]) => visible(href)).map(([brand, href, key]) => {
              const label = t(key);
              const props = { className: "cv-social-link", "data-social": brand, "aria-label": label, title: label };
              const icon = (
                <>
                  <svg className="cv-social-mono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href={`/social-icons.svg#${brand}`} /></svg>
                  <svg className="cv-social-color" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href={`/social-icons.svg#${brand}-color`} /></svg>
                </>
              );
              return brand === "email" ? (
                <Link key={brand} to={href} {...props}>{icon}</Link>
              ) : (
                <a key={brand} href={href} target="_blank" rel="noopener noreferrer" {...props}>{icon}</a>
              );
            })}
          </div>
        </div>

        {columns.map(({ title, game, links }) => (
          <div key={title} className="footerCol" data-footer={game}>
            <h3>{t(title)}</h3>
            {links.filter(([, href]) => visible(href)).map(([key, href]) => href === "#root" ? (
              <a key={href} href={href}>{t(key)}</a>
            ) : (
              <Link key={href} to={href} reloadDocument={href.startsWith("/#")}>
                {t(key)}{game && <span className="sr-only"> · {t(title)}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="footerBase">
        <div>
          <span>© {new Date().getFullYear()} ClutchVela · {t("footer.country")}. {t("footer.rights")}</span>
          <span>{t("footer.notAffiliated")}</span>
        </div>
        {!preview && (
          <div className="footerMethods" role="group" aria-label={t("footer.paymentOptions")}>
            <span className="cardCheckout">{t(import.meta.env.MODE === "storefront" ? "footer.wallets" : "footer.cards")}</span>
            <div className="cardMarks" role="img" aria-label={t("footer.cardBrands")}>
              <b>VISA</b>
              <svg viewBox="0 0 52 32" aria-hidden="true">
                <circle cx="20" cy="16" r="11" fill="#eb001b" />
                <circle cx="32" cy="16" r="11" fill="#f79e1b" />
                <path d="M26 6.78a11 11 0 0 1 0 18.44 11 11 0 0 1 0-18.44" fill="#ff5f00" />
              </svg>
              <strong>stripe</strong>
            </div>
          </div>
        )}
      </div>
    </footer>
  );
};
