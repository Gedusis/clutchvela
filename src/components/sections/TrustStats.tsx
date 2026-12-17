import { useEffect, useRef, useState } from "react";
import { Trophy, Users, Star, Timer } from "lucide-react";
import { useBoostersOnline } from "@/components/BoostersOnline";
import { useLocale } from "@/i18n/LocaleContext";

/** Single stable, consistent number used wherever we show "orders completed" or
 * "satisfied customers". Edit here to keep the site coherent. */
export const STABLE_ORDERS_COMPLETED = 1840;

/** Animated count-up number that runs once when first scrolled into view. */
const Counter = ({ value, suffix = "" }: { value: number; suffix?: string }) => {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  const lastValue = useRef(value);
  useEffect(() => {
    if (!ref.current) return;
    // If we've already animated once and the value updates (e.g. stats refresh),
    // animate from the previous displayed value to the new value smoothly.
    if (started.current && value !== lastValue.current) {
      const fromVal = lastValue.current;
      lastValue.current = value;
      const start = performance.now();
      const dur = 800;
      const step = (t: number) => {
        const p = Math.min(1, (t - start) / dur);
        setN(fromVal + (value - fromVal) * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      return;
    }
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        lastValue.current = value;
        const start = performance.now();
        const dur = 1200;
        const step = (t: number) => {
          const p = Math.min(1, (t - start) / dur);
          setN(value * (1 - Math.pow(1 - p, 3))); // easeOutCubic
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }, { threshold: 0.3 });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [value]);
  const display = value < 10 ? n.toFixed(1) : Math.round(n).toLocaleString();
  return <span ref={ref}>{display}{suffix}</span>;
};

export const TrustStats = () => {
  const activeBoosters = useBoostersOnline();
  const { t } = useLocale();
  const items = [
    { icon: Trophy, label: t("trustStats.ordersCompleted"), value: STABLE_ORDERS_COMPLETED, suffix: "+" },
    { icon: Users, label: t("trustStats.activeBoosters"), value: activeBoosters, suffix: "" },
    { icon: Star, label: t("trustStats.avgRating"), value: 4.8, suffix: "/5" },
    { icon: Timer, label: t("trustStats.avgStartTime"), value: 12, suffix: " min" },
  ];

  return (
    <section className="container py-12">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card p-5 text-center">
            <s.icon className="mx-auto mb-2 h-6 w-6 text-accent" />
            <div className="text-3xl font-extrabold tracking-tight text-foreground">
              {s.icon === Users ? (s.value!==null&&s.value>0?s.value:<span className="booster-idle"><span aria-hidden="true"/>{t('boostersOnline.ordersOpen')}</span>) : <Counter value={s.value!} suffix={s.suffix} />}
            </div>
            {(s.icon!==Users||(s.value!==null&&s.value>0))&&<div className="mt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{s.label}</div>}
          </div>
        ))}
      </div>
    </section>
  );
};
