import { bytesToGB, bytesToMB } from '@shared/validation';
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronsUpDown,
  FolderOpen,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

function getInitials(name?: string | null, email?: string | null) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const { profile, memberships, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(true);
  const [scrollState, setScrollState] = useState({ top: false, bottom: false });
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('campusdrive-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const updateScrollIndicators = () => {
    const el = navScrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight > 6;
    setScrollState((prev) =>
      prev.top === top && prev.bottom === bottom ? prev : { top, bottom }
    );
  };

  useEffect(() => {
    updateScrollIndicators();
    window.addEventListener('resize', updateScrollIndicators);
    return () => window.removeEventListener('resize', updateScrollIndicators);
  }, [memberships.length, workspacesOpen, collapsed, orgId]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSwitcherOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('campusdrive-sidebar-collapsed', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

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

  const renderSidebar = (isMobile = false) => {
    const compact = collapsed && !isMobile;

    return (
      <div className="flex h-full max-h-dvh flex-col overflow-hidden bg-white px-3 py-3 dark:bg-stone-950">
        {/* Pinned Top Section: Brand + Switcher */}
        <div className="shrink-0 space-y-3 pb-3">
          {/* Brand + Desktop Collapse Toggle */}
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between px-1.5'}`}>
            <Link
              to="/"
              title="Campus Drive Home"
              className="flex items-center"
            >
              <BrandLogo
                variant={compact ? 'mark' : 'full'}
                size="sm"
              />
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              !compact && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-900 dark:hover:text-stone-200"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {compact && !isMobile && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 dark:border-stone-800 dark:text-stone-400 dark:hover:bg-stone-900"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {/* Interactive Workspace Switcher */}
          {!compact && memberships.length > 0 && (
            <div ref={switcherRef} className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                aria-expanded={switcherOpen}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200/90 bg-stone-50/80 px-3 py-2 text-left transition-colors hover:border-orange-300 hover:bg-orange-50/40 dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-orange-800"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {activeOrg ? activeOrg.name : 'Switch workspace'}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                    {activeOrg
                      ? `${bytesToMB(activeOrg.storage_used_bytes)} / ${bytesToGB(activeOrg.storage_quota_bytes)} GB`
                      : `${memberships.length} ${memberships.length === 1 ? 'organization' : 'organizations'}`}
                  </div>
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              </button>

              {switcherOpen && (
                <div className="animate-popover-in absolute right-0 left-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg dark:border-stone-800 dark:bg-stone-900">
                  <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                    Your workspaces
                  </div>
                  {memberships.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setMobileOpen(false);
                        navigate(`/orgs/${m.id}/dashboard`);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        m.id === activeOrg?.id
                          ? 'bg-orange-50 font-semibold text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                          : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
                      }`}
                    >
                      <span className="truncate">{m.name}</span>
                      <span className="tabular-nums shrink-0 font-mono text-[10px] text-stone-400">
                        {bytesToGB(m.storage_quota_bytes)}G
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Middle Navigation Region with Top/Bottom Scroll Glow Indicators */}
        <div className="relative min-h-0 flex-1">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-white via-white/85 to-transparent transition-opacity duration-200 dark:from-stone-950 dark:via-stone-950/85 ${
              !isMobile && scrollState.top ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            ref={isMobile ? undefined : navScrollRef}
            onScroll={isMobile ? undefined : updateScrollIndicators}
            className="h-full space-y-3 overflow-y-auto overscroll-contain pr-0.5 pb-4"
          >
            {/* Active Organization Quota Pill */}
          {!compact && activeOrg && (
            <Link
              to={`/orgs/${activeOrg.id}/analytics`}
              className="block rounded-xl border border-stone-200/80 bg-stone-50/60 px-3 py-2.5 transition-colors hover:border-orange-300 dark:border-stone-800 dark:bg-stone-900/50 dark:hover:border-orange-800"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-stone-600 dark:text-stone-400">
                  {activeOrg.role === 'org_admin' ? 'Org Admin' : 'Member'}
                </span>
                <span className="tabular-nums font-mono font-medium text-stone-700 dark:text-stone-300">
                  {usagePct}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                <div
                  className={`progress-gpu h-full w-full rounded-full ${
                    usagePct >= 90
                      ? 'bg-rose-600'
                      : usagePct >= 75
                        ? 'bg-amber-500'
                        : 'bg-orange-600 dark:bg-orange-500'
                  }`}
                  style={{
                    transform: `scaleX(${Math.max(activeOrg.storage_used_bytes > 0 ? 3 : 0, usagePct) / 100})`,
                  }}
                />
              </div>
            </Link>
          )}

          {/* Org-Scoped Navigation */}
          {navItems.length > 0 && (
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={compact ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                        compact ? 'justify-center' : ''
                      } ${
                        isActive
                          ? 'bg-orange-50 text-orange-800 shadow-2xs dark:bg-orange-950/60 dark:text-orange-300'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-900 dark:hover:text-stone-100'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!compact && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          )}

          {/* Global Navigation + Interactive Workspace Quick-List */}
          <div className="space-y-1 border-t border-stone-200 pt-3 dark:border-stone-800">
            <NavLink
              to="/orgs"
              end
              title={compact ? 'Organizations' : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  compact ? 'justify-center' : ''
                } ${
                  isActive
                    ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-900 dark:hover:text-stone-100'
                }`
              }
            >
              <Building2 className="h-4 w-4 shrink-0" />
              {!compact && <span>Organizations</span>}
            </NavLink>

            {profile?.is_platform_admin && (
              <NavLink
                to="/admin"
                title={compact ? 'Platform admin' : undefined}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                    compact ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-900 dark:hover:text-stone-100'
                  }`
                }
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {!compact && <span>Platform admin</span>}
              </NavLink>
            )}
          </div>

          {/* Expandable Workspaces Tree */}
          {!compact && memberships.length > 0 && (
            <div className="border-t border-stone-200 pt-3 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setWorkspacesOpen((v) => !v)}
                aria-expanded={workspacesOpen}
                className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold tracking-wider text-stone-400 uppercase transition-colors hover:text-stone-700 dark:hover:text-stone-200"
              >
                <span>Workspaces ({memberships.length})</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    workspacesOpen ? 'rotate-0' : '-rotate-90'
                  }`}
                />
              </button>

              {workspacesOpen && (
                <div className="mt-1.5 space-y-0.5">
                  {memberships.map((m) => {
                    const isCurrent = m.id === activeOrg?.id;
                    return (
                      <Link
                        key={m.id}
                        to={`/orgs/${m.id}/dashboard`}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                          isCurrent
                            ? 'bg-stone-100 font-semibold text-stone-900 dark:bg-stone-900 dark:text-stone-100'
                            : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-900/70 dark:hover:text-stone-100'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              m.status === 'suspended'
                                ? 'bg-rose-500'
                                : isCurrent
                                  ? 'bg-orange-600'
                                  : 'bg-stone-300 dark:bg-stone-600'
                            }`}
                          />
                          <span className="truncate">{m.name}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-9 items-end justify-center bg-gradient-to-t from-white via-white/90 to-transparent pb-0.5 transition-opacity duration-200 dark:from-stone-950 dark:via-stone-950/90 ${
              !isMobile && scrollState.bottom ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <ChevronDown className="h-3.5 w-3.5 text-orange-500/80" />
          </div>
        </div>

        {/* Pinned User Profile Card + Theme / Logout Controls */}
        <div className="shrink-0 space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
          {!compact ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-stone-50 p-2 dark:bg-stone-900/80">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-xs font-bold text-white dark:bg-orange-600">
                {getInitials(profile?.full_name, profile?.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                  {profile?.full_name || 'Signed in'}
                </div>
                <div className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                  {profile?.email}
                </div>
              </div>
            </div>
          ) : (
            <div
              title={`${profile?.full_name || ''} (${profile?.email || ''})`}
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-xs font-bold text-white dark:bg-orange-600"
            >
              {getInitials(profile?.full_name, profile?.email)}
            </div>
          )}

          <div className={`flex gap-1.5 ${compact ? 'flex-col items-center' : 'items-center'}`}>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 ${
                compact ? 'h-8 w-8 px-0' : 'flex-1'
              }`}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {!compact && <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className={`flex items-center justify-center rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs text-stone-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 ${
                compact ? 'h-8 w-8 px-0' : ''
              }`}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F5F4F0] text-stone-900 dark:bg-[#0D0C0B] dark:text-stone-100">
      <aside
        className={`hidden shrink-0 border-r border-stone-200/90 transition-[width] duration-200 ease-out lg:block dark:border-stone-800 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-dvh overflow-hidden">{renderSidebar(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="animate-backdrop-in fixed inset-0 bg-stone-950/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-drawer-in relative z-50 h-dvh w-64 overflow-hidden border-r border-stone-200 dark:border-stone-800">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-stone-200/90 bg-white/95 px-4 backdrop-blur-xs lg:hidden dark:border-stone-800 dark:bg-stone-950/95">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="ts-title text-sm">{activeOrg ? activeOrg.name : 'CampusDrive'}</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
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
