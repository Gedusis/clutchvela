import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {MessageCircle,Menu,X,ChevronDown} from "lucide-react";
import {UserCircle2,LayoutDashboard,LogOut,ShieldCheck,Headset,Hand} from "@/components/icons/ClutchIcon";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
const logo = "/clutchvela.svg";
import { useLocale } from "@/i18n/LocaleContext";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { ProductNavigation } from "./ProductNavigation";
import type { GameId } from "@/data/pricing";
import {useScrolledNavigation} from '@/hooks/useScrolledNavigation';

const NAV = [
  { key: "home",       href: "/#home" },
  { key: "pricing",    href: "/configure#calculator" },
  { key: "bundles",    href: "/configure#bundles" },
  { key: "membership", href: "/membership" },
  { key: "howItWorks", href: "/#why" },
  { key: "faq",        href: "/#faq" },
];

export const Header = ({variant,game="valorant"}:{variant?:"product";game?:GameId}={}) => {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  const scrolled=useScrolledNavigation(variant!=='product');
  const { user, isAdmin, isBooster, isSupport, signOut } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [leaving, setLeaving] = useState(false);
  const exit = async () => {
    if (user?.is_anonymous) { setOpen(false); navigate("/account#session"); return; }
    if (leaving) return; setLeaving(true);
    try { await signOut(); } catch { toast({ title: t("accountSettings.exitFailed"), variant: "destructive" }); }
    finally { setLeaving(false); }
  };
  const preview = import.meta.env.MODE === "public-preview";
  const helpButton = !preview && !isAdmin && (
    <button type="button" className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-accent/10 xl:hidden"
      aria-label={t("support.openChatAria")} onClick={()=>window.dispatchEvent(new Event("cv-open-support"))}>
      <MessageCircle size={19}/>
    </button>
  );
  const accountControl = preview ? <span className="text-xs font-bold text-accent">{t("experience.previewTitle")}</span> : (<>{user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-label={user.email ? user.email.split("@")[0]+" · "+t("nav.dashboard") : t("nav.dashboard")} variant="outline" size="sm" className="gap-2 border-accent/40 text-accent hover:bg-accent/10 hover:text-accent">
                  <UserCircle2 className="h-4 w-4" /><span className="max-w-36 truncate">{user.email?.split("@")[0] || t("nav.dashboard")}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem asChild><Link to="/dashboard"><LayoutDashboard className="mr-2 h-4 w-4" /> {t("nav.dashboard")}</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/account"><UserCircle2 className="mr-2 h-4 w-4" /> {t("accountSettings.title")}</Link></DropdownMenuItem>
                {(isBooster || isAdmin) && <DropdownMenuItem asChild><Link to="/boosters"><Hand className="mr-2 h-4 w-4" /> {t("nav.boosterPortal")}</Link></DropdownMenuItem>}
                {isAdmin && <DropdownMenuItem asChild><Link to="/admin"><ShieldCheck className="mr-2 h-4 w-4" /> {t("nav.admin")}</Link></DropdownMenuItem>}
                {(isAdmin || isSupport) && <DropdownMenuItem asChild><Link to="/admin/support"><Headset className="mr-2 h-4 w-4" /> {t("nav.supportInbox")}</Link></DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={leaving} onClick={() => void exit()}><LogOut className="mr-2 h-4 w-4" /> {t("nav.signOut")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant="outline" size="sm" className="gap-2 border-accent/40 text-accent hover:bg-accent/10 hover:text-accent">
              <Link to="/auth" aria-label={t("nav.memberLogin")}><UserCircle2 className="h-4 w-4" /><span>{t("nav.memberLogin")}</span></Link>
            </Button>
          )}</>);
  if(preview || variant==="product")return <ProductNavigation help={helpButton} account={accountControl} game={game}/>;
  return (
    <div className="cv-nav-slot cv-nav-slot--default"><header ref={header} onKeyDown={event => { if (event.key === "Escape" && open) { setOpen(false); menuButton.current?.focus(); } }} className={`siteNav relative z-50 ${scrolled ? "isScrolled" : ""}`}>
      <a className="skip-content" href="#main-content">{t("finish.skipContent")}</a>
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link reloadDocument to="/" className="flex items-center gap-2">
          <img src={logo} alt="ClutchVela logo" className="h-10 w-10" width={40} height={40} />
          <div className="leading-tight">
            <div className="text-base font-extrabold tracking-tight text-foreground">Clutch<span className="text-accent">Vela</span></div>
            <div className="-mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Boosting</div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 xl:flex">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                {t("nav.selectGame")} <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuItem asChild>
                <Link to="/configure?game=valorant&service=rank#calculator">Valorant</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/configure?game=cs2&service=rank#calculator">CS2</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator/>
              <DropdownMenuItem asChild><Link to="/accounts">{t("market.nav")}</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/account-leveling">{t("productFlow.leveling")}</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/coaching">{t("coachingPage.nav")}</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {NAV.map((n) => (
            <Link key={n.href} reloadDocument={n.href.startsWith("/#")} to={n.href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
              {t(`nav.${n.key}`)}
            </Link>
          ))}
          <Link to="/protection" className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent/15">
            <ShieldCheck className="h-4 w-4" /> TradeShield
          </Link>
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <LocaleSwitcher />
          {accountControl}
        </div>

        <div className="flex items-center gap-1 xl:hidden">
          <LocaleSwitcher />
          {helpButton}
          <button ref={menuButton} onClick={() => setOpen(!open)} className="rounded-lg p-3 text-foreground" aria-label={t("nav.menu")} aria-expanded={open} aria-controls="mobile-navigation">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border/40 bg-card xl:hidden">
          <nav id="mobile-navigation" className="mobile-navigation container flex flex-col overflow-auto overscroll-contain py-3">
            <Link to="/accounts" onClick={()=>setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-secondary">{t("market.nav")}</Link>
            <Link to="/account-leveling" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-secondary">{t("productFlow.leveling")}</Link>
            <Link to="/coaching" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-secondary">{t("coachingPage.nav")}</Link>
            {NAV.map((n) => (
              <Link key={n.href} reloadDocument={n.href.startsWith("/#")} to={n.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
                {t(`nav.${n.key}`)}
              </Link>
            ))}
            <Link to="/protection" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-semibold text-accent hover:bg-secondary">
              TradeShield
            </Link>
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-accent hover:bg-secondary">{t("nav.dashboard")}</Link>
                <Link to="/account" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-accent hover:bg-secondary">{t("accountSettings.title")}</Link>
                {(isBooster || isAdmin) && <Link to="/boosters" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-accent hover:bg-secondary">{t("nav.boosterPortal")}</Link>}
                {isAdmin && <Link to="/admin" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-accent hover:bg-secondary">{t("nav.admin")}</Link>}
                {(isAdmin || isSupport) && <Link to="/admin/support" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-accent hover:bg-secondary">{t("nav.supportInbox")}</Link>}
                <button disabled={leaving} onClick={() => { void exit(); setOpen(false); }} className="rounded-lg px-3 py-3 text-left text-sm font-medium text-muted-foreground hover:bg-secondary">{t("nav.signOut")}</button>
              </>
            ) : (
              <Button asChild variant="outline" size="sm" className="mt-2 gap-2 border-accent/40 text-accent">
                <Link to="/auth" onClick={() => setOpen(false)}><UserCircle2 className="h-4 w-4" /> {t("nav.memberLogin")}</Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </header></div>
  );
};
