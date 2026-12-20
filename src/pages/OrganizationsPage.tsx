import type { DirectoryOrganization, OrgType } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  FolderOpen,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { CircularQuotaGauge } from '@/components/CircularQuotaGauge';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

type OrgTab = 'mine' | 'discover';

export function OrganizationsPage() {
  const { profile, memberships, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  // Default new students with zero memberships straight into Discover & Apply
  const [activeTab, setActiveTab] = useState<OrgTab>(() =>
    memberships.length === 0 ? 'discover' : 'mine'
  );
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | OrgType>('all');

  const [directory, setDirectory] = useState<DirectoryOrganization[]>([]);
  const [dirLoading, setDirLoading] = useState(true);
  const [dirError, setDirError] = useState<string | null>(null);

  const [applyTarget, setApplyTarget] = useState<DirectoryOrganization | null>(null);
  const [applyMessage, setApplyMessage] = useState('');
  const [applying, setApplying] = useState(false);

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    setDirError(null);
    try {
      const res = await api.listDirectory();
      setDirectory(res.organizations);
    } catch (err) {
      setDirError(err instanceof Error ? err.message : 'Could not load campus directory.');
    } finally {
      setDirLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    if (!applyTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setApplyTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyTarget]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshProfile(), loadDirectory()]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmitApplication = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyTarget || applying) return;
    setApplying(true);
    try {
      await api.applyToOrganization(applyTarget.id, applyMessage.trim() || undefined);
      notify(`Request sent to ${applyTarget.name}.`, 'success');
      setApplyTarget(null);
      setApplyMessage('');
      await loadDirectory();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not send request.', 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleCancelRequest = async (org: DirectoryOrganization) => {
    const ok = await confirm({
      title: `Cancel request to "${org.name}"?`,
      description: 'Your pending membership application will be withdrawn.',
      confirmLabel: 'Cancel request',
    });
    if (!ok) return;
    try {
      await api.cancelJoinRequest(org.id);
      notify('Join request cancelled.', 'success');
      await loadDirectory();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not cancel request.', 'error');
    }
  };

  const filteredMyOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memberships.filter((org) => {
      if (typeFilter !== 'all' && org.org_type !== typeFilter) return false;
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        (org.description || '').toLowerCase().includes(q)
      );
    });
  }, [memberships, searchQuery, typeFilter]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((org) => {
      if (typeFilter !== 'all' && org.org_type !== typeFilter) return false;
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        (org.description || '').toLowerCase().includes(q)
      );
    });
  }, [directory, searchQuery, typeFilter]);

  const activeListForCounts = activeTab === 'mine' ? memberships : directory;
  const deptCount = activeListForCounts.filter((m) => m.org_type === 'department').length;
  const clubCount = activeListForCounts.filter((m) => m.org_type === 'club').length;
  const pendingCount = directory.filter((d) => d.join_request?.status === 'pending').length;

  return (
    <AppShell>
      <div className="animate-fade-in space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200/90 pb-5 sm:flex-row sm:items-end dark:border-stone-800">
          <div>
            <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Organizations
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              {activeTab === 'mine'
                ? 'Open your club or department workspace to manage files and share links.'
                : 'Search campus clubs and departments and apply for member access.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300/90 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-orange-600 dark:hover:bg-orange-500"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform admin</span>
              </Link>
            )}
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'mine'
                  ? 'bg-stone-900 text-white dark:bg-orange-600'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>My workspaces ({memberships.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'discover'
                  ? 'bg-stone-900 text-white dark:bg-orange-600'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Discover &amp; join ({directory.length})</span>
              {pendingCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    activeTab === 'discover'
                      ? 'bg-orange-500 text-white dark:bg-stone-950/30'
                      : 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                  }`}
                >
                  {pendingCount} pending
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Helpful onboarding notice for brand-new students */}
        {memberships.length === 0 && activeTab === 'discover' && (
          <div className="rounded-2xl border border-orange-200/80 bg-orange-50/70 px-4 py-3.5 text-xs text-orange-950 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-200">
            <span className="font-semibold">New here?</span> Search any club or department below and
            click <span className="font-semibold">Apply to join</span>. Once an admin approves your
            request, it will appear under <span className="font-semibold">My workspaces</span>.
          </div>
        )}

        {/* Searchbar + Type Filter Toolbar */}
        {(activeTab === 'mine' ? memberships.length > 0 : directory.length > 0) && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                aria-label="Search organizations"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clubs, departments, or descriptions..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pr-9 pl-10 text-sm text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-orange-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-2 right-2.5 rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex self-start rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
              {(
                [
                  { id: 'all', label: `All (${activeListForCounts.length})` },
                  { id: 'department', label: `Departments (${deptCount})` },
                  { id: 'club', label: `Clubs (${clubCount})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTypeFilter(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    typeFilter === item.id
                      ? 'bg-stone-900 text-white dark:bg-orange-600'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: My Workspaces */}
        {activeTab === 'mine' &&
          (memberships.length === 0 ? (
            <EmptyStateBox
              variant="orgs"
              title="You haven’t joined a workspace yet"
              description="Browse campus clubs and departments to apply for access, or ask an admin to invite your email."
              primaryAction={{
                label: 'Browse clubs & departments',
                onClick: () => setActiveTab('discover'),
              }}
              secondaryAction={{
                label: refreshing ? 'Refreshing...' : 'Refresh',
                onClick: () => void handleRefresh(),
              }}
            />
          ) : filteredMyOrgs.length === 0 ? (
            <EmptyStateBox
              variant="search"
              title="No matching organizations"
              description="No club or department in your workspaces matches your search or filter."
              primaryAction={{
                label: 'Reset filters',
                onClick: () => {
                  setSearchQuery('');
                  setTypeFilter('all');
                },
              }}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMyOrgs.map((org, idx) => {
                const suspended = org.status === 'suspended';
                const staggerClass =
                  idx === 0
                    ? 'stagger-1'
                    : idx === 1
                      ? 'stagger-2'
                      : idx === 2
                        ? 'stagger-3'
                        : 'stagger-4';

                return (
                  <div
                    key={org.id}
                    className={`org-card-mesh card-lift animate-fade-in ${staggerClass} group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 p-5 shadow-2xs hover:border-orange-300/90 hover:shadow-md dark:border-stone-800 dark:hover:border-orange-800/70`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-orange-700 ring-1 ring-orange-200/70 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-900/50">
                            {org.org_type === 'department' ? (
                              <Building2 className="h-3.5 w-3.5" />
                            ) : (
                              <Users className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span>{org.org_type === 'department' ? 'Department' : 'Student Club'}</span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          {suspended && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                              <ShieldAlert className="h-3 w-3" />
                              Suspended
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              org.role === 'org_admin'
                                ? 'bg-orange-100/85 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                                : 'bg-white/90 text-stone-700 ring-1 ring-stone-200/90 dark:bg-stone-800/80 dark:text-stone-300 dark:ring-stone-700'
                            }`}
                          >
                            {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                          </span>
                        </div>
                      </div>

                      <Link to={`/orgs/${org.id}/dashboard`} className="mt-4 block">
                        <h2 className="ts-title text-lg tracking-tight text-stone-900 transition-colors group-hover:text-orange-700 dark:text-stone-50 dark:group-hover:text-orange-400">
                          {org.name}
                        </h2>
                        <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                          {org.description || `Shared workspace for ${org.name}.`}
                        </p>
                      </Link>

                      <div className="mt-4 flex items-center gap-3.5 border-y border-stone-900/6 bg-transparent py-3.5 dark:border-white/8">
                        <CircularQuotaGauge
                          usedBytes={org.storage_used_bytes}
                          quotaBytes={org.storage_quota_bytes}
                          size="sm"
                        />
                        <div className="tabular-nums min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                            Storage utilization
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {formatBytes(org.storage_used_bytes)}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            of {formatBytes(org.storage_quota_bytes)} cap
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-1 text-xs">
                      <Link
                        to={`/orgs/${org.id}/files`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200/90 bg-white/85 px-3 py-1.5 font-medium text-stone-700 transition-colors hover:border-stone-300 hover:bg-white dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Browse files</span>
                      </Link>
                      <Link
                        to={`/orgs/${org.id}/dashboard`}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-500"
                      >
                        <span>Open vault</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

        {/* TAB 2: Discover & Join Directory */}
        {activeTab === 'discover' &&
          (dirLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-52 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900"
                />
              ))}
            </div>
          ) : dirError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {dirError}
            </div>
          ) : directory.length === 0 ? (
            <EmptyStateBox
              variant="orgs"
              title="No clubs or departments yet"
              description="Once a platform administrator creates campus clubs or departments, they will appear here for students to join."
            />
          ) : filteredDirectory.length === 0 ? (
            <EmptyStateBox
              variant="search"
              title="No matching clubs or departments"
              description="Try another search term or switch between All, Departments, and Clubs."
              primaryAction={{
                label: 'Reset filters',
                onClick: () => {
                  setSearchQuery('');
                  setTypeFilter('all');
                },
              }}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDirectory.map((org, idx) => {
                const isMember = Boolean(org.membership_role) || profile?.is_platform_admin;
                const req = org.join_request;
                const isPending = !isMember && req?.status === 'pending';
                const isRejected = !isMember && req?.status === 'rejected';
                const suspended = org.status === 'suspended';
                const staggerClass =
                  idx === 0
                    ? 'stagger-1'
                    : idx === 1
                      ? 'stagger-2'
                      : idx === 2
                        ? 'stagger-3'
                        : 'stagger-4';

                return (
                  <div
                    key={org.id}
                    className={`org-card-mesh card-lift animate-fade-in ${staggerClass} flex flex-col justify-between rounded-2xl border border-stone-200/90 p-5 shadow-2xs hover:border-orange-300/90 hover:shadow-md dark:border-stone-800 dark:hover:border-orange-800/70`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-orange-700 ring-1 ring-orange-200/70 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-900/50">
                            {org.org_type === 'department' ? (
                              <Building2 className="h-3.5 w-3.5" />
                            ) : (
                              <Users className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span>{org.org_type === 'department' ? 'Department' : 'Student Club'}</span>
                        </span>

                        {isMember ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100/85 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800 dark:bg-orange-950/70 dark:text-orange-300">
                            <CheckCircle2 className="h-3 w-3" />
                            {org.membership_role === 'org_admin' ? 'Org Admin' : 'Joined'}
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            <Clock className="h-3 w-3" />
                            Pending
                          </span>
                        ) : isRejected ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <XCircle className="h-3 w-3" />
                            Declined
                          </span>
                        ) : suspended ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                            <ShieldAlert className="h-3 w-3" />
                            Suspended
                          </span>
                        ) : null}
                      </div>

                      <h2 className="ts-title mt-4 text-lg tracking-tight text-stone-900 dark:text-stone-50">
                        {org.name}
                      </h2>
                      <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                        {org.description || `Campus workspace for ${org.name}.`}
                      </p>

                      {isRejected && req?.review_note && (
                        <div className="mt-3 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                          <span className="font-semibold">Admin note:</span> {req.review_note}
                        </div>
                      )}

                      <div className="tabular-nums mt-4 flex items-center justify-between border-y border-stone-900/6 py-2.5 text-xs text-stone-500 dark:border-white/8 dark:text-stone-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                          <span>
                            {org.member_count} {org.member_count === 1 ? 'member' : 'members'}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-stone-400">{org.slug}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 pt-1 text-xs">
                      {isMember ? (
                        <Link
                          to={`/orgs/${org.id}/dashboard`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 font-semibold text-white transition-colors hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-500"
                        >
                          <span>Open workspace</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : isPending ? (
                        <button
                          type="button"
                          onClick={() => void handleCancelRequest(org)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white/85 px-3.5 py-2 font-medium text-stone-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel request</span>
                        </button>
                      ) : suspended ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2 font-medium text-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-500"
                        >
                          <span>Unavailable</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setApplyTarget(org);
                            setApplyMessage('');
                          }}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 font-semibold text-white shadow-xs transition-colors hover:bg-orange-700 dark:bg-orange-600 dark:hover:bg-orange-500"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{isRejected ? 'Reapply to join' : 'Apply to join'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
      </div>

      {/* Apply to Join Modal */}
      {applyTarget && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setApplyTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-org-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitApplication}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="apply-org-title"
                  className="ts-title text-base text-stone-900 dark:text-stone-100"
                >
                  Apply to {applyTarget.name}
                </h3>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  An organization administrator will review your request and grant access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="apply-message"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Short note for the admin (optional)
              </label>
              <textarea
                id="apply-message"
                rows={3}
                maxLength={500}
                autoFocus
                value={applyMessage}
                onChange={(e) => setApplyMessage(e.target.value)}
                placeholder="e.g. 2nd year CSE student, joining the robotics hardware team."
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:focus:border-orange-500"
              />
              <div className="tabular-nums mt-1 text-right text-[11px] text-stone-400">
                {applyMessage.length}/500
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={applying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{applying ? 'Sending...' : 'Send request'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
