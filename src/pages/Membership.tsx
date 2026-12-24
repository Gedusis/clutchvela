import { Link, useNavigate } from "react-router-dom";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Crown, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMembership } from "@/hooks/useMembership";
import { useState,useRef } from "react";
import { applyMembershipDiscounts, MEMBERSHIP_TIERS, type MembershipTierConfig } from "@/lib/membership";
import { supabase } from "@/integrations/supabase/client";
import { EkbShop } from "@/components/EkbShop";
import { useLocale } from "@/i18n/LocaleContext";
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';

const Membership = () => {
  const { user } = useAuth();
  const { isMember, membershipTier, renewsAt, refresh, loading,error:membershipError } = useMembership();
  const navigate = useNavigate();
  const { t, formatPrice, language } = useLocale();
  const [busyTier, setBusyTier] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel,setConfirmCancel]=useState(false),[cancelError,setCancelError]=useState(false),[checkoutError,setCheckoutError]=useState(false),[cancelled,setCancelled]=useState(false);
  const paymentLock=useRef(false),cancelLock=useRef(false);
  const cancelButtonRef=useRef<HTMLButtonElement>(null),titleRef=useRef<HTMLHeadingElement>(null);

  const [section,setSection]=useState(location.hash==='#rewards'?'shop':'plans');
  const endDate=t('perks.today',{date:new Intl.DateTimeFormat(language,{dateStyle:'long'}).format(new Date())});
  const tierBenefits = (tier: MembershipTierConfig): string[] => [
    t("membershipPage.benefitDiscount", { percent: tier.discountPercent }),
    t("perks.credit", { percent: tier.cashbackPercent.toFixed(2).replace(/\.00$/, "") }),
    tier.priorityPerMonth > 1
      ? t("membershipPage.benefitPriorityMany", { count: tier.priorityPerMonth })
      : t("membershipPage.benefitPriorityOne", { count: tier.priorityPerMonth }),
    tier.friendCodes > 1
      ? t("membershipPage.benefitFriendCodeMany", { count: tier.friendCodes })
      : t("membershipPage.benefitFriendCodeOne", { count: tier.friendCodes }),
  ];

  const subscribe = async (tier: number) => {
    if (!user||user.is_anonymous) { navigate("/auth",{state:{from:{pathname:'/membership'}}}); return; }
    if(loading||membershipError||busyTier!==null||paymentLock.current||isMember)return;
    paymentLock.current=true;setBusyTier(tier);setCheckoutError(false);
    try{
    const { data, error } = await supabase.functions.invoke("stripe-membership-checkout", {
      body: { tier },
    });
    if (error || !data?.url) {
      throw error||Error('Checkout URL missing');
    }
    window.location.href = data.url as string;
    }catch{paymentLock.current=false;setBusyTier(null);setCheckoutError(true);}
  };

  const cancel = async () => {
    if (!user||cancelLock.current) return;
    cancelLock.current=true;setCancelling(true);setCancelError(false);
    try{
    const { data, error } = await supabase.functions.invoke("stripe-membership-cancel", {
      body: {},
    });
    if (error || (data as { error?: string })?.error) {
      throw error||Error('Cancellation unavailable');
    }
    await refresh();
    setConfirmCancel(false);setCancelled(true);
    }catch{setCancelError(true);}
    finally{cancelLock.current=false;setCancelling(false);}
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container py-12">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
            <Crown className="h-3.5 w-3.5" /> {t("membershipPage.badge")}
          </div>
          <h1 ref={titleRef} tabIndex={-1} className="text-4xl font-extrabold tracking-tight md:text-5xl">
            {t("membershipPage.titleLine1")} <span className="text-accent">{t("membershipPage.titleHighlight")}</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            {t("detail.intro")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{t("perks.end")}</p>
        </section>

        {membershipError&&<div role="alert" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-border bg-card/60 p-5"><p className="text-sm">{t('checkoutContinuity.benefitsUnavailable')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void refresh()}>{t('common.tryAgain')}</Button></div>}
        {checkoutError&&<p role="alert" className="mx-auto mt-6 max-w-3xl rounded-xl border border-destructive/40 bg-card p-4 text-sm">{t('membershipPage.checkoutErrorDesc')}</p>}
        {cancelled&&<p role="status" className="mx-auto mt-6 max-w-3xl rounded-xl border border-success/40 bg-card p-4 text-sm">{t('membershipPage.cancelledDesc')}</p>}
        <div className="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-2">
          {['plans','shop'].map(id=><Button type="button" className="min-h-11" key={id} variant={section===id?'hero':'outline'} aria-pressed={section===id} onClick={()=>{
            setSection(id);history.replaceState(history.state,'',id==='shop'?'#rewards':'#plans');
          }}>{t('perks.'+id)}</Button>)}
        </div>
        <div hidden={section!=='plans'}>
        <section className="mx-auto mt-8 grid max-w-6xl gap-6 lg:grid-cols-3">
          {MEMBERSHIP_TIERS.map((tier) => {
            const isCurrent = isMember && membershipTier === tier.tier;
            const featured = tier.tier === 2;
            return (
              <div
                key={tier.tier}
                className={`relative flex min-w-0 flex-col rounded-2xl border p-6 tabular-nums ${
                  featured
                    ? "border-accent/60 bg-card"
                    : "border-border bg-card/60"
                }`}
              >

                <div className="text-xs font-bold uppercase tracking-wider text-accent flex flex-wrap items-center gap-2 lg:min-h-14">
                  <Crown className="h-4 w-4" /> {t("membershipPage.tierLabel", { tier: tier.tier, name: tier.name })}
                  {tier.badge&&<span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold normal-case tracking-normal text-foreground">{tier.badge}</span>}
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold">{formatPrice(tier.monthlyPrice)}</span>
                  <span className="text-sm text-muted-foreground">{t("membershipPage.perMonth")}</span>
                </div>

                <ul className="mt-6 space-y-2.5 text-sm">
                  {tierBenefits(tier).map((b) => (
                    <li key={b} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span className="text-foreground/90">{b}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-7">
                  {loading ? (
                    <Button variant="hero" className="w-full" disabled><Loader2 className="h-4 w-4 animate-spin" /></Button>
                  ) : isCurrent ? (
                    <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-center text-sm font-bold text-success">
                      {t("membershipPage.activeTier")}
                      {renewsAt && <div className="mt-0.5 text-xs font-normal text-muted-foreground">{t("membershipPage.renews", { date: new Date(renewsAt).toLocaleDateString() })}</div>}
                    </div>
                  ) : isMember ? <Button asChild variant="outline" className="w-full"><a href="#membership-management">{t('checkoutContinuity.managePlan')}</a></Button> : (
                    <Button
                      onClick={() => subscribe(tier.tier)}
                      variant={featured ? "hero" : "outline"}
                      className="w-full gap-2"
                      disabled={busyTier !== null||membershipError}
                    >
                      {busyTier === tier.tier && <Loader2 className="h-4 w-4 animate-spin" />}
                      {isMember ? t("membershipPage.switchTo", { name: tier.name }) : t("membershipPage.chooseTier", { name: tier.name })}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {isMember && (
          <section id="membership-management" className="mx-auto mt-8 max-w-3xl scroll-mt-24 rounded-2xl border border-border bg-card/40 p-5 text-center">
            <p className="text-sm text-muted-foreground">
              {t("perks.end")} {endDate}
            </p>
            <Button ref={cancelButtonRef} onClick={()=>{setCancelError(false);setConfirmCancel(true);}} variant="outline" size="sm" className="mt-3" disabled={cancelling}>
              {cancelling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {t("membershipPage.cancelButton")}
            </Button>
          </section>
        )}
        <AlertDialog open={confirmCancel} onOpenChange={value=>{if(!cancelling)setConfirmCancel(value);}}><AlertDialogContent className="w-[calc(100%_-_2rem)] rounded-2xl border-border bg-card shadow-2xl sm:rounded-2xl" onCloseAutoFocus={event=>{event.preventDefault();(cancelButtonRef.current||titleRef.current)?.focus();}}><AlertDialogHeader><AlertDialogTitle>{t('membershipPage.cancelButton')}</AlertDialogTitle><AlertDialogDescription>{t('perks.end')} {endDate}</AlertDialogDescription></AlertDialogHeader>{cancelError&&<p role="alert" className="text-sm text-destructive">{t('membershipPage.cancelErrorTitle')}</p>}<AlertDialogFooter><AlertDialogCancel className="bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:text-secondary-foreground" disabled={cancelling}>{t('common.back')}</AlertDialogCancel><AlertDialogAction disabled={cancelling} onClick={event=>{event.preventDefault();void cancel();}}>{cancelling&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}{t('membershipPage.cancelButton')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>

        <section className="mx-auto mt-10 max-w-6xl">
          <h2 className="text-2xl font-bold">{t('perks.example')}</h2>
          <p className="my-4 max-w-[68ch] text-base leading-relaxed text-muted-foreground">{t('perks.math')}</p>
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
          {[null,...MEMBERSHIP_TIERS].map(tier=>{
            const {total,memberDiscount}=applyMembershipDiscounts({subtotal:20,isMember:!!tier,membershipTier:tier?.tier});
            const euros=(n:number)=>new Intl.NumberFormat(language,{style:'currency',currency:'EUR'}).format(n);
            return <div key={tier?.name||'base'} className="border-t border-border py-5"><h3 className="font-bold">{tier?.name||t('perks.base')}</h3>
            <dl className="mt-3 space-y-2 text-sm tabular-nums">
              {[[t('perks.fee'),euros(tier?.monthlyPrice||0)],[t('perks.discount'),euros(memberDiscount)],[t('perks.paid'),euros(total)],[t('detail.first'),euros(total+(tier?.monthlyPrice||0))],['Tokens',(total/10).toLocaleString(language)],[t('perks.later'),euros(total*(tier?.cashbackPercent||0)/100)]].map(([label,value])=>
                <div key={label} className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
            </dl></div>
          })}
          </div>
        </section></div>
        {section==='shop'&&<EkbShop />}

        <section className="mx-auto mt-10 max-w-3xl text-center text-xs text-muted-foreground">
          <Link to="/dashboard" className="underline">{t("membershipPage.manageFromDashboard")}</Link>
        </section>
      </main>
    </div>
  );
};

export default Membership;
