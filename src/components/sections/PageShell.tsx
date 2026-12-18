import { ReactNode, useEffect } from "react";
import { TopBar } from "@/components/sections/TopBar";
import { Header } from "@/components/sections/Header";
import { Footer } from "@/components/sections/Footer";

interface PageShellProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children: ReactNode;
  heroAside?: ReactNode;
  heroActions?: ReactNode;
  className?: string;
}

export const PageShell = ({ title, subtitle, eyebrow, children, heroAside, heroActions, className="" }: PageShellProps) => {
  useEffect(() => {
    // Always start sub-pages at the top so anchor links from the homepage
    // land on the page hero rather than mid-content.
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);
  const hero=<>
      {eyebrow&&<div className="page-eyebrow mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-glow">{eyebrow}</div>}
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      {subtitle&&<p className="mt-3 max-w-2xl text-muted-foreground">{subtitle}</p>}
      {heroActions}
    </>;
  return (
  <div className={"min-h-screen bg-background text-foreground "+className}>
    <TopBar />
    <Header />
    <main id="main-content">
      <section className="border-b border-border/40 bg-gradient-to-b from-card/40 to-background">
        <div className="container py-16 sm:py-20">
          {heroAside?<div className="grid items-stretch gap-8 lg:grid-cols-[1.4fr_1fr]"><div className="flex min-w-0 flex-col justify-center">{hero}</div>{heroAside}</div>:hero}
        </div>
      </section>
      <section className="container py-12 sm:py-16">{children}</section>
    </main>
    <Footer />
  </div>
  );
};