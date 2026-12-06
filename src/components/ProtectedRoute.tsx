import { Navigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import {StatePanel} from './StatePanel';
import {Button} from './ui/button';

export const ProtectedRoute = ({
  children,
  requireAdmin = false,
  requireBooster = false,
  requireStaff = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireBooster?: boolean;
  requireStaff?: boolean;
}) => {
  const { t } = useLocale();
  const { user, loading, isAdmin, isBooster, isSupport, isOwner, rolesError,retryRoles } = useAuth();
  const location = useLocation();

  if (loading && (!user || requireAdmin || requireBooster || requireStaff)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background" aria-label={t("protectedRoute.loading")}>
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />;
  if(rolesError&&(requireAdmin||requireBooster||requireStaff))return <main id="main-content" className="container max-w-2xl py-20"><h1 className="mb-6 text-3xl font-bold">{t('polish.failed')}</h1><StatePanel error body={t('experience.loadError')}><Button onClick={retryRoles}>{t('common.tryAgain')}</Button><Button asChild variant="outline"><Link to="/dashboard">{t('nav.dashboard')}</Link></Button></StatePanel></main>;
  if (requireAdmin && !(isAdmin || isOwner)) return <Navigate to="/dashboard" replace />;
  if (requireBooster && !(isBooster || isAdmin || isOwner)) return <Navigate to="/dashboard" replace />;
  if (requireStaff && !(isAdmin || isOwner || isSupport))
    return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};
