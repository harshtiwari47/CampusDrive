import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { BrandSplashLoader } from '@/components/BrandAssets';
import { useAuth } from '@/contexts/AuthContext';

export function ProtectedRoute({
  children,
  requirePlatformAdmin = false,
}: {
  children: ReactNode;
  requirePlatformAdmin?: boolean;
}) {
  const { session, profile, loading, configured } = useAuth();
  const location = useLocation();

  if (!configured) {
    return <Navigate to="/auth" replace />;
  }

  if (loading) {
    return <BrandSplashLoader label="Verifying your session..." />;
  }

  if (!session) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (requirePlatformAdmin && !profile?.is_platform_admin) {
    return <Navigate to="/orgs" replace />;
  }

  return <>{children}</>;
}
