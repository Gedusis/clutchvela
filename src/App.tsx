import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation, useNavigationType, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { LocaleProvider, useLocale } from "@/i18n/LocaleContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
const Index = lazy(() => import("./pages/Index.tsx"));
const Auth = /* @__PURE__ */ lazy(() => import("./pages/Auth.tsx"));
const Account = /* @__PURE__ */ lazy(() => import("./pages/Account.tsx"));
const Dashboard = /* @__PURE__ */ lazy(() => import("./pages/Dashboard.tsx"));
const Checkout = /* @__PURE__ */ lazy(() => import("./pages/Checkout.tsx"));
const OrderDetail = /* @__PURE__ */ lazy(() => import("./pages/OrderDetail.tsx"));
const Admin = /* @__PURE__ */ lazy(() => import("./pages/Admin.tsx"));
const Leveling = lazy(() => import("./pages/Leveling.tsx"));
const Accounts = lazy(() => import("./pages/Accounts.tsx"));
const Membership = /* @__PURE__ */ lazy(() => import("./pages/Membership.tsx"));
const About = /* @__PURE__ */ lazy(() => import("./pages/About.tsx"));
const Contact = /* @__PURE__ */ lazy(() => import("./pages/Contact.tsx"));
const Team = /* @__PURE__ */ lazy(() => import("./pages/Team"));
const CustomerResults = /* @__PURE__ */ lazy(() => import("./pages/CustomerResults"));
const Coaching = lazy(() => import("./pages/Coaching"));

const Refund = lazy(() => import("./pages/Refund.tsx"));
const Protection = lazy(() => import("./pages/Protection.tsx"));
const Disclaimer = lazy(() => import("./pages/Disclaimer.tsx"));
const Privacy = lazy(() => import("./pages/Privacy.tsx"));
const Terms = lazy(() => import("./pages/Terms.tsx"));
const BecomeBooster = /* @__PURE__ */ lazy(() => import("./pages/BecomeBooster.tsx"));
const ComingSoon = lazy(() => import("./pages/ComingSoon.tsx"));
const BundleDetail = lazy(() => import("./pages/BundleDetail.tsx"));
const NotFound = /* @__PURE__ */ lazy(() => import("./pages/NotFound.tsx"));
const Boosters = /* @__PURE__ */ lazy(() => import("./pages/Boosters.tsx"));
const BoosterProfile = /* @__PURE__ */ lazy(() => import("./pages/BoosterProfile.tsx"));
const CheckoutSuccess = /* @__PURE__ */ lazy(() => import("./pages/CheckoutSuccess.tsx"));
const AdminSupport = /* @__PURE__ */ lazy(() => import("./pages/AdminSupport.tsx"));
const ResetPassword = /* @__PURE__ */ lazy(() => import("./pages/ResetPassword.tsx"));
const CheckoutCancel = /* @__PURE__ */ lazy(() => import("./pages/CheckoutCancel.tsx"));
import { SupportChat } from "@/components/SupportChat";
import { CookieBanner } from "@/components/CookieBanner";
import { Seo } from "@/components/Seo";
import { NotificationProvider } from "@/components/NotificationInbox";
import { RouteBoundary } from '@/components/RouteBoundary';
import { PageReveals } from '@/components/PageReveals';

const queryClient = new QueryClient();

