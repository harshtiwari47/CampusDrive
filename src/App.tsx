import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CloudSyncSpinner } from '@/components/BrandAssets';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { FeedbackProvider } from '@/components/ToastAndConfirm';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { LandingPage } from '@/pages/LandingPage';

// Lazy-load secondary routes so the public landing page ships minimal JS
const AuthPage = lazy(() => import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const PublicSharePage = lazy(() =>
  import('@/pages/PublicSharePage').then((m) => ({ default: m.PublicSharePage }))
);
const OrganizationsPage = lazy(() =>
  import('@/pages/OrganizationsPage').then((m) => ({ default: m.OrganizationsPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const FileExplorerPage = lazy(() =>
  import('@/pages/FileExplorerPage').then((m) => ({ default: m.FileExplorerPage }))
);
const FileDetailsPage = lazy(() =>
  import('@/pages/FileDetailsPage').then((m) => ({ default: m.FileDetailsPage }))
);
const VersionHistoryPage = lazy(() =>
  import('@/pages/VersionHistoryPage').then((m) => ({ default: m.VersionHistoryPage }))
);
const SharedLinksPage = lazy(() =>
  import('@/pages/SharedLinksPage').then((m) => ({ default: m.SharedLinksPage }))
);
const MembersPage = lazy(() =>
  import('@/pages/MembersPage').then((m) => ({ default: m.MembersPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const PlatformAdminPage = lazy(() =>
  import('@/pages/PlatformAdminPage').then((m) => ({ default: m.PlatformAdminPage }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#F5F4F0] dark:bg-[#0D0C0B]"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium text-stone-500 dark:text-stone-400">
        <CloudSyncSpinner size={18} />
        <span>Loading...</span>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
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
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}

export default App;
