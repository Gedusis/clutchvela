import {coachingQuote} from "@/data/coachingPackages";
import {CheckoutCurrency} from "@/components/CheckoutCurrency";
import {useBilling} from "@/hooks/useBilling";
import './commerce-typography.css';
import {PriceInformation,SummaryPrice} from '@/components/calculator/BoostSummaryDetails';
import {Popover,PopoverTrigger,PopoverContent,PopoverClose} from '@/components/ui/popover';
import {Info,X,ChevronDown} from '@/components/icons/ClutchIcon';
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
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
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
function FieldError({field,error}:{field:DetailField;error?:string}){return error?<p id={'checkout-error-'+field} className="mt-2 text-sm text-destructive">{error}</p>:null;}

function CheckoutHelp({label,children}:{label:string;children:React.ReactNode}){
 const {t}=useLocale();
 return <Popover><PopoverTrigger asChild><button type="button" className="price-info-trigger" aria-label={t('boostControls.about',{name:label})}><Info size={16} aria-hidden="true"/></button></PopoverTrigger><PopoverContent className="commerce-type price-info-popover" aria-label={label}><p>{children}</p><PopoverClose className="price-info-close" aria-label={t('boostControls.close')}><X size={16} aria-hidden="true"/></PopoverClose></PopoverContent></Popover>;
}

