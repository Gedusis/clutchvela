import { Button } from "@/components/ui/button";
import { Play, ArrowRight } from "lucide-react";
import heroChars from "@/assets/hero-characters.png";
import { useBoostersOnline } from "@/components/BoostersOnline";
import { useLocale } from "@/i18n/LocaleContext";
import gamer1 from "@/assets/avatars/gamer-1.jpg";
import gamer2 from "@/assets/avatars/gamer-2.jpg";
import gamer3 from "@/assets/avatars/gamer-3.jpg";
import gamer4 from "@/assets/avatars/gamer-4.jpg";

const TRUST_AVATARS = [gamer1, gamer2, gamer3, gamer4];

export const Hero = () => {
  const online = useBoostersOnline();
  const { t } = useLocale();
  return (
  <section id="top" className="relative overflow-hidden">
    <div
      className="absolute inset-0 -z-10"
      style={{ background: "var(--gradient-hero)" }}
      aria-hidden
    />
    {/* grid overlay */}
    <div
      className="absolute inset-0 -z-10 opacity-[0.07]"
      style={{
        backgroundImage:
          "linear-gradient(hsl(var(--accent)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--accent)) 1px, transparent 1px)",
        backgroundSize: "60px 60px",
        maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
      }}
      aria-hidden
    />

    <div className="container grid items-center gap-10 py-16 md:py-24 lg:grid-cols-2 lg:gap-6 lg:py-32">
      <div className="animate-fade-up">
        {online!==null&&online>0?<div className="mb-5 inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-success">
          <span className="relative inline-flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          {online ?? "—"} {t("hero.online")}
        </div>:<span className="booster-idle mb-5"><span aria-hidden="true"/>{t('boostersOnline.ordersOpen')}</span>}
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          {t("hero.titleLead")} <span className="bg-gradient-to-r from-accent to-primary-glow bg-clip-text text-transparent">{t("hero.titleHighlight")}</span><br />
          {t("hero.titlePlatform")} <span className="text-coral">Valorant</span> & <span className="text-coral">CS2</span>
        </h1>
        <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
          {t("hero.subtitle")}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button asChild size="lg" variant="hero" className="gap-2">
            <a href="#calculator">{t("hero.ctaPrimary")} <ArrowRight className="h-4 w-4" /></a>
          </Button>
          <Button asChild size="lg" variant="ghostGlow" className="gap-2">
            <a href="#how"><Play className="h-4 w-4" /> {t("hero.ctaSecondary")}</a>
          </Button>
        </div>
        <div className="mt-8 flex items-center gap-4">
          <div className="flex -space-x-3">
            {TRUST_AVATARS.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`ClutchVela customer ${i + 1}`}
                width={36}
                height={36}
                loading="lazy"
                className="h-9 w-9 rounded-full border-2 border-background object-cover shadow-[0_2px_8px_hsl(245_80%_10%/0.6)]"
              />
            ))}
          </div>
          <div className="text-sm">
            <div className="flex items-center gap-1 text-success">
              {"★★★★★".split("").map((s, i) => <span key={i}>{s}</span>)}
              <span className="ml-1 font-semibold text-foreground">4.8/5</span>
            </div>
            <div className="text-xs text-muted-foreground">{t("hero.rating")}</div>
          </div>
        </div>
      </div>

      <div className="relative animate-fade-up [animation-delay:120ms]">
        <div className="absolute inset-0 -z-10 rounded-full bg-accent/20 blur-3xl" aria-hidden />
        <img
          src={heroChars}
          alt="Jett (Valorant) and CS2 Elite Crew operator — ClutchVela boosters"
          className="relative mx-auto w-full max-w-xl animate-float drop-shadow-[0_25px_50px_hsl(245_80%_30%/0.5)]"
          width={1280}
          height={1280}
        />
      </div>
    </div>
  </section>
  );
};
