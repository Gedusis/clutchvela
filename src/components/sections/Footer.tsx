

const logo = "/clutchvela.svg";

import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

type SocialBrand='instagram'|'tiktok'|'discord'|'email'|'x'|'youtube';
const SocialIcon=({brand}:{brand:SocialBrand})=><><svg className="cv-social-mono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href={'/social-icons.svg#'+brand}/></svg><svg className="cv-social-color" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href={'/social-icons.svg#'+brand+'-color'}/></svg></>;

type FooterLink = { labelKey: string; to: string };

export const Footer = () => {
  const { t } = useLocale();

  const visible = (url?:string) => import.meta.env.MODE !== "public-preview" || !["/team","/results","/about","/become-a-booster","/contact"].includes(url ?? "");
  const COLUMNS: { titleKey: string; links: FooterLink[] }[] = [
    {
      titleKey: "footer.colGames",
      links: [
        { labelKey: "market.heading", to: "/accounts" },
        { labelKey: "footer.valorant", to: "/configure?game=valorant&service=rank#calculator" },
        { labelKey: "footer.cs2",      to: "/configure?game=cs2&service=rank#calculator" },
      ],
    },
    {
      titleKey: "footer.colServices",
      links: [
        { labelKey: "footer.rankBoost",       to: "/configure?service=rank#calculator" },
        { labelKey: "footer.placementGames",  to: "/configure?service=placement#calculator" },
        { labelKey: "footer.winBoost",        to: "/configure?service=wins#calculator" },
        { labelKey: "footer.wingman",         to: "/configure?game=cs2&service=wingman#calculator" },
        { labelKey: "footer.mapBoost",        to: "/configure?game=cs2&service=map#calculator" },
        { labelKey: "footer.faceit",          to: "/coaching?game=cs2&service=faceit" },
        { labelKey: "productFlow.leveling", to: "/account-leveling" },
        { labelKey: "coachingPage.nav",        to: "/coaching" },
      ],
    },
    {
      titleKey: "footer.colCompany",
      links: [
        { labelKey: "experience.teamTitle", to: "/team" },
        { labelKey: "experience.resultsTitle", to: "/results" },
        { labelKey: "footer.about",           to: "/about" },
        { labelKey: "footer.becomeBooster",   to: "/become-a-booster" },
        { labelKey: "footer.contact",         to: "/contact" },
        { labelKey: "footer.tradeShield",     to: "/protection" },
        { labelKey: "footer.refundPolicy",    to: "/refund-policy" },
        { labelKey: "footer.disclaimer",      to: "/disclaimer" },
        { labelKey: "footer.privacyNotice",   to: "/privacy" },
        { labelKey: "footer.terms",           to: "/terms" },
      ],
    },
  ];

  const socials: { brand: SocialBrand; href?: string; to?: string; labelKey: string }[] = [
    { brand: 'instagram',   to: "/coming-soon/instagram", labelKey: "footer.instagram" },
    { brand: 'tiktok',      to: "/coming-soon/tiktok", labelKey: "footer.tiktok" },
    { brand: 'discord', href: "https://discord.gg/N4J4NG8EW", labelKey: "footer.discord" },
    { brand: 'email',        to: "/contact", labelKey: "footer.contact" },
    { brand: 'x',     to: "/coming-soon/twitter",  labelKey: "footer.twitterSoon" },
    { brand: 'youtube',     to: "/coming-soon/youtube",  labelKey: "footer.youtubeSoon" },
  ];

  return (
  <footer id="footer" className="border-t border-border bg-background">
    <div className="container grid gap-10 py-14 md:grid-cols-4">
      <div>
        <div className="flex items-center gap-2">
          <img src={logo} alt="ClutchVela logo" className="h-10 w-10" width={40} height={40} loading="lazy" />
          <div className="leading-tight">
            <div className="text-base font-extrabold">Clutch<span className="text-accent">Vela</span></div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Boosting</div>
          </div>
        </div>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">
          {t("detail.tagline")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {socials.filter(link=>visible(link.to)).map(({ brand, href, to, labelKey }) => {
            const label = t(labelKey);
            const cls =
              "cv-social-link";
            if (to?.startsWith("/coming-soon/")) return (
              <button key={labelKey} type="button" disabled aria-label={label} title={label} className={cls} data-social={brand}>
                <SocialIcon brand={brand}/>
              </button>
            );
            return to ? (
              <Link key={labelKey} to={to} aria-label={label} className={cls} data-social={brand}>
                <SocialIcon brand={brand}/>
              </Link>
            ) : (
              <a
                key={labelKey}
                href={href}
                target={href!.startsWith("mailto:") ? undefined : "_blank"}
                rel="noreferrer"
                aria-label={label}
                className={cls} data-social={brand}
              >
                <SocialIcon brand={brand}/>
              </a>
            );
          })}
        </div>
      </div>

      {COLUMNS.map((col) => (
        <div key={col.titleKey}>
          <div className="mb-3 text-sm font-bold uppercase tracking-wider text-foreground">{t(col.titleKey)}</div>
          <ul className="lg:space-y-2 text-sm text-muted-foreground">
            {col.links.filter(link=>visible(link.to)).map((l) => (
              <li key={l.labelKey}>
                <Link to={l.to} className="cv-footer-link min-h-11 hover:text-accent focus-visible:text-accent lg:min-h-0">{t(l.labelKey)}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
    <div className="border-t border-border">
      <div className="container flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row">
        <div>© {new Date().getFullYear()} ClutchVela. {t("footer.rights")}</div>
        <div>{t("footer.notAffiliated")}</div>
      </div>
    </div>
  </footer>
  );
};
