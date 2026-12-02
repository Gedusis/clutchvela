import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useLocale } from "@/i18n/LocaleContext";

const faqKeys = [
  { qKey: "faq.q1", aKey: "faq.a1" },
  { qKey: "faq.q2", aKey: "faq.a2" },
  { qKey: "faq.q3", aKey: "faq.a3" },
  { qKey: "faq.q4", aKey: "faq.a4" },
  { qKey: "faq.q5", aKey: "faq.a5" },
  { qKey: "faq.q6", aKey: "faq.a6" },
  { qKey: "faq.q7", aKey: "faq.a7" },
];

export const FAQ = () => {
  const { t } = useLocale();
  return (
  <section id="faq" className="border-y border-border/50 bg-card/30">
    <div className="container py-20">
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t("faq.heading")} <span className="text-accent">{t("faq.headingAccent")}</span>
        </h2>
      </div>
      <Accordion type="single" collapsible className="mx-auto max-w-3xl space-y-3">
        {faqKeys.map((f, i) => (
          <AccordionItem key={i} value={`item-${i}`} className="overflow-hidden rounded-xl border border-border bg-card px-5">
            <AccordionTrigger className="text-left text-base font-semibold hover:no-underline">{t(f.qKey)}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{t(f.aKey)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  </section>
  );
};
