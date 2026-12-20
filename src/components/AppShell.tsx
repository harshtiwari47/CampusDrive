import { bytesToGB, bytesToMB } from '@shared/validation';
import {
  BarChart3,
  Building2,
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
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function AppShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const { profile, memberships, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const usagePct = activeOrg
    ? Math.min(100, Math.round((activeOrg.storage_used_bytes / activeOrg.storage_quota_bytes) * 100))
    : 0;

  const navItems = activeOrg
    ? [
        {
          to: `/orgs/${activeOrg.id}/dashboard`,
          label: 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          to: `/orgs/${activeOrg.id}/files`,
          label: 'File Explorer',
          icon: FolderOpen,
        },
        {
          to: `/orgs/${activeOrg.id}/shares`,
          label: 'Shared Links',
          icon: Link2,
        },
        {
          to: `/orgs/${activeOrg.id}/members`,
          label: 'Members',
          icon: Users,
        },
        {
          to: `/orgs/${activeOrg.id}/analytics`,
          label: 'Storage Analytics',
          icon: BarChart3,
        },
      ]
    : [];

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-4 dark:bg-slate-900">
      <div className="space-y-5">
        {/* Brand */}
        <div className="flex items-center justify-between px-2">
          <Link to="/orgs" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Cloud className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                CampusDrive
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ABES Cloud Vault
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Organization Indicator */}
        {activeOrg && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {activeOrg.name}
              </span>
              <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {activeOrg.role === 'org_admin' ? 'Admin' : 'Member'}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  usagePct >= 90 ? 'bg-rose-500' : usagePct >= 75 ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{bytesToMB(activeOrg.storage_used_bytes)} MB</span>
              <span>{bytesToGB(activeOrg.storage_quota_bytes)} GB</span>
            </div>
          </div>
        )}

        {/* Primary Org Nav */}
        {navItems.length > 0 && (
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}

        {/* Workspace & Platform Links */}
        <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="mb-1.5 px-2.5 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
            Platform
          </div>
          <NavLink
            to="/orgs"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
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
                `mt-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Platform Admin</span>
            </NavLink>
          )}
        </div>
      </div>

      {/* Footer user + theme */}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="px-2">
          <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
            {profile?.full_name || 'Authenticated User'}
          </div>
          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {profile?.email}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur-sm lg:hidden dark:border-slate-800 dark:bg-slate-900/85">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold">
            {activeOrg ? activeOrg.name : 'CampusDrive'}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
