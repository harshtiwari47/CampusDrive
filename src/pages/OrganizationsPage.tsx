import type { OrgType } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  ArrowRight,
  Building2,
  FolderOpen,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { CircularQuotaGauge } from '@/components/CircularQuotaGauge';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useAuth } from '@/contexts/AuthContext';

export function OrganizationsPage() {
  const { profile, memberships, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | OrgType>('all');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredOrgs = useMemo(() => {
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

  const deptCount = memberships.filter((m) => m.org_type === 'department').length;
  const clubCount = memberships.filter((m) => m.org_type === 'club').length;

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
              Choose a club or department workspace to manage files, storage quotas, and share links.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300/90 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-orange-600 dark:hover:bg-orange-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform admin</span>
              </Link>
            )}
          </div>
        </div>

        {/* Searchbar + Type Filter Toolbar */}
        {memberships.length > 0 && (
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
                  { id: 'all', label: `All (${memberships.length})` },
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

        {/* Empty / Filtered / Cards Grid */}
        {memberships.length === 0 ? (
          <EmptyStateBox
            variant="orgs"
            title="No organization memberships yet"
            description={`Ask your organization or platform administrator to add ${profile?.email || 'your account'} to a club or department, then click Refresh above.`}
            primaryAction={{
              label: refreshing ? 'Refreshing...' : 'Refresh memberships',
              onClick: () => void handleRefresh(),
            }}
          />
        ) : filteredOrgs.length === 0 ? (
          <EmptyStateBox
            variant="search"
            title="No matching organizations"
            description="No club or department matches your search query or type filter."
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
            {filteredOrgs.map((org, idx) => {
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
                    {/* Top row: Type + Role */}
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

                    {/* Organization Name & Purpose */}
                    <Link to={`/orgs/${org.id}/dashboard`} className="mt-4 block">
                      <h2 className="ts-title text-lg tracking-tight text-stone-900 transition-colors group-hover:text-orange-700 dark:text-stone-50 dark:group-hover:text-orange-400">
                        {org.name}
                      </h2>
                      <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                        {org.description || `Tenant-isolated storage vault for ${org.name}.`}
                      </p>
                    </Link>

                    {/* Transparent Middle Storage Row — sits seamlessly over the mesh gradient */}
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

                  {/* Card Footer Pills */}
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
        )}
      </div>
    </AppShell>
  );
}
