import { bytesToGB, bytesToMB } from '@shared/validation';
import { Building2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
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
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="ts-title text-xl">Organizations</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Choose a club or department workspace. Files, members, and storage quotas stay isolated per organization.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-stone-50 dark:border-slate-800 dark:bg-[#11141a] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh list</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform admin</span>
              </Link>
            )}
          </div>
        </div>

        {memberships.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-[#11141a]">
            <Building2 className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="ts-title mt-3 text-base">No organization memberships assigned</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Ask your club coordinator, department admin, or platform administrator to add{' '}
              <span className="font-mono text-xs text-slate-700 dark:text-slate-200">
                {profile?.email}
              </span>{' '}
              to an organization, then click Refresh list.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {memberships.map((org) => {
              const pct = Math.min(
                100,
                Math.round((org.storage_used_bytes / org.storage_quota_bytes) * 100)
              );
              const suspended = org.status === 'suspended';

              return (
                <Link
                  key={org.id}
                  to={`/orgs/${org.id}/dashboard`}
                  className="group flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 transition-colors hover:border-blue-600 dark:border-slate-800 dark:bg-[#11141a] dark:hover:border-blue-500"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="capitalize text-slate-500 dark:text-slate-400">
                        {org.org_type}
                      </span>
                      <div className="flex items-center gap-2">
                        {suspended && (
                          <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-400">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Suspended
                          </span>
                        )}
                        <span className="font-medium text-blue-700 dark:text-blue-400">
                          {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      </div>
                    </div>

                    <h2 className="ts-title mt-2.5 text-base text-slate-900 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
                      {org.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {org.description || 'Isolated club or department cloud file vault.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-stone-100 pt-3.5 dark:border-slate-800">
                    <div className="tabular-nums flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">
                        {bytesToMB(org.storage_used_bytes)} MB used
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {bytesToGB(org.storage_quota_bytes)} GB quota ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? 'bg-rose-600' : pct >= 75 ? 'bg-amber-500' : 'bg-blue-700 dark:bg-blue-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="pt-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                      Open dashboard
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
