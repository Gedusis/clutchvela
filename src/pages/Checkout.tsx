import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { readCheckoutDetails } from "@/lib/checkoutDetails";
import {coachingQuote} from "@/data/coachingPackages";
import {CheckoutCurrency} from "@/components/CheckoutCurrency";
import {useBilling} from "@/hooks/useBilling";
import './commerce-typography.css';
import {PriceInformation,SummaryPrice} from '@/components/calculator/BoostSummaryDetails';
import {Popover,PopoverTrigger,PopoverContent,PopoverClose} from '@/components/ui/popover';
import {Info,X,ChevronDown,CaretDown} from '@/components/icons/ClutchIcon';
import { translate, useLocale } from "@/i18n/LocaleContext";
import { StatePanel } from '@/components/StatePanel';
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { readSelection, selectionPrice } from "../../supabase/functions/_shared/selection";
import { rememberCheckoutSelection,calculatorReturnPath,lastQuote,rememberQuote } from "@/lib/checkoutReturn";
import { readSessionValue, writeSessionValue } from "@/lib/supportState";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMembership } from "@/hooks/useMembership";
import {useCheckoutFriendCode} from '@/hooks/useCheckoutFriendCode';
import {forgetCheckoutDetails,restoreCheckoutDetails,saveCheckoutDetails,rememberCheckoutDetailsAttempt,remembersCheckoutDetails,setCheckoutDetailsPreference} from '@/lib/checkoutDetails';
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogClose} from "@/components/ui/dialog";
import {PlanComparison} from "@/components/PlanComparison";
import {compareRoute} from "@/lib/bundleSelection";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Crown, Gift, Loader2, Lock, ShieldCheck, Zap, Coins, CreditCard } from "lucide-react";
import { applyMembershipDiscounts, MEMBERSHIP } from "@/lib/membership";
import {
  ADDONS,
  CS2_MAPS,
  getRanks,
  calcBoostPrice,
  priorityAmount,
  MIN_BOOST_PRICE,
  winsWithBonus,
  freeWins,
  PLACEMENT_FLAT_PRICE,
  type GameId,
  type Region,
  type ServiceType,
} from "@/data/pricing";

const schema = z.object({
  contact_email: z.string().trim().email("Invalid email").max(255),
  discord_handle: z.string().trim().max(50).optional(),
  account_username: z.string().trim().max(100).optional(),
  account_password: z.string().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
  country: z.string().trim().min(2).max(64),
});
const fieldIds={contact_email:'email',discord_handle:'discord',account_username:'accUser',account_password:'accPass',notes:'notes',country:'country'} as const;
type DetailField=keyof typeof fieldIds;
function FieldError({field,error}:{field:DetailField;error?:string}){return error?<p id={'checkout-error-'+field} className="mt-2 text-sm text-destructive">{translate(error)}</p>:null;}

function CheckoutHelp({label,children}:{label:string;children:React.ReactNode}){
 const {t}=useLocale();
 return <Popover><PopoverTrigger asChild><button type="button" className="price-info-trigger" aria-label={t('boostControls.about',{name:label})}><Info size={16} aria-hidden="true"/></button></PopoverTrigger><PopoverContent className="commerce-type price-info-popover" aria-label={label}><p>{children}</p><PopoverClose className="price-info-close" aria-label={t('boostControls.close')}><X size={16} aria-hidden="true"/></PopoverClose></PopoverContent></Popover>;
}

