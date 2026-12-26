import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {PlanComparison} from "@/components/PlanComparison";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Crown, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMembership } from "@/hooks/useMembership";
import { useEffect,useState,useRef } from "react";
import { MEMBERSHIP_TIERS, type MembershipTierConfig } from "@/lib/membership";
import { supabase } from "@/integrations/supabase/client";
import { useLocale } from "@/i18n/LocaleContext";
import { CheckoutCurrency } from "@/components/CheckoutCurrency";
import { useBilling } from "@/hooks/useBilling";
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';

const Membership = () => {
  const { user } = useAuth();
  const { isMember, membershipTier, renewsAt, refresh, loading,error:membershipError } = useMembership();
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const billing = useBilling();
  const [busyTier, setBusyTier] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel,setConfirmCancel]=useState(false),[cancelError,setCancelError]=useState(false),[cancelled,setCancelled]=useState(false);
  const [checkoutError,setCheckoutError]=useState<number|null>(null);
  const [params]=useSearchParams();
  const orderCents=Number(params.get("order"));
  const fromOrder=Number.isSafeInteger(orderCents)&&orderCents>0&&orderCents<=100000000;
  const orderAmount=fromOrder?orderCents/100:20;
  const feeCents=Number(params.get("fee"));
  const fee=fromOrder&&Number.isSafeInteger(feeCents)&&feeCents>0&&feeCents<=orderCents?feeCents/100:0;
  const discount=Number(params.get("discount"));
  const promo=Number(params.get("promo"));
  const promoPct=fromOrder&&promo>0&&promo<=100?promo:0;
  const friendPct=fromOrder&&!promoPct&&discount>0&&discount<=100?discount:0;
  const restoredTier=MEMBERSHIP_TIERS.find(plan=>String(plan.tier)===params.get("tier"))?.tier;
  const guest=!user||user.is_anonymous;
  const errorRef=useRef<HTMLParagraphElement>(null);
  const restoredButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(checkoutError!==null)errorRef.current?.focus();
    else if(restoredTier&&!loading&&!isMember){
      const button=restoredButton.current;
      button?.focus({preventScroll:true});
      const frame=requestAnimationFrame(()=>button?.scrollIntoView?.({block:"center",behavior:"instant"}));
      return ()=>cancelAnimationFrame(frame);
    }
  },[checkoutError,restoredTier,loading,isMember]);
  const paymentLock=useRef(false),cancelLock=useRef(false);
  const cancelButtonRef=useRef<HTMLButtonElement>(null),titleRef=useRef<HTMLHeadingElement>(null);

  const endDate=t('perks.today',{date:new Intl.DateTimeFormat(language,{dateStyle:'long'}).format(new Date())});
  const tierBenefits = (tier: MembershipTierConfig): string[] => [
    t("membershipPage.benefitDiscount", { percent: tier.discountPercent }),
    t("perks.credit", { percent: tier.cashbackPercent.toLocaleString(language,{minimumFractionDigits:Number.isInteger(tier.cashbackPercent)?0:2}) }),
    tier.priorityPerMonth > 1
      ? t("membershipPage.benefitPriorityMany", { count: tier.priorityPerMonth })
      : t("membershipPage.benefitPriorityOne", { count: tier.priorityPerMonth }),
    tier.friendCodes > 1
      ? t("membershipPage.benefitFriendCodeMany", { count: tier.friendCodes })
      : t("membershipPage.benefitFriendCodeOne", { count: tier.friendCodes }),
  ];

  const subscribe = async (tier: MembershipTierConfig) => {
    if (guest) {
      const selected=new URLSearchParams({tier:String(tier.tier)});
      if(fromOrder)selected.set("order",String(orderCents));
      if(fee)selected.set("fee",String(feeCents));
      if(friendPct)selected.set("discount",String(friendPct));
      if(promoPct)selected.set("promo",String(promoPct));
      const search="?"+selected;
      // Preserve the choice on both browser Back and the sign-in return path.
      if(window.location.pathname==="/membership"){
        window.history.replaceState(window.history.state,"","/membership"+search);
      }
      navigate("/auth",{state:{from:{pathname:"/membership",search}}});
      return;
    }
    if(loading||membershipError||busyTier!==null||paymentLock.current||isMember)return;
    paymentLock.current=true;setBusyTier(tier.tier);setCheckoutError(null);
    try{
    const payment = billing.quote(tier.monthlyPrice);
    const { data, error } = await supabase.functions.invoke("stripe-membership-checkout", {
      body: { tier:tier.tier, currency:billing.code, expectedCents:payment.cents },
    });
    if (error || !data?.url || data.currency !== payment.currency || data.cents !== payment.cents) {
      throw error||Error('Checkout URL missing');
    }
    window.location.href = data.url as string;
    }catch{paymentLock.current=false;setBusyTier(null);setCheckoutError(tier.tier);}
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
      <Header variant="product" />
      <main id="main-content" className="container py-6 sm:py-9">
        <section className="mx-auto max-w-3xl text-center">
          <h1 ref={titleRef} tabIndex={-1} className="text-balance text-4xl font-extrabold tracking-tight md:text-5xl">
            {t("membershipPage.titleLine1")} <span className="text-accent">{t("membershipPage.titleHighlight")}</span>
          </h1>
          <p className="mt-4 text-pretty text-lg text-muted-foreground">
            {t("detail.intro")}
          </p>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">{t("perks.end")}</p>
          {!isMember && <div className="mx-auto mt-5 max-w-xs"><CheckoutCurrency disabled={busyTier!==null}/></div>}
        </section>

        {membershipError&&<div role="alert" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-border bg-card/60 p-5"><p className="text-sm">{t('checkoutContinuity.benefitsUnavailable')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void refresh()}>{t('common.tryAgain')}</Button></div>}
        {guest&&<p className="mt-4 text-center text-sm text-muted-foreground">{t("purchase.signInHint")}</p>}
        {cancelled&&<p role="status" className="mx-auto mt-6 max-w-3xl rounded-xl border border-success/40 bg-card p-4 text-sm">{t('membershipPage.cancelledDesc')}</p>}
        <section className="mx-auto mt-6 max-w-3xl">
          <h2 className="mb-3 text-2xl font-bold">{fromOrder?t("purchase.quoteBasis"):t("perks.example",{amount:billing.format(20).replace(/([.,])00(?=\s|$)/,"")})}</h2>
          <PlanComparison subtotal={orderAmount} flatFee={fee} friendCodeDiscountPct={friendPct} promoCodeDiscountPct={promoPct}/>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 lg:grid-cols-3">
          {MEMBERSHIP_TIERS.map((tier) => {
            const isCurrent = isMember && membershipTier === tier.tier;
            const selected = tier.tier === restoredTier && !isMember;
            return (
              <div
                key={tier.tier}
                className={`relative flex min-w-0 flex-col rounded-2xl border p-6 tabular-nums ${
                  selected||isCurrent
                    ? "border-accent/60 bg-card"
                    : "border-border bg-card/60"
                }`}
              >

                <div className="text-xs font-bold uppercase tracking-wider text-accent flex flex-wrap items-center gap-2 lg:min-h-6">
                  <Crown className="h-4 w-4" /> {t("membershipPage.tierLabel", { tier: tier.tier, name: tier.name })}
                  {selected&&<span className="text-xs font-medium normal-case tracking-normal">{t("purchase.chosen")}</span>}
                </div>
                <div className="mt-3 flex flex-wrap items-baseline gap-2">
                  <span className="text-4xl font-extrabold">{billing.format(tier.monthlyPrice)}</span>
                  <span className="text-sm text-muted-foreground">{t("membershipPage.perMonth")}</span>
                </div>

                <p className="mt-2 text-pretty text-sm text-muted-foreground">{t("purchase.tier"+tier.tier)}</p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  {tierBenefits(tier).map((b) => (
                    <li key={b} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span className="text-pretty text-foreground/90">{b}</span>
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
                  ) : isMember ? <Button asChild variant="outline" className="min-h-11 w-full"><a href="#membership-management">{t('checkoutContinuity.managePlan')}</a></Button> : (
                    <Button
                      ref={selected?restoredButton:undefined}
                      onClick={() => subscribe(tier)}
                      variant={selected ? "hero" : "outline"}
                      aria-describedby={checkoutError===tier.tier?"plan-payment-error":undefined}
                      className="h-auto min-h-11 w-full scroll-mt-24 whitespace-normal py-3"
                      disabled={busyTier !== null||membershipError}
                    >
                      {busyTier === tier.tier && <Loader2 className="h-4 w-4 animate-spin" />}
                      {t("membershipPage.chooseTier", { name: tier.name })}
                    </Button>
                  )}
                  {checkoutError===tier.tier&&<p id="plan-payment-error" ref={errorRef} tabIndex={-1} role="alert" className="mt-3 scroll-mt-24 text-sm text-destructive">{t('membershipPage.checkoutErrorDesc')}</p>}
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

        {!guest&&<section className="mx-auto mt-10 max-w-3xl text-center text-sm text-muted-foreground">
          <Link to="/dashboard" className="inline-flex min-h-11 items-center underline hover:text-accent focus-visible:text-accent">{t("membershipPage.manageFromDashboard")}</Link>
        </section>}
      </main>
    </div>
  );
};

export default Membership;
