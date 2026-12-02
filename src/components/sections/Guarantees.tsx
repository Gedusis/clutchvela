import { ShieldCheck, Clock, EyeOff, FileLock2, Globe, Wallet } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

const items = [
  { icon: Wallet, titleKey: "guarantees.g1Title", bodyKey: "guarantees.g1Body" },
  { icon: ShieldCheck, titleKey: "guarantees.g2Title", bodyKey: "guarantees.g2Body" },
  { icon: EyeOff, titleKey: "guarantees.g3Title", bodyKey: "guarantees.g3Body" },
  { icon: FileLock2, titleKey: "guarantees.g4Title", bodyKey: "guarantees.g4Body" },
  { icon: Clock, titleKey: "guarantees.g5Title", bodyKey: "guarantees.g5Body" },
  { icon: Globe, titleKey: "guarantees.g6Title", bodyKey: "guarantees.g6Body" },
];

export const Guarantees = () => {
  const { t } = useLocale();
  return (
  <section id="guarantees" className="container py-20">
    <div className="mb-10 text-center">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success">
        <ShieldCheck className="h-3 w-3" /> {t("guarantees.badge")}
      </div>
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {t("guarantees.heading")} <span className="text-accent">{t("guarantees.headingAccent")}</span>
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-muted-foreground">{t("guarantees.subtitle")}</p>
    </div>
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => (
        <div key={it.titleKey} className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-accent/40">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent">
            <it.icon className="h-5 w-5" />
          </div>
          <h3 className="font-bold">{t(it.titleKey)}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t(it.bodyKey)}</p>
        </div>
      ))}
    </div>
  </section>
  );
};
