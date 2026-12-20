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
        { to: `/orgs/${activeOrg.id}/dashboard`, label: 'Overview', icon: LayoutDashboard },
        { to: `/orgs/${activeOrg.id}/files`, label: 'Files', icon: FolderOpen },
        { to: `/orgs/${activeOrg.id}/shares`, label: 'Shared links', icon: Link2 },
        { to: `/orgs/${activeOrg.id}/members`, label: 'Members', icon: Users },
        { to: `/orgs/${activeOrg.id}/analytics`, label: 'Analytics', icon: BarChart3 },
      ]
    : [];

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-5 dark:bg-zinc-900">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link to="/orgs" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
              <Cloud className="h-4 w-4" />
            </div>
            <span className="ts-title text-sm text-zinc-900 dark:text-zinc-100">CampusDrive</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-200/60 lg:hidden dark:hover:bg-zinc-800"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeOrg && (
          <div className="px-2">
            <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {activeOrg.name}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {activeOrg.role === 'org_admin' ? 'Org Admin' : 'Member'}
            </div>
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className={`h-full transition-[width] ${
                  usagePct >= 90
                    ? 'bg-rose-600'
                    : usagePct >= 75
                      ? 'bg-amber-500'
                      : 'bg-blue-600 dark:bg-blue-500'
                }`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
            <div className="tabular-nums mt-1.5 flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>{bytesToMB(activeOrg.storage_used_bytes)} MB</span>
              <span>{bytesToGB(activeOrg.storage_quota_bytes)} GB</span>
            </div>
          </div>
        )}

        {navItems.length > 0 && (
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 opacity-75" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}

        <div className="space-y-0.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <NavLink
            to="/orgs"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
              }`
            }
          >
            <Building2 className="h-4 w-4 shrink-0 opacity-75" />
            <span>Organizations</span>
          </NavLink>

          {profile?.is_platform_admin && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0 opacity-75" />
              <span>Platform admin</span>
            </NavLink>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <div className="px-2">
          <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
            {profile?.full_name || 'Signed in'}
          </div>
          <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {profile?.email}
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-zinc-50/70 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <aside className="hidden w-56 shrink-0 border-r border-zinc-200 lg:block dark:border-zinc-800">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-60 border-r border-zinc-200 dark:border-zinc-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-xs lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="ts-title text-sm">{activeOrg ? activeOrg.name : 'CampusDrive'}</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
