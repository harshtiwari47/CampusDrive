import {
  BarChart3,
  Building2,
  ChevronRight,
  Cloud,
  FolderOpen,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { CircularQuotaGauge } from '@/components/VisualAssets';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function AppShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const { profile, memberships, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeOrg = memberships.find((m) => m.id === orgId) || null;

  const orgNavItems = activeOrg
    ? [
        { to: `/orgs/${activeOrg.id}/dashboard`, label: 'Overview', icon: LayoutDashboard },
        { to: `/orgs/${activeOrg.id}/files`, label: 'Files', icon: FolderOpen },
        { to: `/orgs/${activeOrg.id}/shares`, label: 'Shared links', icon: Link2 },
        { to: `/orgs/${activeOrg.id}/members`, label: 'Members', icon: Users },
        { to: `/orgs/${activeOrg.id}/analytics`, label: 'Analytics', icon: BarChart3 },
      ]
    : [];

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F0] text-stone-900 dark:bg-[#0D0C0B] dark:text-stone-100">
      {/* Unified Responsive Top Navigation Header (Replaces empty desktop sidebar) */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md dark:border-stone-800 dark:bg-[#141210]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Context Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 lg:hidden dark:text-stone-300 dark:hover:bg-stone-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/orgs" className="flex shrink-0 items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-orange-600">
                <Cloud className="h-4 w-4" />
              </div>
              <span className="ts-title text-sm font-bold tracking-tight text-stone-900 dark:text-stone-50">
                CampusDrive
              </span>
            </Link>

            {activeOrg && (
              <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-300 dark:text-stone-600" />
                <Link
                  to={`/orgs/${activeOrg.id}/dashboard`}
                  className="max-w-[180px] truncate rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-200/70 dark:bg-stone-800/80 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {activeOrg.name}
                </Link>
              </div>
            )}
          </div>

          {/* Center: Horizontal Navigation Tabs (Desktop) */}
          <nav
            aria-label="Workspace navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {activeOrg ? (
              <>
                {orgNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-stone-900 text-white dark:bg-orange-600 dark:text-white'
                            : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                        }`
                      }
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
                <span className="mx-1 h-4 w-px bg-stone-200 dark:bg-stone-800" />
                <NavLink
                  to="/orgs"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                        : 'text-stone-500 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                    }`
                  }
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>All Vaults</span>
                </NavLink>
              </>
            ) : (
              <>
                <NavLink
                  to="/orgs"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-stone-900 text-white dark:bg-orange-600 dark:text-white'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                    }`
                  }
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Organizations</span>
                </NavLink>
                {profile?.is_platform_admin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-stone-900 text-white dark:bg-orange-600 dark:text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                      }`
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Platform admin</span>
                  </NavLink>
                )}
              </>
            )}
          </nav>

          {/* Right: Live Quota Mini Ring + Theme + User Pill */}
          <div className="flex shrink-0 items-center gap-2">
            {activeOrg && (
              <Link
                to={`/orgs/${activeOrg.id}/analytics`}
                className="hidden items-center gap-2 rounded-full border border-stone-200 bg-stone-50/80 py-0.5 pr-2.5 pl-1 text-[11px] font-medium text-stone-700 transition-colors hover:bg-stone-100 xl:inline-flex dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                title="View storage analytics"
              >
                <CircularQuotaGauge
                  usedBytes={activeOrg.storage_used_bytes}
                  quotaBytes={activeOrg.storage_quota_bytes}
                  size={26}
                  strokeWidth={2.5}
                />
                <span>Quota</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-stone-200/90 bg-white py-1 pr-1.5 pl-3 sm:inline-flex dark:border-stone-800 dark:bg-stone-900">
              <div className="max-w-[140px] truncate text-xs font-medium text-stone-700 dark:text-stone-200">
                {profile?.full_name || profile?.email || 'Member'}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile-Only Slide-Out Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 flex w-72 flex-col justify-between border-r border-stone-200 bg-white px-4 py-5 dark:border-stone-800 dark:bg-[#141210]">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Link
                  to="/orgs"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-orange-600">
                    <Cloud className="h-4 w-4" />
                  </div>
                  <span className="ts-title text-sm">CampusDrive</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {activeOrg && (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-900">
                  <div className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {activeOrg.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                    {activeOrg.role === 'org_admin' ? 'Org Admin' : 'Member'}
                  </div>
                </div>
              )}

              <nav className="space-y-1">
                {orgNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                            : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}

                <NavLink
                  to="/orgs"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                        : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
                    }`
                  }
                >
                  <Building2 className="h-4 w-4 shrink-0" />
                  <span>Organizations</span>
                </NavLink>

                {profile?.is_platform_admin && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                          : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
                      }`
                    }
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Platform admin</span>
                  </NavLink>
                )}
              </nav>
            </div>

            <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
              <div className="px-1">
                <div className="truncate text-xs font-medium text-stone-900 dark:text-stone-100">
                  {profile?.full_name || 'Signed in'}
                </div>
                <div className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                  {profile?.email}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
