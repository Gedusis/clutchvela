import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { LocaleProvider, useLocale } from "@/i18n/LocaleContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Checkout from "./pages/Checkout.tsx";
import OrderDetail from "./pages/OrderDetail.tsx";
import Admin from "./pages/Admin.tsx";
import Membership from "./pages/Membership.tsx";
import About from "./pages/About.tsx";
import Contact from "./pages/Contact.tsx";
import AimTraining from "./pages/AimTraining";
import Refund from "./pages/Refund.tsx";
import Protection from "./pages/Protection.tsx";
import Disclaimer from "./pages/Disclaimer.tsx";
import Privacy from "./pages/Privacy.tsx";
import Terms from "./pages/Terms.tsx";
import BecomeBooster from "./pages/BecomeBooster.tsx";
import ComingSoon from "./pages/ComingSoon.tsx";
import BundleDetail from "./pages/BundleDetail.tsx";
import NotFound from "./pages/NotFound.tsx";
import Boosters from "./pages/Boosters.tsx";
import BoosterProfile from "./pages/BoosterProfile.tsx";
import CheckoutSuccess from "./pages/CheckoutSuccess.tsx";
import AdminSupport from "./pages/AdminSupport.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import CheckoutCancel from "./pages/CheckoutCancel.tsx";
import { SupportChat } from "@/components/SupportChat";
import { CookieBanner } from "@/components/CookieBanner";
import { Seo } from "@/components/Seo";

const queryClient = new QueryClient();

/** Scrolls to `#hash` after each navigation, otherwise to top. */
const ScrollManager = () => {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      // Wait one frame so target section is rendered before scrolling.
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: y, behavior: "smooth" });
        }
        else window.scrollTo({ top: 0, behavior: "smooth" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, search, hash]);
  return null;
};

/** Re-mounts the routed tree whenever language or currency changes,
 *  so any non-reactive helpers like formatEUR() recompute their output. */
const LocaleBoundary = ({ children }: { children: React.ReactNode }) => {
  const { language, currency } = useLocale();
  return <div key={`${language}-${currency}`}>{children}</div>;
};

function ReturnHome() {
  useEffect(() => { window.location.reload(); }, []);
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LocaleProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <ScrollManager />
          <Seo />
          <LocaleBoundary>
          <Routes>
            <Route path="/" element={<ReturnHome />} />
            <Route path="/configure" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/membership" element={<Membership />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} /><Route path="/request" element={<Contact />} />
            <Route path="/aim-training" element={<AimTraining />} />
            <Route path="/protection" element={<Protection />} />
            <Route path="/refund-policy" element={<Refund />} />
            <Route path="/disclaimer" element={<Disclaimer />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/become-a-booster" element={<BecomeBooster />} />
            <Route path="/coming-soon/:slug" element={<ComingSoon />} />
            <Route path="/bundles/:id" element={<BundleDetail />} />
            <Route path="/boosters/:id" element={<BoosterProfile />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/checkout/success/:id" element={<ProtectedRoute><CheckoutSuccess /></ProtectedRoute>} />
            <Route path="/checkout/cancel" element={<CheckoutCancel />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/orders/:id" element={<ProtectedRoute><OrderDetail /></ProtectedRoute>} />
            <Route path="/boosters" element={<ProtectedRoute requireBooster><Boosters /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
            <Route path="/admin/support" element={<ProtectedRoute requireStaff><AdminSupport /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </LocaleBoundary>
          <SupportChat />
          <CookieBanner />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </LocaleProvider>
  </QueryClientProvider>
);

export default App;
