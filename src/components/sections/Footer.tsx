import type {ComponentType} from 'react';
import {Mail,ArrowRight} from '@/components/icons/ClutchIcon';
const logo = "/clutchvela.svg";
import { Instagram, Music2, Twitter, Youtube } from "lucide-react";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

const DiscordIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M20.317 4.369A19.79 19.79 0 0 0 15.885 3a13.9 13.9 0 0 0-.63 1.29 18.27 18.27 0 0 0-5.51 0A13.6 13.6 0 0 0 9.11 3a19.74 19.74 0 0 0-4.435 1.372C1.86 8.578 1.096 12.68 1.478 16.723a19.9 19.9 0 0 0 6.01 3.043 14.6 14.6 0 0 0 1.288-2.086 12.9 12.9 0 0 1-2.028-.973c.17-.124.336-.253.496-.386a14.2 14.2 0 0 0 12.056 0c.162.135.328.264.496.386-.647.38-1.328.706-2.032.975a14.4 14.4 0 0 0 1.288 2.084 19.85 19.85 0 0 0 6.014-3.043c.448-4.687-.766-8.752-3.209-12.354ZM8.68 14.27c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.156 2.42 0 1.334-.955 2.42-2.156 2.42Zm6.64 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.156 2.42 0 1.334-.946 2.42-2.156 2.42Z" />
  </svg>
);

type FooterLink = { labelKey: string; to: string };

export const Footer = () => {
  const { t } = useLocale();

  const COLUMNS: { titleKey: string; links: FooterLink[] }[] = [
    {
      titleKey: "footer.colGames",
      links: [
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
        { labelKey: "footer.faceit",          to: "/request?game=Counter-Strike+2&topic=FACEIT+coaching" },
        { labelKey: "footer.coaching",        to: "/request?game=Valorant&topic=Online+coaching" },
      ],
    },
    {
      titleKey: "footer.colCompany",
      links: [
        { labelKey: "experience.teamTitle", to: "/team" },
        { labelKey: "experience.resultsTitle", to: "/results" },
        { labelKey: "training.studio", to: "/coaching-studio" },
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

  const socials: { Icon: ComponentType<{className?:string}>; href?: string; to?: string; labelKey: string }[] = [
    { Icon: Instagram,   to: "/coming-soon/instagram", labelKey: "footer.instagram" },
    { Icon: Music2,      to: "/coming-soon/tiktok", labelKey: "footer.tiktok" },
    { Icon: DiscordIcon, href: "https://discord.gg/N4J4NG8EW", labelKey: "footer.discord" },
    { Icon: Mail,        to: "/contact", labelKey: "footer.contact" },
    { Icon: Twitter,     to: "/coming-soon/twitter",  labelKey: "footer.twitterSoon" },
    { Icon: Youtube,     to: "/coming-soon/youtube",  labelKey: "footer.youtubeSoon" },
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
          {t("footer.tagline")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {socials.map(({ Icon, href, to, labelKey }) => {
            const label = t(labelKey);
            const cls =
              "flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-accent hover:text-accent";
            return to ? (
              <Link key={labelKey} to={to} aria-label={label} className={cls}>
                <Icon className="h-4 w-4" />
              </Link>
            ) : (
              <a
                key={labelKey}
                href={href}
                target={href!.startsWith("mailto:") ? undefined : "_blank"}
                rel="noreferrer"
                aria-label={label}
                className={cls}
              >
                <Icon className="h-4 w-4" />
              </a>
            );
          })}
        </div>
      </div>

      {COLUMNS.map((col) => (
        <div key={col.titleKey}>
          <div className="mb-3 text-sm font-bold uppercase tracking-wider text-foreground">{t(col.titleKey)}</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {col.links.map((l) => (
              <li key={l.labelKey}>
                <Link to={l.to} className="cv-footer-link hover:text-accent">{t(l.labelKey)}<ArrowRight size={16}/></Link>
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
