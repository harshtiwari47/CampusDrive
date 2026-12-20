import { bytesToGB, bytesToMB } from '@shared/validation';
import { ArrowUpRight, Building2, RefreshCw, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useAuth } from '@/contexts/AuthContext';

const CARD_LIGHTING = [
  'radial-gradient(circle at 18% 8%, rgba(217, 83, 30, 0.58) 0%, rgba(124, 45, 18, 0.25) 38%, rgba(20, 18, 16, 1) 76%)',
  'radial-gradient(circle at 18% 8%, rgba(180, 110, 32, 0.50) 0%, rgba(113, 63, 18, 0.24) 38%, rgba(20, 18, 16, 1) 76%)',
  'radial-gradient(circle at 18% 8%, rgba(30, 115, 92, 0.48) 0%, rgba(17, 72, 58, 0.22) 38%, rgba(20, 18, 16, 1) 76%)',
  'radial-gradient(circle at 18% 8%, rgba(168, 72, 48, 0.50) 0%, rgba(88, 36, 26, 0.24) 38%, rgba(20, 18, 16, 1) 76%)',
];

export function OrganizationsPage() {
  const { profile, memberships, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AppShell>
      <div className="animate-fade-in space-y-8">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200/90 pb-5 sm:flex-row sm:items-end dark:border-stone-800">
          <div>
            <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Organizations
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Select a club or department workspace to inspect quotas, files, and share permissions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/90 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-orange-600 dark:hover:bg-orange-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform admin</span>
              </Link>
            )}
          </div>
        </div>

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
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {memberships.map((org, idx) => {
              const pct = Math.min(
                100,
                Math.round((org.storage_used_bytes / org.storage_quota_bytes) * 100)
              );
              const usedMB = bytesToMB(org.storage_used_bytes);
              const quotaGB = bytesToGB(org.storage_quota_bytes);
              const suspended = org.status === 'suspended';
              const activeSegments = pct > 0 ? Math.max(1, Math.round((pct / 100) * 6)) : 0;

              return (
                <Link
                  key={org.id}
                  to={`/orgs/${org.id}/dashboard`}
                  style={{ background: CARD_LIGHTING[idx % CARD_LIGHTING.length] }}
                  className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-sm transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-white/25 hover:shadow-xl"
                >
                  {/* Top Bar: Circular emblem + tag capsule + corner arrow button */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs">
                        {org.org_type === 'department' ? (
                          <Building2 className="h-4 w-4" />
                        ) : (
                          <Users className="h-4 w-4" />
                        )}
                      </div>
                      <span className="truncate text-xs font-medium text-white/90">
                        {org.org_type === 'department' ? 'Department' : 'Student Club'}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-xs">
                        {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white/85 transition-colors group-hover:border-white/40 group-hover:bg-white/15"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>

                  {/* Hero Storage Stat & Identity */}
                  <div className="my-5">
                    <div className="tabular-nums flex items-baseline gap-2">
                      <span className="text-4xl font-semibold tracking-tight text-white">
                        {pct}%
                      </span>
                      <span className="text-xs font-medium text-white/65">
                        of {quotaGB} GB used
                      </span>
                    </div>

                    <h2 className="ts-title mt-3 text-lg font-semibold tracking-tight text-white">
                      {org.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/65">
                      {org.description || `Tenant-isolated storage vault for ${org.name}.`}
                    </p>
                  </div>

                  {/* Bottom Pills & 6-Segment Capacity Indicator */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums rounded-full border border-white/12 bg-white/8 px-3 py-1 text-[11px] font-medium text-white/85 backdrop-blur-xs">
                        {usedMB} MB used
                      </span>
                      <span className="rounded-full border border-white/12 bg-white/8 px-3 py-1 font-mono text-[11px] text-white/75 backdrop-blur-xs">
                        {org.slug}
                      </span>
                      {suspended && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-1 text-[11px] font-medium text-rose-200">
                          <ShieldAlert className="h-3 w-3" />
                          Suspended
                        </span>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-6 gap-1.5"
                      aria-label={`Storage usage ${pct}%`}
                    >
                      {[0, 1, 2, 3, 4, 5].map((seg) => (
                        <span
                          key={seg}
                          className={`h-1 rounded-full transition-colors ${
                            seg < activeSegments ? 'bg-white' : 'bg-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