const Checkout = ({owner}:{owner:string}) => {
  const billing = useBilling();
  const formatEUR = billing.format;
  const [params,setParams] = useSearchParams();
  const {language}=useLocale();
  const countryOptions=useMemo(()=>localizedCountries(language),[language]);
  const attempt = useRef({ hash: "", id: "" });
  const selection = useMemo(() => { try { return readSelection(params.toString()); } catch { return null; } }, [params]);
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { isMember, membershipTier, creditBalance, priorityRemaining, loading:benefitsLoading,error:benefitsError,refresh: refreshMembership } = useMembership();

  // ---- Order params from URL ----
  const game = (params.get("game") as GameId) || "valorant";
  const service = (params.get("service") as ServiceType) || "rank";
  const ranks = getRanks(game, service);
  const fromIndex = Math.max(0, parseInt(params.get("from") || "0", 10));
  const toIndex = Math.max(fromIndex + 1, parseInt(params.get("to") || "1", 10));
  const region = (params.get("region") as Region) || "EU";
  const mode = selection?.input.mode ?? "solo";
  const coaching = selection?.input.coaching;
  const course = coaching && coachingQuote(coaching.plan);
  const coachingLabel = translate(service==="faceit"?"productFlow.faceit":"coachingPage.nav");
  const focusLabel = coaching && translate("coachingPage."+(game==="cs2"&&coaching.focus==="sense"?"utility":coaching.focus));
  const planLabel = coaching && course && translate("coachingPage."+coaching.plan)+" · "+course.sessions+" × "+course.minutes+" min";
  const addOns = (params.get("addons") || "").split(",").filter(Boolean);
  const priorityFromUrl = params.get("priority") === "1";
  const wins = Math.max(0, parseInt(params.get("wins") || "0", 10));
  const winRank   = Math.max(0, parseInt(params.get("winRank")   || "0",    10));
  const winRR     = Math.max(0, parseInt(params.get("winRR")     || "0",    10));
  const winRating = Math.max(0, parseInt(params.get("winRating") || "0",    10));
  const mapId = params.get("map") || CS2_MAPS[0].id;
  const mapName = CS2_MAPS.find((m) => m.id === mapId)?.name ?? "";
  const placementId = params.get("placement") || undefined;

  // ---- Membership-aware checkout state ----
  const [usePriorityCredit, setUsePriorityCredit] = useState(false);
  const {code,setCode,status:checkedCode,checking:checkingCode,error:codeError,apply:verifyCode}=useCheckoutFriendCode(user?.id);
  const [creditsToSpend, setCreditsToSpend] = useState(0);

  const priority = priorityFromUrl; // user requested priority on calculator
  const priorityIsCharged = priority && !(isMember && usePriorityCredit && priorityRemaining > 0);

  // Recalculate base price honouring waived priority fee
  const priorityFee=selection?priorityAmount(selection.input):0;
  const modeLabel=coaching?translate("coachingPage.oneOnOne"):service==="leveling"?translate(mode==="duo"?"leveling.self":"calculator.solo"):translate(mode==="duo"?"calculator.duo":"calculator.solo");
  const result = selection ? selectionPrice(selection, priorityIsCharged) : {base:0,total:0,breakdown:[]};

  const orderAdjustments = {
    isMember,
    membershipTier,
    friendCodeDiscountPct: checkedCode?.kind==="friend" ? checkedCode.pct : 0,
    promoCodeDiscountPct: checkedCode?.kind==="promo" ? checkedCode.pct : 0,
    creditsRequested: creditsToSpend,
    creditBalance,
    usePriorityCredit: priority && isMember && usePriorityCredit && priorityRemaining > 0,
    prioritySurcharge: 0, // already excluded from result above
    flatFee: priorityIsCharged ? priorityFee : 0,
  };
  const breakdown = applyMembershipDiscounts({...orderAdjustments,subtotal:result.total});
  const coveredByMembership = checkedCode?.kind==="promo" && !breakdown.promoDiscount;
  const appliedCode = coveredByMembership ? null : checkedCode;

  const payment = billing.quote(breakdown.total);
  const formattedTotal = billing.fallback ? billing.format(breakdown.total) : undefined;
  // Convert cumulative subtotals to prevent a cent of drift per line.
  let running = 0;
  const lineAmounts = result.breakdown.map((line, index) => {
    const before = billing.quote(running).cents;
    running = index === result.breakdown.length - 1 ? result.total : running + line.amount;
    return billing.formatCents(billing.quote(running).cents - before);
  });
  function discountLine(discount: number) {
    const before = billing.quote(running).cents;
    running -= discount;
    return billing.formatCents(before - billing.quote(running).cents);
  }
  const memberAmount = discountLine(breakdown.memberDiscount);
  const codeAmount = discountLine(breakdown.friendDiscount + breakdown.promoDiscount);
  const creditAmount = discountLine(breakdown.creditsApplied);

  // ---- Form fields ----
  const location=useLocation();
  const [initialDetails]=useState(()=>restoreCheckoutDetails(owner,location.state?.restoreGuestCheckout===true));
  const [rememberDetails,setRememberDetails]=useState(()=>remembersCheckoutDetails(owner));
  const [contactEmail, setContactEmail] = useState(initialDetails?.email??user?.email??'');
  const [discord, setDiscord] = useState(initialDetails?.discord??'');
  const [accountUsername, setAccountUsername] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const loginIncluded=Boolean(accountUsername||accountPassword);
  const loginPanel=useRef<HTMLDetailsElement>(null);
  const [editWarning,setEditWarning]=useState(false);
  const editTrigger=useRef<HTMLAnchorElement>(null);
  const [notes, setNotes] = useState("");
  const [country, setCountry] = useState(() => initialDetails && COUNTRIES.includes(initialDetails.country) ? initialDetails.country : "");
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldErrors,setFieldErrors]=useState<Partial<Record<DetailField,string>>>({});
  const [paymentError,setPaymentError]=useState(''),[quoteChanged,setQuoteChanged]=useState(false);
  const formRef=useRef<HTMLFormElement>(null),paymentErrorRef=useRef<HTMLDivElement>(null),invalidFocus=useRef<DetailField|null>(null);
  const clearFieldError=(field:DetailField)=>setFieldErrors(current=>{if(!current[field])return current;const next={...current};delete next[field];return next;});
  const errorProps=(field:DetailField)=>({'aria-invalid':Boolean(fieldErrors[field]),'aria-describedby':fieldErrors[field]?'checkout-error-'+field:undefined});
  useEffect(()=>{const field=invalidFocus.current;if(field){formRef.current?.querySelector<HTMLElement>('#'+fieldIds[field])?.focus();invalidFocus.current=null;}},[fieldErrors]);
  useEffect(()=>{if(paymentError)paymentErrorRef.current?.focus();},[paymentError,authLoading]);

  useEffect(() => {
    setCheckoutDetailsPreference(owner,rememberDetails);
    if(rememberDetails)saveCheckoutDetails(owner,{email:contactEmail,discord,country});
    else forgetCheckoutDetails(owner);
  }, [owner,contactEmail,discord,country,rememberDetails]);

  // Cap credit slider whenever totals change
  useEffect(() => {
    const max = maxCreditsAvailable(result.total, creditBalance);
    if (creditsToSpend > max) setCreditsToSpend(max);
  }, [result.total, creditBalance, creditsToSpend]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selection || busy || checkingCode || benefitsLoading || benefitsError) return;
    const parsed = schema.safeParse({
      contact_email: contactEmail,
      discord_handle: discord || undefined,
      account_username: coaching?undefined:accountUsername || undefined,
      account_password: coaching?undefined:accountPassword || undefined,
      notes: notes || undefined,
      country,
    });
    if (!parsed.success) {
      const err = parsed.error.flatten().fieldErrors;
      const errors=Object.fromEntries((Object.keys(fieldIds) as DetailField[]).filter(field=>err[field]?.length).map(field=>[field,'checkoutFeedback.'+field]));
      invalidFocus.current=Object.keys(errors)[0] as DetailField;setFieldErrors(errors);setPaymentError('');
      return;
    }
    setFieldErrors({});setPaymentError('');setQuoteChanged(false);
    if (breakdown.total < MIN_BOOST_PRICE) {
      toast({ title: "Minimum order is " + formatEUR(MIN_BOOST_PRICE), description: "Increase your boost range to continue.", variant: "destructive" });
      return;
    }
    if (!acceptedTerms) {
      toast({ title: "Please accept the terms", description: "You must agree to the Terms of Service, Refund Policy, Privacy Notice and Disclaimer before paying.", variant: "destructive" });
      return;
    }
    setBusy(true);

    try {
      if (!user) {
        const {error} = await supabase.auth.signInAnonymously();
        if (error) {setPaymentError("purchase.guestError");return;}
      }
      const payload = {selection:params.toString(), currency:billing.code, expectedCents:payment.cents, acceptedTerms,
        credits:creditsToSpend,priorityCredit:usePriorityCredit,friendCode:appliedCode?.code ?? "",details:parsed.data};
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(payload))));
      const hash = Array.from(digest).join("-");
      if (attempt.current.hash !== hash) {
        const previous = readSessionValue("cv-checkout-hash") === hash && readSessionValue("cv-checkout-id");
        attempt.current = {hash,id:previous || crypto.randomUUID()};
        writeSessionValue("cv-checkout-id",attempt.current.id);
        writeSessionValue("cv-checkout-hash",hash);
      }
      rememberCheckoutSelection(attempt.current.id, params.toString());
      rememberCheckoutDetailsAttempt(attempt.current.id,owner);
      const {data,error} = await supabase.functions.invoke("stripe-checkout",{body:{...payload,requestId:attempt.current.id}});
      if (error || !data?.url) {
        if (error?.context?.status === 409) {
          setQuoteChanged(true);
          if (appliedCode?.kind==="promo") void verifyCode();
          writeSessionValue("cv-checkout-id", ""); attempt.current = {hash:"",id:""};
        }
        setPaymentError(error?.context?.status===409?"purchase.changed":"purchase.failed");
        return;
      }
      if (data.currency !== payment.currency || data.cents !== payment.cents) {
        setQuoteChanged(true);
        setPaymentError("purchase.changed");
        return;
      }
      window.location.assign(data.url);
    } catch {
      setPaymentError("purchase.failed");
    } finally { setBusy(false); }
  };

  useEffect(()=>{if(selection)rememberQuote(params.toString())},[params,selection]);
  if (!selection) {
    const resume=lastQuote();
    return <><Header variant="product"/><main id="main-content" className="container max-w-2xl py-24">
      <h1 className="mb-6 text-3xl font-bold">{translate('orderGuide.first')}</h1>
      <StatePanel body={translate('orderGuide.hint')}>
        <Button asChild><Link to="/configure">{translate('polish.services')}</Link></Button>
        {resume&&<Button asChild variant="outline"><Link to={resume}>{translate('orderGuide.restore')}</Link></Button>}
      </StatePanel></main></>;
  }
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const maxCredits = maxCreditsAvailable(result.total, creditBalance);
  const editPath=calculatorReturnPath(params.toString());
  const route=selection.input;
  const eligibleOffer=route.service==="rank"||route.service==="map" ? compareRoute(route) : null;
  const offer=selection.bundle ?? (eligibleOffer?.eligible ? eligibleOffer.discounted : null);
  const alternativeTotal=offer?applyMembershipDiscounts({
    ...orderAdjustments,subtotal:selection.bundle?offer.originalPrice:offer.bundlePrice,
  }).total:null;
  const changeBundle=()=>{
    if(!offer||busy)return;
    const updated=new URLSearchParams(params);
    if(selection.bundle)updated.delete("bundle");
    else updated.set("bundle",offer.id);
    // Keep the form mounted. Require confirmation of the newly selected price.
    setAcceptedTerms(false);
    setPaymentError("");
    setQuoteChanged(false);
    setParams(updated,{replace:true,preventScrollReset:true});
  };
  const premier=game==="cs2"&&service==="rank";
  const serviceName=premier?translate("calculator.service.premierBoost"):coaching ? coachingLabel : service==="leveling" ? translate("productFlow.leveling")
    : service==="placement" ? translate(game==="cs2"?'calculator.service.premierPlacements':'calculator.service.placementGames')
    : translate("experience.service"+service);
  const orderName=(game==="cs2"?"Counter-Strike 2":"Valorant")+" · "+serviceName;
  const orderGoal=premier ? [route.fromRating,route.toRating].map(value=>value?.toLocaleString(language)).join(" → ") : coaching ? focusLabel+" · "+planLabel : service === "leveling" ? `${translate("leveling.level")} ${fromIndex} → ${toIndex}` : service === "wins"
                      ? `${wins} ${translate(wins>1?'calculator.winsLabel':'calculator.winLabel')}${freeWins(wins)>0?' '+translate('calculator.freeSuffix',undefined,{value:freeWins(wins)}):''}`
                      : service === "placement" ? formatEUR(PLACEMENT_FLAT_PRICE)
                      : `${selection.from} → ${selection.to}`;
  const orderMode=selection.bundle?translate("journey.fixed"):region+" · "+modeLabel;
  const agentRequested=addOns.includes("specific-agent");
  // Only the price basis travels to the plan tab. These figures never set a payment amount.
  const comparison=new URLSearchParams({order:String(Math.round(result.total*100))});
  if(orderAdjustments.flatFee)comparison.set("fee",String(Math.round(orderAdjustments.flatFee*100)));
  if(orderAdjustments.friendCodeDiscountPct)comparison.set("discount",String(orderAdjustments.friendCodeDiscountPct));
  if(orderAdjustments.promoCodeDiscountPct)comparison.set("promo",String(orderAdjustments.promoCodeDiscountPct));
  const unsavedDraft=()=>{
    if(notes || loginIncluded || code || creditsToSpend || usePriorityCredit) return true;
    const saved=rememberDetails ? readCheckoutDetails(owner) : null;
    return contactEmail!==(saved?.email??user?.email??"") || discord!==(saved?.discord??"") || country!==(saved?.country??"");
  };
  const checkEdit=(event:React.MouseEvent<HTMLAnchorElement>)=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0||!unsavedDraft())return;
    event.preventDefault();
    editTrigger.current=event.currentTarget;
    setEditWarning(true);
  };
  const refreshQuote=()=>{
    if(unsavedDraft()&&!window.confirm(translate("purchase.loseDraft")))return;
    window.location.reload();
  };
  const extraLabels=addOns.map(id=>coaching ? translate("coachingPage."+id+"Addon")
    : service==="leveling"?translate(id==="specific-agent"?"leveling.agents":"leveling.stream")
    : translate(ADDONS.find(addon=>addon.id===id)!.labelKey));
  if (priority) extraLabels.push(translate(service==="leveling"?"leveling.priority":"calculator.priorityOrder"));

  return (
    <div data-boost-game={game} className="commerce-type checkout-page min-h-screen bg-background">
      <AlertDialog open={editWarning} onOpenChange={setEditWarning}>
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl bg-card" onCloseAutoFocus={event=>{event.preventDefault();editTrigger.current?.focus();}}>
          <AlertDialogHeader>
            <AlertDialogTitle>{translate("purchase.editTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{translate("purchase.editWarn")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 bg-accent text-accent-foreground hover:bg-accent/90 hover:text-accent-foreground">{translate("purchase.stay")}</AlertDialogCancel>
            <AlertDialogAction asChild className="min-h-11 bg-secondary text-foreground hover:bg-secondary/80"><Link state={{editQuote:true}} to={editPath}>{translate("purchase.discard")}</Link></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Header variant="product" game={game}/>
      <main id="main-content" className="container max-w-[1212px] px-4 py-4 sm:px-8 sm:py-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 className="text-3xl font-extrabold">{translate('checkout.placeYourOrder')}</h1>
          <Link onClick={checkEdit} state={{editQuote:true}} to={editPath} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {translate(selection.bundle?'checkoutContinuity.viewBundle':'polish.edit')}
          </Link>
        </div>
        <div>
          <form ref={formRef} noValidate onSubmit={handleSubmit} className="grid min-w-0 grid-cols-1 items-start gap-3 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <aside aria-labelledby="checkout-review-title" className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-start lg:sticky lg:top-24">
              <div className="rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
                <div className="checkout-summary-heading">
                  <h2 id="checkout-review-title" tabIndex={-1} className="scroll-mt-24">{translate('calculator.orderSummary')}</h2>
                  <PriceInformation/>
                </div>
                <div className="mt-3 space-y-1 text-sm">
                  <div className="font-semibold">{orderName}</div>
                  <div className="font-semibold text-accent">{orderGoal}</div>
                  <p className="text-muted-foreground">
                    {service === "map" && translate('calculator.mapPrefix',undefined,{value:mapName})+' · '}
                    {orderMode}
                    {!selection.bundle && !coaching && service !== "leveling" && " · "+translate('journey.custom')}
                  </p>
                  {(addOns.length > 0 || priority) && <p className="text-muted-foreground">
                    {translate('polish.addons')} · {extraLabels.join(' · ')}
                  </p>}
                {offer&&alternativeTotal!==null&&<div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 text-sm">
                  {!selection.bundle&&<span className="text-muted-foreground">{translate("purchase.bundle",undefined,{
                    amount:formatEUR(alternativeTotal),
                    saving:billing.formatCents(payment.cents-billing.quote(alternativeTotal).cents),
                  })}</span>}
                  <button type="button" className="context-link min-h-11 text-left font-semibold disabled:opacity-60" disabled={busy} onClick={changeBundle}>
                    {selection.bundle?translate('journey.regular')+' '+formatEUR(alternativeTotal):translate('journey.switch')}
                  </button>
                </div>}
                </div>
                <button type="button" className="mt-2 flex min-h-11 w-full items-center justify-between gap-2 text-sm font-semibold hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
                  aria-expanded={showBreakdown} aria-controls="checkout-lines" onClick={()=>setShowBreakdown(open=>!open)}>
                  {translate("boostSummary.breakdown")}<CaretDown aria-hidden="true" size={16} className={showBreakdown?"rotate-180":""}/>
                </button>
                <ul id="checkout-lines" className={showBreakdown?"checkout-line-items":"checkout-line-items hidden lg:block"}>
                  {result.breakdown.map((b, index) => (
                    <li key={b.label} className="flex justify-between gap-3 text-muted-foreground">
                      <span>{coaching?planLabel:service==="leveling"?translate("leveling."+b.label):b.label==='Base price'?translate('boostSummary.base'):b.label.startsWith('Region ')?translate('calculator.region')+' · '+region:b.label.startsWith('Duo boost')?translate('calculator.duo'):b.label.startsWith('Add-ons')?translate(addOns.length===1?'purchase.addon':'checkoutLabels.addons',undefined,{count:addOns.length}):b.label==='Priority order'?translate('calculator.priorityOrder'):b.label}</span>
                      <span className="font-mono text-foreground">{lineAmounts[index]}</span>
                    </li>
                  ))}
                  {breakdown.priorityWaived > 0 && (
                    <li className="flex justify-between gap-3 text-success">
                      <span>{translate('checkoutLabels.priorityWaived')}</span>
                      <span className="font-mono">−{formatEUR(breakdown.priorityWaived)}</span>
                    </li>
                  )}
                  {breakdown.memberDiscount > 0 && (
                    <li className="flex justify-between gap-3 text-success">
                      <span>{translate("finish.memberDiscount")}</span>
                      <span className="font-mono">−{memberAmount}</span>
                    </li>
                  )}
                  {appliedCode && (
                    <li className="flex justify-between gap-3 text-success">
                      <span>{translate(appliedCode.kind==="promo"?"purchase.promoDiscount":"checkout.friendCodeDiscount",undefined,{value:appliedCode.pct})}</span>
                      <span className="font-mono">−{codeAmount}</span>
                    </li>
                  )}
                  {breakdown.creditsApplied > 0 && (
                    <li className="flex justify-between gap-3 text-success">
                      <span>Cashback credits</span>
                      <span className="font-mono">−{creditAmount}</span>
                    </li>
                  )}
                </ul>
                <div className="checkout-total-row">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{translate('checkout.total')}</div>
                  <div className="text-right">
                    {breakdown.savings + breakdown.creditsApplied > 0 && (
                      <div className="text-sm text-muted-foreground line-through">{formatEUR(result.total)}</div>
                    )}
                    <SummaryPrice className="checkout-total text-success" value={breakdown.total} formatted={formattedTotal} announce/>
                  </div>
                </div>
                {(breakdown.savings + breakdown.creditsApplied) > 0 && (
                  <div className="mt-2 rounded-lg bg-success/10 px-3 py-2 text-center text-xs font-bold text-success">
                    {translate('checkout.savings',undefined,{value:billing.formatCents(billing.quote(result.total).cents-payment.cents)})}
                  </div>
                )}
              </div>
            </aside>
            <div className="min-w-0 space-y-3 sm:space-y-6 lg:col-start-1 lg:row-start-1">
            {benefitsLoading?<p role="status" className="rounded-2xl border border-border bg-card/60 p-5 text-sm text-muted-foreground">{translate('checkoutContinuity.benefitsLoading')}</p>:benefitsError?<div role="alert" className="rounded-2xl border border-destructive/40 bg-card/60 p-5"><p className="text-sm">{translate('checkoutContinuity.benefitsUnavailable')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void refreshMembership()}>{translate('common.tryAgain')}</Button></div>:null}

            <div className="space-y-3 sm:space-y-5 rounded-2xl border border-border bg-card/60 p-4 sm:p-6">

              {Object.keys(fieldErrors).length>0&&<p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">{translate('checkoutFeedback.checkFields')}</p>}
              {import.meta.env.VITE_APP_ENV === "staging" && <p role="status" className="rounded-lg border border-accent/30 bg-accent/5 p-3 text-sm">{translate("experience.testCheckout")}</p>}

              {(!user || user.is_anonymous) && <p className="mb-3 text-sm text-muted-foreground">{translate("checkoutLabels.guest")}{" "}<Link className="text-accent underline underline-offset-4" to="/auth" state={{from:{pathname:location.pathname,search:location.search,restoreGuestCheckout:rememberDetails}}}>{translate("checkoutLabels.acrossDevices")}</Link></p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="email">{translate('checkout.contactEmail')}</Label>
                  <Input id="email" className="min-h-11" {...errorProps('contact_email')} type="email" autoComplete="email" inputMode="email" value={contactEmail} onChange={(e) => {setContactEmail(e.target.value);clearFieldError('contact_email');}} required maxLength={255} />
                  <FieldError field="contact_email" error={fieldErrors.contact_email}/>
                </div>
                <div>
                  <Label htmlFor="discord">{translate('checkout.discordHandle')}</Label>
                  <Input id="discord" className="min-h-11" {...errorProps('discord_handle')} value={discord} onChange={(e) => {setDiscord(e.target.value);clearFieldError('discord_handle');}} placeholder="your.username" maxLength={50} />
                  <FieldError field="discord_handle" error={fieldErrors.discord_handle}/>
                </div>
              </div>

              <div>
                <div className="checkout-field-heading"><Label htmlFor="country">{translate('checkoutLabels.country')} <span aria-hidden="true">*</span></Label><CheckoutHelp label={translate('checkoutLabels.country')}>{translate("finish.countryHelp")}</CheckoutHelp></div>
                <select id="country" value={country} autoComplete="country-name" required {...errorProps('country')}
                  onChange={event=>{setCountry(event.target.value);clearFieldError('country');}}
                  className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                  <option value="" disabled>{translate("checkoutLabels.chooseCountry")}</option>
                  {countryOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
                  <option value="Other">{translate("purchase.other")}</option>
                </select>
                <FieldError field="country" error={fieldErrors.country}/>
              </div>

              <label className="flex min-h-11 items-start gap-3 text-sm leading-relaxed text-muted-foreground"><input type="checkbox" checked={rememberDetails} onChange={event=>setRememberDetails(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-accent"/><span><span className="block font-semibold text-foreground">{translate('checkoutContinuity.remember')}</span>{translate('checkoutContinuity.rememberHint')}</span></label>

              {!coaching && <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <Link className="context-link" to="/disclaimer" target="_blank" rel="noopener">{translate('journey.risk')}</Link>
              </p>}
              {!coaching && mode === "solo" && (
                <div className="space-y-2 border-y border-border py-4">
                  <p className="text-pretty text-sm leading-relaxed">{translate('orderGuide.optional')}</p>
                  <p className="text-sm text-muted-foreground">{translate('journey.handoff')} <Link className="context-link" to="/privacy#credentials" target="_blank" rel="noopener">{translate('checkout.privacyNotice')}</Link></p>
                  <details ref={loginPanel} open={fieldErrors.account_username||fieldErrors.account_password?true:undefined}>
                    <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-accent"><Lock size={16}/> {translate(loginIncluded?"purchase.loginIncluded":"orderGuide.add")}</summary>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="accUser">{translate('checkout.username')}</Label>
                      <Input id="accUser" className="min-h-11" {...errorProps('account_username')} value={accountUsername} onChange={(e) => {setAccountUsername(e.target.value);clearFieldError('account_username');}} maxLength={100} />
                      <FieldError field="account_username" error={fieldErrors.account_username}/>
                    </div>
                    <div>
                      <Label htmlFor="accPass">{translate('checkout.password')}</Label>
                      <Input id="accPass" className="min-h-11" {...errorProps('account_password')} type="password" value={accountPassword} onChange={(e) => {setAccountPassword(e.target.value);clearFieldError('account_password');}} maxLength={200} />
                      <FieldError field="account_password" error={fieldErrors.account_password}/>
                    </div>
                  </div>
                  </details>
                  {loginIncluded&&<Button type="button" className="min-h-11" variant="outline" disabled={busy} onClick={()=>{
                    setAccountUsername("");setAccountPassword("");
                    clearFieldError('account_username');clearFieldError('account_password');
                    if(loginPanel.current){
                      loginPanel.current.open=false;
                      loginPanel.current.querySelector("summary")?.focus();
                    }
                  }}>{translate("purchase.removeLogin")}</Button>}
                </div>
              )}

              <div>
                <Label htmlFor="notes">{translate(coaching?'purchase.coachNotes':'checkout.notesLabel')}</Label>
                {agentRequested&&<p id="agent-hint" className="mb-2 text-pretty text-sm font-medium">{translate("leveling.agentHint")}</p>}
                <Textarea id="notes" className="scroll-mt-32" {...errorProps('notes')} aria-describedby={[agentRequested?"agent-hint":"",errorProps('notes')['aria-describedby']].filter(Boolean).join(" ")||undefined} value={notes} onChange={(e) => {setNotes(e.target.value);clearFieldError('notes');}} placeholder={translate(coaching?'coachingPage.notes':game==='cs2'?'checkoutContinuity.notesCs2':'checkoutContinuity.notesValorant')} maxLength={1000} rows={3} />
                <FieldError field="notes" error={fieldErrors.notes}/>
              </div>
            </div>

            <details className="checkout-explanation rounded-xl border border-border px-4" open={isMember||undefined}>
              <summary><Gift size={16} aria-hidden/><span>{translate("purchase.savings")}{appliedCode&&" · "+translate("checkoutContinuity.applied",undefined,{pct:appliedCode.pct})}</span><ChevronDown size={16} aria-hidden/></summary>
            {!isMember&&!benefitsLoading&&!benefitsError&&<Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="link" className="min-h-11 whitespace-normal px-0 text-left text-accent">{translate('orderGuide.plans')}</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl p-5 [&>button]:right-1 [&>button]:top-1 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center">
                <DialogHeader className="pr-6 text-left">
                  <DialogTitle>{translate("detail.first")}</DialogTitle>
                  <DialogDescription>{translate("purchase.comparing",undefined,{amount:formatEUR(breakdown.total)})}</DialogDescription>
                </DialogHeader>
                <PlanComparison subtotal={result.total} flatFee={priorityIsCharged?priorityFee:0}
                  friendCodeDiscountPct={orderAdjustments.friendCodeDiscountPct} promoCodeDiscountPct={orderAdjustments.promoCodeDiscountPct}/>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link className="context-link inline-flex min-h-11 items-center text-sm" to={"/membership?"+comparison.toString()} target="_blank" rel="noopener noreferrer">{translate("purchase.viewPlans")}</Link>
                  <DialogClose asChild><Button type="button" variant="outline" className="min-h-11">{translate("purchase.return")}</Button></DialogClose>
                </div>
              </DialogContent>
            </Dialog>}
            {/* Member-only redemption controls */}
            {isMember && (
              <div className="space-y-4 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-card p-6">
                <div className="flex items-center gap-2 text-sm font-bold text-accent">
                  <Crown className="h-4 w-4" /> Member benefits
                </div>

                {priority && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/40 p-3">
                    <input
                      type="checkbox"
                      checked={usePriorityCredit}
                      onChange={(e) => setUsePriorityCredit(e.target.checked)}
                      disabled={priorityRemaining <= 0}
                      className="mt-1 h-4 w-4 accent-accent"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <Zap className="h-4 w-4 text-primary-glow" /> Use a free priority slot
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {priorityRemaining > 0
                          ? `Skip the queue free — saves ${formatEUR(priorityFee)}. ${priorityRemaining} left this month.`
                          : "You've used both priority slots this month."}
                      </div>
                    </div>
                  </label>
                )}

                {creditBalance > 0 && (
                  <div className="rounded-xl border border-border bg-background/40 p-3">
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span className="flex items-center gap-2"><Coins className="h-4 w-4 text-success" /> Use cashback credits</span>
                      <span className="font-mono text-success">−{formatEUR(creditsToSpend)}</span>
                    </div>
                    <Slider
                      aria-label={translate("finish.creditAmount")}
                      min={0}
                      max={maxCredits}
                      step={0.5}
                      value={[creditsToSpend]}
                      onValueChange={([v]) => setCreditsToSpend(v)}
                      className="mt-3"
                    />
                    <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                      <span>Balance: {formatEUR(creditBalance)}</span>
                      <span>Max {MEMBERSHIP.creditCapPercent}% of order</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pb-4 pt-2">
              <Label htmlFor="discount-code" className="text-sm font-bold">{translate('purchase.codeLabel')}</Label>
              <div className="mt-3 flex gap-2">
                <Input
                  id="discount-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();void verifyCode();}}}
                  disabled={busy}
                  aria-describedby={codeError?'friend-code-error':undefined}
                  aria-invalid={Boolean(codeError)}
                  maxLength={20}
                  className="min-h-11 min-w-0 font-mono uppercase"
                />
                <Button type="button" variant="outline" className="min-h-11" onClick={()=>void verifyCode()} disabled={busy || checkingCode || !code.trim()}>
                  {checkingCode ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden/>{translate('checkoutContinuity.checking')}</> : translate('checkoutContinuity.apply')}
                </Button>
              </div>
              {appliedCode && (
                <p role="status" className="mt-2 text-sm font-bold text-success">
                  {translate('checkoutContinuity.applied',undefined,{pct:appliedCode.pct})}
                  {appliedCode.kind==="promo" && " · "+translate("purchase.promoTerms")}
                </p>
              )}
              {coveredByMembership&&<p role="status" className="mt-2 text-sm text-muted-foreground">{translate("purchase.promoCovered")}</p>}
              {codeError&&<p id="friend-code-error" role="alert" className="mt-2 text-sm text-destructive">
                {codeError==="signin" ? <Link className="context-link inline-flex min-h-11 items-center" to="/auth" state={{from:{pathname:location.pathname,search:location.search,restoreGuestCheckout:rememberDetails}}}>{translate("purchase.promoSignIn")}</Link>
                  : codeError==="pending" ? translate("purchase.promoPending") : translate('checkoutContinuity.'+codeError)}
              </p>}
            </div>
            </details>
            </div>
            <section className="min-w-0 lg:col-start-1">
            <div className="space-y-3 sm:space-y-5 rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
              <h2 className="text-lg font-bold">{translate("finish.paymentTitle")}</h2>
              <CheckoutCurrency disabled={busy}/>
              <div className="flex items-start gap-3 border-y border-border py-4">
                <CreditCard className="mt-1 h-5 w-5 shrink-0 text-accent" aria-hidden/>
                <div>
                  <h3 className="font-semibold">{translate('payment.methods')}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{translate("finish.walletAvailability")}</p>
                  {billing.code === "USD" && <p className="mt-1 text-sm text-muted-foreground">{translate("payment.stablecoin")}</p>}
                </div>
              </div>

              <details className="checkout-explanation"><summary><CreditCard size={16} aria-hidden="true"/><span>{translate('payment.secureCardPaymentTitle')}</span><ChevronDown size={16} aria-hidden="true"/></summary><p>{translate('payment.secureCardPaymentDesc')}</p></details>

              {!coaching && <div className="py-1">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="text-sm font-bold text-foreground">{translate('payment.tradeshieldTitle')}</div>
                    <p className="mt-1 text-sm text-muted-foreground">
                    {translate("finish.refundNotice")}
                    </p>
                  </div>
                </div>
              </div>}

              <div className="text-pretty text-sm leading-relaxed">
                <p className="font-semibold lg:hidden">{orderName}<span className="block text-accent">{orderGoal}</span></p>
                <p className="text-muted-foreground lg:hidden">{service==="map"&&mapName+" · "}{orderMode}</p>
                {agentRequested&&<button type="button" className="context-link min-h-11 text-left" onClick={()=>document.getElementById("notes")?.focus()}>
                  {notes.trim()?translate("services.addons.specificAgent.label")+" · "+translate("polish.edit"):translate("leveling.agentHint")}
                </button>}
                {priority&&<p>{translate("purchase.timingHint")}</p>}
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <button type="button" className="context-link min-h-11 lg:hidden" onClick={()=>document.getElementById("checkout-review-title")?.focus()}>{translate('calculator.orderSummary')}</button>
                  <Link className="context-link inline-flex min-h-11 items-center" target="_blank" rel="noopener noreferrer"
                    to={"/contact?"+new URLSearchParams({source:"catalog",topic:translate("journey.askTiming")+" · "+orderName+" · "+orderGoal})}>{translate("journey.askTiming")}</Link>
                </div>
              </div>
              {coaching&&<p className="text-sm text-muted-foreground">{translate('purchase.coachAccess')}</p>}
              <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-4 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--success))]"
                />
                <span className="text-muted-foreground">
                  {translate('checkout.termsConfirmPrefix')}{" "}
                  <Link to="/terms" target="_blank" className="font-bold text-accent underline-offset-2 hover:underline">{translate('checkout.termsOfService')}</Link>,{" "}
                  <Link to="/refund-policy" target="_blank" className="font-bold text-accent underline-offset-2 hover:underline">{translate('checkout.refundPolicy')}</Link>,{" "}
                  <Link to="/privacy" target="_blank" className="font-bold text-accent underline-offset-2 hover:underline">{translate('checkout.privacyNotice')}</Link> {translate('checkout.and')}{" "}
                  <Link to="/disclaimer" target="_blank" className="font-bold text-accent underline-offset-2 hover:underline">{translate('checkout.disclaimer')}</Link>.
                </span>
              </label>

              {paymentError&&<div ref={paymentErrorRef} tabIndex={-1} role="alert" className="scroll-mt-24 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
                <h3 className="font-bold">{translate(quoteChanged?'checkoutFeedback.quoteChanged':'checkoutFeedback.paymentFailed')}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{translate(paymentError)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {quoteChanged&&<Button type="button" variant="outline" className="min-h-11" onClick={refreshQuote}>{translate('checkoutFeedback.reloadQuote')}</Button>}
                  <Button asChild variant="outline" className="min-h-11"><Link onClick={checkEdit} state={{editQuote:true}} to={editPath}>{translate(selection.bundle?'checkoutContinuity.viewBundle':'polish.edit')}</Link></Button>
                  {user&&!user.is_anonymous&&<Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" disabled={benefitsLoading} onClick={()=>void refreshMembership()}>{translate('checkoutFeedback.recheckBenefits')}</Button>}
                  <Button asChild variant="outline" className="min-h-11"><Link to="/contact?topic=Checkout+support" target="_blank" rel="noopener noreferrer">{translate('orderFlow.support')}</Link></Button>
                </div>
              </div>}
              <Button type="submit" variant="hero" size="lg" className="h-auto min-h-12 w-full gap-2 whitespace-normal px-3 py-3" disabled={busy || checkingCode || benefitsLoading || benefitsError || !acceptedTerms || breakdown.total < MIN_BOOST_PRICE}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {translate('payment.payWithStripe',undefined,{value:formatEUR(breakdown.total)})}
              </Button>
              <p aria-live="polite" className="text-center text-sm text-muted-foreground">{translate('checkoutContinuity.billingCurrency',undefined,{amount:billing.format(breakdown.total),currency:billing.code})}</p>
              {breakdown.total < MIN_BOOST_PRICE && (
                <p className="text-center text-sm font-semibold text-coral">
                  Minimum purchase is {formatEUR(MIN_BOOST_PRICE)}.
                </p>
              )}
              {import.meta.env.VITE_APP_ENV === "staging" && <p className="text-center text-sm text-muted-foreground">{translate("finish.testCardHint")}</p>}
            </div>
            </section>
          </form>


        </div>
      </main>
    </div>
  );
};

function maxCreditsAvailable(orderTotal: number, balance: number) {
  const cap = orderTotal * (MEMBERSHIP.creditCapPercent / 100);
  return Math.max(0, Math.floor(Math.min(cap, balance) * 2) / 2); // 0.50 step
}

function formatCardNumber(v: string): string {
  const digits = v.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

function formatExpiry(v: string): string {
  const digits = v.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

// Submit the same canonical names as existing orders. Only presentation follows the locale.
const countryNames = {
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  FR: "France",
  ES: "Spain",
  IT: "Italy",
  NL: "Netherlands",
  BE: "Belgium",
  SE: "Sweden",
  NO: "Norway",
  DK: "Denmark",
  FI: "Finland",
  IE: "Ireland",
  PT: "Portugal",
  PL: "Poland",
  CZ: "Czech Republic",
  AT: "Austria",
  CH: "Switzerland",
  LT: "Lithuania",
  LV: "Latvia",
  EE: "Estonia",
  RO: "Romania",
  BG: "Bulgaria",
  HU: "Hungary",
  GR: "Greece",
  TR: "Turkey",
  BR: "Brazil",
  AR: "Argentina",
  MX: "Mexico",
  CL: "Chile",
  CO: "Colombia",
  JP: "Japan",
  KR: "South Korea",
  SG: "Singapore",
  PH: "Philippines",
  ID: "Indonesia",
  MY: "Malaysia",
  TH: "Thailand",
  VN: "Vietnam",
  IN: "India",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  ZA: "South Africa",
  NZ: "New Zealand",
};
const COUNTRIES = [...Object.values(countryNames), "Other"];
function localizedCountries(language:string) {
  const regions=new Intl.DisplayNames([language],{type:"region"});
  return Object.entries(countryNames)
    .map(([code,value])=>({value,label:regions.of(code)??value}))
    .sort((a,b)=>a.label.localeCompare(b.label,language));
}

export default function CheckoutRoute(){const {user}=useAuth();const owner=user&&!user.is_anonymous?user.id:'guest';return <Checkout key={owner} owner={owner}/>;}
