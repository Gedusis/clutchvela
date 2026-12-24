import { Globe, Check } from "@/components/icons/ClutchIcon";
import { useLocale } from "@/i18n/LocaleContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Compact globe trigger that opens a language + currency picker. */
export const LocaleSwitcher = ({ className = "" }: { className?: string }) => {
  const { language, currency, setLanguage, setCurrency, languages, currencies, t } = useLocale();
  const activeLang = languages.find((l) => l.code === language);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={`flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground ${className}`}
          aria-label={`${activeLang?.flag || ""} ${currency} · ${t("nav.language")} / ${t("nav.currency")}`}
        >
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{activeLang?.flag}</span>
          <span className="hidden sm:inline text-xs font-bold uppercase">{currency}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {t("nav.language")}
        </DropdownMenuLabel>
        {languages.map((l) => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => setLanguage(l.code)}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2"><span>{l.flag}</span> {l.label}</span>
            {language === l.code && <Check className="h-3.5 w-3.5 text-accent" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {t("nav.currency")}
        </DropdownMenuLabel>
        {currencies.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onClick={() => setCurrency(c.code)}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2 font-mono"><span className="w-5 text-center">{c.symbol}</span> {c.code}</span>
            {currency === c.code && <Check className="h-3.5 w-3.5 text-accent" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