/** Move the incoming route before its first paint. Keep filters and Back in place. */
export function ScrollManager() {
  const { pathname, search, hash, state, key } = useLocation();
  const navigation = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const previous = useRef<string>();
  const editing = state?.editQuote === true;

  useLayoutEffect(() => {
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => { history.scrollRestoration = restoration; };
  }, []);

  useLayoutEffect(() => {
    const samePage = previous.current === pathname;
    previous.current = pathname;
    const saved = navigation === "POP" ? positions.current.get(key) : undefined;
    const remember = () => {
      const savedPositions = positions.current;
      savedPositions.set(key, window.scrollY);
      if (savedPositions.size > 100) savedPositions.delete(savedPositions.keys().next().value!);
    };

    if (saved !== undefined && !editing) {
      window.scrollTo({ top: saved, behavior: "instant" });
      return remember;
    }
    if (!hash && !editing) {
      const filtering = samePage && (pathname === "/accounts" || pathname === "/results" || pathname === "/dashboard");
      if (!filtering) window.scrollTo({ top: 0, behavior: "instant" });
      return remember;
    }
    const move = () => {
      const element = hash ? document.getElementById(hash.slice(1)) : document.querySelector<HTMLElement>("main h1");
      if (!element) return false;
      if (editing) {
        const focus = element.querySelector<HTMLElement>("h1, button[aria-pressed=true]") ?? element;
        if (!focus.hasAttribute("tabindex") && focus.tabIndex < 0) focus.tabIndex = -1;
        focus.focus({ preventScroll: true });
      }
      window.scrollTo({
        top: Math.max(0, element.getBoundingClientRect().top + scrollY - 100),
        behavior: samePage && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
      });
      return true;
    };
    if (move()) return remember;
    const observer = new MutationObserver(() => {
      if (move()) observer.disconnect();
    });
    observer.observe(document.getElementById("root")!, { childList: true, subtree: true });
    const timer = setTimeout(() => observer.disconnect(), 5000);
    return () => {
      remember();
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [pathname, search, hash, key, navigation, editing]);
  return null;
}
function RouteLoading() {
  const { t } = useLocale();
  return (
    <div
      role="status"
      className="route-loading container min-h-screen py-20 text-muted-foreground"
    >
      {t("common.loading")}
    </div>
  );
}
function ConfigureRoute() {
  const { search } = useLocation();
  return <Index key={search} />;
}

/** Re-mounts the routed tree whenever language or currency changes,
 *  so any non-reactive helpers like formatEUR() recompute their output. */
const LocaleBoundary = ({ children }: { children: React.ReactNode }) => {
  const { language, currency } = useLocale();
  const {pathname}=useLocation();
  // Checkout subscribes to locale itself. Keep its in-memory fields mounted;
  // passwords and notes must not be persisted merely to survive a language switch.
  return <div key={['/checkout','/configure','/coaching','/account-leveling','/membership','/request','/contact','/admin/support','/admin','/account','/auth'].includes(pathname)?pathname:`${language}-${currency}`}>{children}</div>;
};

function ReturnHome() {
  useEffect(() => {
    window.location.reload();
  }, []);
  return null;
}

const preview = import.meta.env.MODE === "public-preview";

function PreviewNotice() {
  const {t} = useLocale();
  return <main className="container flex min-h-screen max-w-2xl flex-col justify-center gap-5">
    <a className="font-bold text-accent" href="/">ClutchVela</a>
    <h1 className="text-4xl font-bold">{t("experience.previewTitle")}</h1>
    <p>{t("experience.previewInfo")}</p>
    <a className="context-link self-start py-3" href="/#services">{t("productFlow.services")}</a>
  </main>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LocaleProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <NotificationProvider>
            <Seo />
            <CookieBanner />
            <RouteBoundary><Suspense fallback={<RouteLoading />}>
              <ScrollManager />
              <PageReveals />
              <LocaleBoundary>
                <Routes>
                  <Route path="/" element={<ReturnHome />} />
                  <Route path="/configure" element={<ConfigureRoute />} />
                  {!preview && <>
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                  </>}
                  <Route path="/account-leveling" element={<Leveling />} />
                  <Route path="/accounts/:slug?" element={<Accounts />} />
                  {!preview && <>
                    <Route path="/membership" element={<Membership />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/request" element={<Contact />} />
                  </>}
                  <Route path="/coaching" element={<Coaching />} /><Route path="/aim-training" element={<Navigate to="/coaching" replace/>} />
                  {!preview && <>
                    <Route path="/coaching-studio" element={<Coaching/>} />
                    <Route path="/team" element={<Team />} />
                    <Route path="/results" element={<CustomerResults />} />
                  </>}
                  <Route path="/protection" element={<Protection />} />
                  <Route path="/refund-policy" element={<Refund />} />
                  <Route path="/disclaimer" element={<Disclaimer />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  {!preview && <Route path="/become-a-booster" element={<BecomeBooster />} />}
                  <Route path="/coming-soon/:slug" element={<ComingSoon />} />
                  <Route path="/bundles/:id" element={<BundleDetail />} />
                  {!preview && <>
                    <Route path="/boosters/:id" element={<BoosterProfile />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route
                      path="/checkout/success/:id"
                      element={
                        <ProtectedRoute>
                          <CheckoutSuccess />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="/checkout/cancel" element={<CheckoutCancel />} />
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/orders/:id"
                      element={
                        <ProtectedRoute>
                          <OrderDetail />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/boosters"
                      element={
                        <ProtectedRoute requireBooster>
                          <Boosters />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute requireAdmin>
                          <Admin />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/support"
                      element={
                        <ProtectedRoute requireStaff>
                          <AdminSupport />
                        </ProtectedRoute>
                      }
                    />
                  </>}
                  <Route path="*" element={preview ? <PreviewNotice/> : <NotFound />} />
                </Routes>
              </LocaleBoundary>
            </Suspense></RouteBoundary>
            {!preview && <SupportChat />}
            </NotificationProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </LocaleProvider>
  </QueryClientProvider>
);

export default App;