const Checkout = ({owner}:{owner:string}) => {
  const billing = useBilling();
  const formatEUR = billing.format;
  const [params] = useSearchParams();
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
  const {code:friendCode,setCode:setFriendCode,status:friendCodeStatus,checking:checkingCode,error:codeError,apply:verifyFriendCode}=useCheckoutFriendCode();
  const [creditsToSpend, setCreditsToSpend] = useState(0);

  const priority = priorityFromUrl; // user requested priority on calculator
  const priorityIsCharged = priority && !(isMember && usePriorityCredit && priorityRemaining > 0);

  // Recalculate base price honouring waived priority fee
  const priorityFee=selection?priorityAmount(selection.input):0;
  const modeLabel=coaching?translate("coachingPage.oneOnOne"):service==="leveling"?translate(mode==="duo"?"leveling.self":"leveling.pilot"):translate(mode==="duo"?"calculator.duo":"calculator.solo");
  const result = selection ? selectionPrice(selection, priorityIsCharged) : {base:0,total:0,breakdown:[]};

  const breakdown = applyMembershipDiscounts({
    subtotal: result.total,
    isMember,
    membershipTier,
    friendCodeDiscountPct: friendCodeStatus?.valid ? friendCodeStatus.pct : 0,
    creditsRequested: creditsToSpend,
    creditBalance,
    usePriorityCredit: priority && isMember && usePriorityCredit && priorityRemaining > 0,
    prioritySurcharge: 0, // already excluded from result above
    flatFee: priorityIsCharged ? priorityFee : 0,
  });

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
  const friendAmount = discountLine(breakdown.friendDiscount);
  const creditAmount = discountLine(breakdown.creditsApplied);

  // ---- Form fields ----
  const location=useLocation();
  const [initialDetails]=useState(()=>restoreCheckoutDetails(owner,location.state?.restoreGuestCheckout===true));
  const [rememberDetails,setRememberDetails]=useState(()=>remembersCheckoutDetails(owner));
  const [contactEmail, setContactEmail] = useState(initialDetails?.email??user?.email??'');
  const [discord, setDiscord] = useState(initialDetails?.discord??'');
  const [accountUsername, setAccountUsername] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [country, setCountry] = useState(initialDetails?.country||"Lithuania");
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
      const errors=Object.fromEntries((Object.keys(fieldIds) as DetailField[]).filter(field=>err[field]?.length).map(field=>[field,translate('checkoutFeedback.'+field)]));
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
        if (error) throw new Error("Guest checkout is unavailable. Sign in to continue.");
      }
      const payload = {selection:params.toString(), currency:billing.code, expectedCents:payment.cents, acceptedTerms,
        credits:creditsToSpend,priorityCredit:usePriorityCredit,friendCode:friendCodeStatus?.valid ? friendCode.trim() : "",details:parsed.data};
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
        const detail = await error?.context?.json?.().catch(() => null);
        if (error?.context?.status === 409) {
          setQuoteChanged(true);
          writeSessionValue("cv-checkout-id", ""); attempt.current = {hash:"",id:""};
        }
        throw new Error(detail?.error || "Could not start payment. Please try again.");
      }
      if (data.currency !== payment.currency || data.cents !== payment.cents) {
        setQuoteChanged(true);
        throw new Error(translate("checkoutFeedback.quoteChanged"));
      }
      window.location.assign(data.url);
    } catch (error) {
      setPaymentError(error instanceof Error?error.message:translate('checkoutFeedback.paymentFailed'));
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

  return (
    <div data-boost-game={game} className="commerce-type checkout-page min-h-screen bg-background">
      <Header variant="product" game={game}/>
      <main id="main-content" className="container max-w-[1212px] py-8">
        <Link to={editPath} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {translate(coaching?'coachingPage.plans':selection.bundle?'checkoutContinuity.backBundle':'checkoutCancel.backToCalculator')}
        </Link>

        <h1 className="mb-5 text-3xl font-extrabold">{translate('checkout.placeYourOrder')}</h1>
        <section aria-labelledby="checkout-review-title" className="mb-6 border-y border-border py-5">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="checkout-review-title" className="text-xl font-bold">{translate(coaching||service==='leveling'?'calculator.orderSummary' :'polish.review')}{!coaching && service!=='leveling' && <span className="mt-1 block text-sm font-semibold text-accent">{translate(selection.bundle?'journey.fixed':'journey.custom')}</span>}</h2><p className="mt-1 text-sm text-muted-foreground">{translate('polish.reviewHint')}</p></div><Button asChild variant="outline" size="sm"><Link to={editPath}>{translate(selection.bundle?'checkoutContinuity.viewBundle':'polish.edit')}</Link></Button></div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-muted-foreground">{game==='cs2'?'Counter-Strike 2':'Valorant'}</dt><dd className="mt-1 font-semibold">{coaching?coachingLabel:translate('experience.service'+service)} · {region} · {modeLabel}</dd></div><div><dt className="text-muted-foreground">{coaching?focusLabel:service==="leveling"?translate("leveling.level")+" "+fromIndex:selection.from}</dt><dd className="mt-1 font-semibold">{coaching?planLabel:"→ "+(service==="leveling"?translate("leveling.level")+" "+toIndex:selection.to)}</dd></div><div><dt className="text-muted-foreground">{translate('polish.addons')}</dt><dd className="mt-1 font-semibold [overflow-wrap:anywhere]">{addOns.map(id=>coaching?translate("coachingPage."+id+"Addon"):translate(ADDONS.find(addon=>addon.id===id)!.labelKey)).join(' · ')||translate('polish.none')}{priority?' · '+translate('calculator.priorityOrder'):''}</dd></div></dl>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-right text-accent lg:hidden"><span className="text-sm font-bold text-foreground">{translate("checkout.total")}</span><SummaryPrice className="checkout-total" value={breakdown.total} formatted={formattedTotal}/></div>
        </section>
        <div>
          {/* LEFT: details + payment */}
          <form ref={formRef} noValidate onSubmit={handleSubmit} className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-6">
            {benefitsLoading?<p role="status" className="rounded-2xl border border-border bg-card/60 p-5 text-sm text-muted-foreground">{translate('checkoutContinuity.benefitsLoading')}</p>:benefitsError?<div role="alert" className="rounded-2xl border border-destructive/40 bg-card/60 p-5"><p className="text-sm">{translate('checkoutContinuity.benefitsUnavailable')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void refreshMembership()}>{translate('common.tryAgain')}</Button></div>:null}

            <div className="space-y-5 rounded-2xl border border-border bg-card/60 p-4 sm:p-6">

              {Object.keys(fieldErrors).length>0&&<p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">{translate('checkoutFeedback.checkFields')}</p>}
              {import.meta.env.VITE_APP_ENV === "staging" && <p role="status" className="rounded-lg border border-accent/30 bg-accent/5 p-3 text-sm">{translate("experience.testCheckout")}</p>}

                  {(!user || user.is_anonymous) && <p className="mb-3 text-sm text-muted-foreground">Guest orders are accessible in this browser. <Link className="text-accent underline underline-offset-4" to="/auth" state={{from:{pathname:location.pathname,search:location.search,restoreGuestCheckout:rememberDetails}}}>Sign in</Link> for access across devices.</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="email">{translate('checkout.contactEmail')}</Label>
                  <Input id="email" {...errorProps('contact_email')} type="email" autoComplete="email" inputMode="email" value={contactEmail} onChange={(e) => {setContactEmail(e.target.value);clearFieldError('contact_email');}} required maxLength={255} />
                  <FieldError field="contact_email" error={fieldErrors.contact_email}/>
                </div>
                <div>
                  <Label htmlFor="discord">{translate('checkout.discordHandle')}</Label>
                  <Input id="discord" {...errorProps('discord_handle')} value={discord} onChange={(e) => {setDiscord(e.target.value);clearFieldError('discord_handle');}} placeholder="your.username" maxLength={50} />
                  <FieldError field="discord_handle" error={fieldErrors.discord_handle}/>
                </div>
              </div>

              <div>
                <div className="checkout-field-heading"><Label htmlFor="country">{translate('checkoutLabels.country')}</Label><CheckoutHelp label={translate('checkoutLabels.country')}>{translate("finish.countryHelp")}</CheckoutHelp></div>
                <Select value={country} onValueChange={value=>{setCountry(value);clearFieldError('country');}} required>
                  <SelectTrigger id="country" {...errorProps('country')} className="min-h-12"><SelectValue/></SelectTrigger>
                  <SelectContent>{COUNTRIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
                <FieldError field="country" error={fieldErrors.country}/>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-border bg-background/40 p-3 text-sm text-muted-foreground"><input type="checkbox" checked={rememberDetails} onChange={event=>setRememberDetails(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-accent"/><span><span className="block font-semibold text-foreground">{translate('checkoutContinuity.remember')}</span>{translate('checkoutContinuity.rememberHint')}</span></label>

              {!coaching && <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <Link className="context-link" to="/disclaimer" target="_blank" rel="noopener">{translate('journey.risk')}</Link>
              </p>}
              {!coaching && mode === "solo" && (
                <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
                  <p className="text-sm leading-relaxed">{translate('orderGuide.optional')}</p>
                  <p className="text-sm text-muted-foreground">{translate('journey.handoff')} <Link className="context-link" to="/privacy#credentials" target="_blank" rel="noopener">{translate('checkout.privacyNotice')}</Link></p>
                  <details open={fieldErrors.account_username||fieldErrors.account_password?true:undefined}>
                    <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-accent"><Lock size={16}/> {translate("orderGuide.add")}</summary>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="accUser">{translate('checkout.username')}</Label>
                      <Input id="accUser" {...errorProps('account_username')} value={accountUsername} onChange={(e) => {setAccountUsername(e.target.value);clearFieldError('account_username');}} maxLength={100} />
                      <FieldError field="account_username" error={fieldErrors.account_username}/>
                    </div>
                    <div>
                      <Label htmlFor="accPass">{translate('checkout.password')}</Label>
                      <Input id="accPass" {...errorProps('account_password')} type="password" value={accountPassword} onChange={(e) => {setAccountPassword(e.target.value);clearFieldError('account_password');}} maxLength={200} />
                      <FieldError field="account_password" error={fieldErrors.account_password}/>
                    </div>
                  </div>
                  </details>
                </div>
              )}

              <div>
                {service==="leveling"&&addOns.includes("specific-agent")&&<p className="text-sm text-muted-foreground">{translate("leveling.agentHint")}</p>}
                <Label htmlFor="notes">{translate('checkout.notesLabel')}</Label>
                <Textarea id="notes" {...errorProps('notes')} value={notes} onChange={(e) => {setNotes(e.target.value);clearFieldError('notes');}} placeholder={translate(coaching?'coachingPage.notes':game==='cs2'?'checkoutContinuity.notesCs2':'checkoutContinuity.notesValorant')} maxLength={1000} rows={3} />
                <FieldError field="notes" error={fieldErrors.notes}/>
              </div>
            </div>

            {!isMember&&!benefitsLoading&&!benefitsError&&<Link className="context-link inline-flex min-h-11 items-center text-sm" to="/membership">{translate('orderGuide.plans')}</Link>}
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

            {/* Friend code (anyone, including non-members) */}
            <div className="rounded-2xl border border-border bg-card/60 p-6">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Gift className="h-4 w-4 text-accent" /> Have a friend's code?
              </div>
              <div className="mt-3 flex gap-2">
                <Input
                  aria-label={translate("finish.friendCodeLabel")}
                  value={friendCode}
                  onChange={(e) => setFriendCode(e.target.value)}
                  aria-describedby={codeError?'friend-code-error':undefined}
                  aria-invalid={Boolean(codeError)}
                  placeholder="CV-XXXXXX"
                  maxLength={20}
                  className="font-mono uppercase"
                />
                <Button type="button" variant="outline" onClick={()=>void verifyFriendCode()} disabled={checkingCode || !friendCode.trim()}>
                  {checkingCode ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden/>{translate('checkoutContinuity.checking')}</> : translate('checkoutContinuity.apply')}
                </Button>
              </div>
              {friendCodeStatus?.valid && (
                <p role="status" className="mt-2 text-sm font-bold text-success">{translate('checkoutContinuity.applied',undefined,{pct:friendCodeStatus.pct})}</p>
              )}
              {codeError&&<p id="friend-code-error" role="alert" className="mt-2 text-sm text-destructive">{translate('checkoutContinuity.'+codeError)}</p>}
            </div>

            </div>
          <aside className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-start lg:sticky lg:top-24">
            <div className="rounded-2xl border border-border bg-card/60 p-5 sm:p-6">
              <div className="checkout-summary-heading"><h2>{translate('calculator.orderSummary')}</h2><PriceInformation/></div>
              <div className="mt-3 text-sm">
                <div className="font-semibold capitalize text-foreground">{game === "cs2" ? "Counter-Strike 2" : game}</div>
                <div className="text-muted-foreground">
                  {coaching ? coachingLabel+" · "+focusLabel+" · "+planLabel : service === "leveling" ? `${translate("productFlow.leveling")} · ${fromIndex} → ${toIndex}` : service === "wins"
                    ? `${wins} ${translate(wins>1?'calculator.winsLabel':'calculator.winLabel')}${freeWins(wins)>0?' '+translate('calculator.freeSuffix',undefined,{value:freeWins(wins)}):''}`
                    : service === "placement"
                      ? `${translate(game==='cs2'?'calculator.cs2PlacementFlat':'calculator.valorantPlacementFlat')} · ${formatEUR(PLACEMENT_FLAT_PRICE)}`
                      : `${selection.from} → ${selection.to}`}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {service === "wingman" && translate('calculator.service.wingman')+' · '}
                  {service === "map" && translate('calculator.mapPrefix',undefined,{value:mapName})+' · '}
                  {service === "wins" && translate('calculator.service.winBoost')+' · '}
                  {service === "placement" && translate(game==='cs2'?'calculator.service.premierPlacements':'calculator.service.placementGames')+' · '}
                  {region} · {modeLabel}{addOns.length ? ' · '+translate('checkoutLabels.addons',undefined,{count:addOns.length}) : ''}{priority ? ' · '+translate('calculator.priorityOrder') : ''}
                </div>
              </div>
              <ul className="checkout-line-items">
                {result.breakdown.map((b, index) => (
                  <li key={b.label} className="flex justify-between gap-3 text-muted-foreground">
                    <span>{coaching?planLabel:service==="leveling"?translate("leveling."+b.label):b.label==='Base price'?translate('boostSummary.base'):b.label.startsWith('Region ')?translate('calculator.region')+' · '+region:b.label.startsWith('Duo boost')?translate('calculator.duo'):b.label.startsWith('Add-ons')?translate('checkoutLabels.addons',undefined,{count:addOns.length}):b.label==='Priority order'?translate('calculator.priorityOrder'):b.label}</span>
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
                {breakdown.friendDiscount > 0 && (
                  <li className="flex justify-between gap-3 text-success">
                    <span>Friend code (−{friendCodeStatus?.pct}%)</span>
                    <span className="font-mono">−{friendAmount}</span>
                  </li>
                )}
                {breakdown.creditsApplied > 0 && (
                  <li className="flex justify-between gap-3 text-success">
                    <span>Cashback credits</span>
                    <span className="font-mono">−{creditAmount}</span>
                  </li>
                )}
              </ul>
              <div className="my-5 h-px bg-border" />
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
                  You're saving {billing.formatCents(billing.quote(result.total).cents-payment.cents)}
                </div>
              )}
            </div>
          </aside>
            <section className="lg:col-start-1">
            <div className="space-y-5 rounded-2xl border border-border bg-card/60 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{translate("finish.paymentTitle")}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{translate("finish.paymentIntro")}</p>
                </div>
              </div>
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

              {!coaching && <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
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

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/40 p-4 text-sm">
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

              {paymentError&&<div ref={paymentErrorRef} tabIndex={-1} role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4"><h3 className="font-bold">{translate(quoteChanged?'checkoutFeedback.quoteChanged':'checkoutFeedback.paymentFailed')}</h3><p className="mt-2 text-sm text-muted-foreground">{paymentError}</p><p className="mt-2 text-sm text-muted-foreground">{translate('checkoutFeedback.retryHint')}</p><div className="mt-4 flex flex-wrap gap-2">{quoteChanged&&<Button type="button" variant="outline" size="sm" onClick={()=>window.location.reload()}>{translate('checkoutFeedback.reloadQuote')}</Button>}<Button asChild type="button" variant="outline" size="sm"><Link to={editPath}>{translate(selection.bundle?'checkoutContinuity.viewBundle':'polish.edit')}</Link></Button>{user&&<Button type="button" variant="outline" size="sm" disabled={benefitsLoading} onClick={()=>void refreshMembership()}>{translate('checkoutFeedback.recheckBenefits')}</Button>}<Button asChild type="button" variant="outline" size="sm"><Link to="/contact?topic=Checkout+support">{translate('orderFlow.support')}</Link></Button></div></div>}
              <Button type="submit" variant="hero" size="lg" className="w-full gap-2" disabled={busy || checkingCode || benefitsLoading || benefitsError || !acceptedTerms || breakdown.total < MIN_BOOST_PRICE}>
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

const COUNTRIES = [
  "United States","United Kingdom","Canada","Australia","Germany","France","Spain","Italy",
  "Netherlands","Belgium","Sweden","Norway","Denmark","Finland","Ireland","Portugal","Poland",
  "Czech Republic","Austria","Switzerland","Lithuania","Latvia","Estonia","Romania","Bulgaria",
  "Hungary","Greece","Turkey","Brazil","Argentina","Mexico","Chile","Colombia","Japan","South Korea",
  "Singapore","Philippines","Indonesia","Malaysia","Thailand","Vietnam","India","United Arab Emirates",
  "Saudi Arabia","South Africa","New Zealand","Other",
];

export default function CheckoutRoute(){const {user}=useAuth();const owner=user&&!user.is_anonymous?user.id:'guest';return <Checkout key={owner} owner={owner}/>;}
