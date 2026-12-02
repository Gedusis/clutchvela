import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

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
  const { user, loading, isAdmin, isBooster, isSupport, isOwner } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background" aria-label={t("protectedRoute.loading")}>
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />;
  if (requireAdmin && !(isAdmin || isOwner)) return <Navigate to="/dashboard" replace />;
  if (requireBooster && !(isBooster || isAdmin)) return <Navigate to="/dashboard" replace />;
  if (requireStaff && !(isAdmin || isOwner || isSupport))
    return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};
