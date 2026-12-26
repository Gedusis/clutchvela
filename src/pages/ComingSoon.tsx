import { useLocation, Link, Navigate } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Hourglass, MessageCircle } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

const TITLES: Record<string,string> = {instagram:"Instagram",tiktok:"TikTok",twitter:"X (Twitter)",facebook:"Facebook",youtube:"YouTube",faceit:"FACEIT"};

const ComingSoon = () => {
  const { pathname } = useLocation();
  const slug = pathname.split("/").pop() || "";
  const { t } = useLocale();
  if(slug==="faceit")return <Navigate to="/coaching?game=cs2&service=faceit" replace/>;
  const title=TITLES[slug]||t("comingSoon.defaultTitle");

  return (
    <PageShell eyebrow={t("comingSoon.eyebrow")} title={title} subtitle={t("fileFlow.socialPending")}>
      <div className="mx-auto max-w-xl">
        <div className="rounded-3xl border border-accent/30 bg-gradient-to-br from-card to-background p-8 text-center sm:p-12">
          <div className="mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Hourglass className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-extrabold">{t("fileFlow.stayConnected")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("fileFlow.socialHelp")}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild variant="hero"><a href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />{t("footer.discord")}</a></Button>
            <Button asChild variant="outline"><Link to="/contact">{t("footer.contact")}</Link></Button>
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <Button asChild variant="ghost" size="sm" className="gap-2 text-muted-foreground">
              <Link reloadDocument to="/">{t("comingSoon.backHome")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  );
};

export default ComingSoon;
