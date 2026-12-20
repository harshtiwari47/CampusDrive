import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BrandSplashLoader } from '@/components/BrandAssets';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { FeedbackProvider } from '@/components/ToastAndConfirm';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AuthPage } from '@/pages/AuthPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { FileDetailsPage } from '@/pages/FileDetailsPage';
import { FileExplorerPage } from '@/pages/FileExplorerPage';
import { LandingPage } from '@/pages/LandingPage';
import { MembersPage } from '@/pages/MembersPage';
import { OrganizationsPage } from '@/pages/OrganizationsPage';
import { PlatformAdminPage } from '@/pages/PlatformAdminPage';
import { PublicSharePage } from '@/pages/PublicSharePage';
import { SharedLinksPage } from '@/pages/SharedLinksPage';
import { VersionHistoryPage } from '@/pages/VersionHistoryPage';

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      return sessionStorage.getItem('campusdrive-splashed') !== '1';
    } catch {
      return false;
    }
  });
  const [splashExiting, setSplashExiting] = useState(false);

  useEffect(() => {
    if (!showSplash) return;
    try {
      sessionStorage.setItem('campusdrive-splashed', '1');
    } catch {
      // ignore storage errors
    }
    const tExit = window.setTimeout(() => setSplashExiting(true), 650);
    const tHide = window.setTimeout(() => setShowSplash(false), 1020);
    return () => {
      window.clearTimeout(tExit);
      window.clearTimeout(tHide);
    };
  }, [showSplash]);

  return (
    <ThemeProvider>
      <FeedbackProvider>
        <AuthProvider>
          {showSplash && (
            <BrandSplashLoader label="Loading Campus Drive..." exiting={splashExiting} />
          )}
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/share/:token" element={<PublicSharePage />} />

              <Route
                path="/orgs"
                element={
                  <ProtectedRoute>
                    <OrganizationsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/orgs/:orgId/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/files"
                element={
                  <ProtectedRoute>
                    <FileExplorerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/files/folder/:folderId"
                element={
                  <ProtectedRoute>
                    <FileExplorerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/files/:fileId"
                element={
                  <ProtectedRoute>
                    <FileDetailsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/files/:fileId/versions"
                element={
                  <ProtectedRoute>
                    <VersionHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/shares"
                element={
                  <ProtectedRoute>
                    <SharedLinksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/members"
                element={
                  <ProtectedRoute>
                    <MembersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orgs/:orgId/analytics"
                element={
                  <ProtectedRoute>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute requirePlatformAdmin>
                    <PlatformAdminPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}

export default App;
