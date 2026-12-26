import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {ThemeTone} from '../calculator/ThemeTone';
import {Menu,X} from '@/components/icons/ClutchIcon';
import { ChevronDown, ArrowRight } from '@/components/icons/ClutchIcon';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { useLocale } from "@/i18n/LocaleContext";
import type { GameId } from "@/data/pricing";
import "./product-navigation.css";
import {useScrolledNavigation} from '@/hooks/useScrolledNavigation';

export function ProductNavigation({ account, game, help }: { help?:ReactNode; account: ReactNode; game: GameId }) {
  const {t}=useLocale();
  const {pathname}=useLocation();
  const isService=["/configure","/coaching","/account-leveling","/checkout"].includes(pathname)||pathname.startsWith("/bundles/");
  const active=(href:string)=>href===pathname||(href==="/accounts"&&pathname.startsWith("/accounts/"));
  const [open,setOpen]=useState(false);
  const scrolled=useScrolledNavigation();
  const header=useRef<HTMLElement>(null),toggle=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    // A deep link can mount directly in the compact state. Only animate later scrolls.
    const frame=requestAnimationFrame(()=>header.current?.setAttribute("data-ready",""));
    const dismiss=(event:PointerEvent)=>{if(event.target instanceof Element&&!header.current?.contains(event.target)&&!event.target.closest('[role="menu"]'))setOpen(false)};
    const desktop=matchMedia("(min-width:1200px)");
    const resize=()=>{if(desktop.matches)setOpen(false)};
    document.addEventListener("pointerdown",dismiss);desktop.addEventListener("change",resize);
    return()=>{cancelAnimationFrame(frame);document.removeEventListener("pointerdown",dismiss);desktop.removeEventListener("change",resize)};
  },[]);
  const links=[{href:"/accounts",label:t("nav.accounts")},{href:"/contact",label:t("journey.help")},{href:import.meta.env.MODE === "storefront" ? "/results" : "/#reviews",label:t("productFlow.reviews")},{href:"/#faq",label:t("nav.faq")}].filter(link=>import.meta.env.MODE !== "public-preview" || !["/contact","/#reviews"].includes(link.href));
  const services=()=> <DropdownMenu>
    <DropdownMenuTrigger asChild><button type="button" className={"product-nav-link"+(isService?" is-active":"")}>{t("productFlow.services")}<ChevronDown size={12}/></button></DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="w-72 max-h-[65dvh] overflow-y-auto rounded-xl border-border bg-card p-2">
      <DropdownMenuItem asChild><Link to="/accounts" onClick={()=>setOpen(false)}>{t("market.heading")}</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link reloadDocument to="/#services" onClick={()=>setOpen(false)}>{t("productFlow.services")}<ArrowRight/></Link></DropdownMenuItem>
      {(["valorant","cs2"] as const).map(key=><div key={key}>
        <DropdownMenuSeparator/>
        <div className="flex items-center gap-2 px-2 py-2 text-xs font-bold"><img src={key==="cs2"?"/assets/cs2.webp":"/assets/valorant.webp"} alt="" width={32} height={24} className="h-6 w-8 rounded object-cover"/>{t(`calculator.game.${key}`)}</div>
        <DropdownMenuItem asChild><Link to={`/configure?game=${key}&service=rank#calculator`} onClick={()=>setOpen(false)}>{t(key==="cs2"?"calculator.service.premierBoost":"calculator.service.rankBoost")}</Link></DropdownMenuItem>
        {key==="cs2"&&<DropdownMenuItem asChild><Link to="/configure?game=cs2&service=map#calculator" onClick={()=>setOpen(false)}>{t("calculator.service.mapRank")}</Link></DropdownMenuItem>}
        <DropdownMenuItem asChild><Link to={"/account-leveling?game="+key} onClick={()=>setOpen(false)}>{t("productFlow.leveling")}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link to={"/coaching?game="+key} onClick={()=>setOpen(false)}>{t("coachingPage.nav")}</Link></DropdownMenuItem>
        {key==="cs2"&&<DropdownMenuItem asChild><Link to="/coaching?game=cs2&service=faceit" onClick={()=>setOpen(false)}>{t("productFlow.faceit")}</Link></DropdownMenuItem>}
      </div>)}
      <DropdownMenuSeparator/>
      <DropdownMenuItem asChild><Link to="/configure#calculator" onClick={()=>setOpen(false)}>{t("nav.pricing")}</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link to={"/configure?game="+game+"#bundles"} onClick={()=>setOpen(false)}>{t("nav.bundles")}</Link></DropdownMenuItem>
      {import.meta.env.MODE!=="public-preview"&&<DropdownMenuItem asChild><Link to="/membership" onClick={()=>setOpen(false)}>{t("nav.membership")}</Link></DropdownMenuItem>}
      <DropdownMenuItem asChild><Link reloadDocument to="/#why" onClick={()=>setOpen(false)}>{t("nav.howItWorks")}</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link to="/protection" onClick={()=>setOpen(false)}>TradeShield</Link></DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
  return <div className="cv-nav-slot cv-nav-slot--product"><header ref={header} data-boost-game={game} className={`product-nav ${scrolled?"is-scrolled":""}`} onKeyDown={event=>{if(event.key==="Escape"&&open){setOpen(false);toggle.current?.focus()}}}>
    <a className="skip-content" href="#main-content">{t("finish.skipContent")}</a>
    <div className="product-nav-inner">
      <Link reloadDocument to="/" className="product-brand" aria-label="ClutchVela"><img src="/clutchvela.svg" alt="" width={37} height={30}/><span>Clutch<b><ThemeTone game={game}>Vela</ThemeTone></b></span></Link>
      <nav className="product-nav-desktop" aria-label={t("productFlow.navigation")}>{services()}{links.map(link=><Link reloadDocument={link.href.startsWith("/#")} aria-current={active(link.href)?"page":undefined} className={"product-nav-link"+(active(link.href)?" is-active":"")} key={link.href} to={link.href}>{link.label}</Link>)}</nav>
      <div className="product-nav-tools"><LocaleSwitcher/>{help}<div className="product-account">{account}</div><a className="product-discord" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer">{t("productFlow.joinDiscord")}</a><button type="button" ref={toggle} className="product-nav-toggle" onClick={()=>setOpen(value=>!value)} aria-label={t("nav.menu")} aria-expanded={open} aria-controls="product-navigation-drawer">{open?<X size={20}/>:<Menu size={20}/>}</button></div>
    </div>
    {open&&<nav id="product-navigation-drawer" className="product-nav-drawer" aria-label={t("productFlow.navigation")}>{services()}{links.map(link=><Link key={link.href} reloadDocument={link.href.startsWith("/#")} aria-current={active(link.href)?"page":undefined} className="product-nav-link" to={link.href} onClick={()=>setOpen(false)}>{link.label}</Link>)}<a className="product-nav-link" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener noreferrer" onClick={()=>setOpen(false)}>{t("productFlow.joinDiscord")}<ArrowRight/></a></nav>}
  </header></div>;
}
