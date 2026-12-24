import { ReactNode, useEffect } from "react";
import { TopBar } from "@/components/sections/TopBar";
import { Header } from "@/components/sections/Header";
import { Footer } from "@/components/sections/Footer";

interface PageShellProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children: ReactNode;
  game?: "cs2"|"valorant";
  reading?: boolean;
  heroAside?: ReactNode;
  heroActions?: ReactNode;
  className?: string;
}

export const PageShell = ({ title, subtitle, eyebrow, children, heroAside, heroActions, game, reading, className="" }: PageShellProps) => {
  useEffect(() => {
    const target=document.getElementById(location.hash.slice(1));
    if(target) target.scrollIntoView(); else window.scrollTo({top:0,behavior:"auto"});
  }, []);
  const hero=<>
      {eyebrow&&<div className="page-eyebrow mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-glow">{eyebrow}</div>}
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      {subtitle&&<p className="mt-3 max-w-2xl text-muted-foreground">{subtitle}</p>}
      {heroActions}
    </>;
  return (
  <div className={"min-h-screen bg-background text-foreground "+className}>
    {game ? <Header game={game} variant="product"/> : <><TopBar/><Header/></>}
    <main id="main-content">
      <section className="border-b border-border/40 bg-gradient-to-b from-card/40 to-background">
        <div className={"container py-8 sm:py-12 "+(reading?"reading-width":"")}>
          {heroAside?<div className="grid items-stretch gap-8 lg:grid-cols-[1.4fr_1fr]"><div className="flex min-w-0 flex-col justify-center">{hero}</div>{heroAside}</div>:hero}
        </div>
      </section>
      <section className={"container py-7 sm:py-10 "+(reading?"reading-width reading-copy":"")}>{children}</section>
    </main>
    <Footer />
  </div>
  );
};