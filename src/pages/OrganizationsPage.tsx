import { bytesToGB, bytesToMB } from '@shared/validation';
import { ArrowUpRight, Building2, RefreshCw, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { CircularQuotaGauge, TenantCornerArtwork } from '@/components/VisualAssets';
import { useAuth } from '@/contexts/AuthContext';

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
              Choose a club or department vault to manage files, storage quotas, and shared links.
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
            {memberships.map((org) => {
              const rawPct =
                org.storage_quota_bytes > 0
                  ? (org.storage_used_bytes / org.storage_quota_bytes) * 100
                  : 0;
              const barPct = org.storage_used_bytes > 0 ? Math.max(2, Math.min(100, rawPct)) : 0;
              const usedMB = bytesToMB(org.storage_used_bytes);
              const quotaGB = bytesToGB(org.storage_quota_bytes);
              const suspended = org.status === 'suspended';

              return (
                <Link
                  key={org.id}
                  to={`/orgs/${org.id}/dashboard`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200 bg-white p-5 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-orange-500/70 hover:shadow-md dark:border-stone-800 dark:bg-[#161412] dark:hover:border-orange-500/60"
                >
                  {/* Transparent architectural corner SVG tailored to department/club */}
                  <TenantCornerArtwork slug={org.slug} orgType={org.org_type} />

                  {/* Top Row: Category + Status + Role */}
                  <div className="relative flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-stone-200/90 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                      {org.org_type === 'department' ? (
                        <Building2 className="h-3 w-3 text-orange-600 dark:text-orange-400" />
                      ) : (
                        <Users className="h-3 w-3 text-orange-600 dark:text-orange-400" />
                      )}
                      <span>{org.org_type === 'department' ? 'Department' : 'Student Club'}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {suspended ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          <ShieldAlert className="h-3 w-3" />
                          Suspended
                        </span>
                      ) : (
                        <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
                          {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Middle Row: Organization Title + Animated Circular Quota Ring */}
                  <div className="relative my-5 flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h2 className="ts-title text-base font-semibold tracking-tight text-stone-900 transition-colors group-hover:text-orange-700 dark:text-stone-100 dark:group-hover:text-orange-400">
                        {org.name}
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                        {org.description || `Isolated file storage for ${org.name}.`}
                      </p>
                    </div>

                    <CircularQuotaGauge
                      usedBytes={org.storage_used_bytes}
                      quotaBytes={org.storage_quota_bytes}
                      size={66}
                      strokeWidth={5.5}
                    />
                  </div>

                  {/* Bottom Telemetry Row: Real Quota Fill Track + Readable Storage Readout */}
                  <div className="relative space-y-2.5 border-t border-stone-100 pt-3.5 dark:border-stone-800/80">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                      <div
                        className={`h-full rounded-full transition-[width] duration-700 ease-out ${
                          rawPct >= 90
                            ? 'bg-rose-600'
                            : rawPct >= 75
                              ? 'bg-amber-500'
                              : 'bg-orange-600 dark:bg-orange-500'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    <div className="tabular-nums flex items-center justify-between text-xs">
                      <span className="font-mono text-stone-600 dark:text-stone-300">
                        {usedMB} MB{' '}
                        <span className="text-stone-400 dark:text-stone-500">
                          / {quotaGB} GB
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-stone-900 transition-colors group-hover:text-orange-700 dark:text-stone-100 dark:group-hover:text-orange-400">
                        <span>Open vault</span>
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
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
