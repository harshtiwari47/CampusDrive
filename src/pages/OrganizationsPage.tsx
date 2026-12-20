import { bytesToGB, bytesToMB } from '@shared/validation';
import { ArrowRight, Building2, RefreshCw, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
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
      <div className="animate-fade-in space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="ts-title text-2xl">Organizations</h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Choose a club or department.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform admin</span>
              </Link>
            )}
          </div>
        </div>

        {memberships.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
              <Building2 className="h-6 w-6" />
            </div>
            <h2 className="ts-title mt-4 text-base">No organization memberships yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              Ask your organization admin or platform administrator to add{' '}
              <span className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {profile?.email}
              </span>{' '}
              to an organization, then click Refresh.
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
                  className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-blue-500 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-500"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                        {org.org_type === 'department' ? (
                          <Building2 className="h-4 w-4" />
                        ) : (
                          <Users className="h-4 w-4" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        {suspended && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <ShieldAlert className="h-3 w-3" />
                            Suspended
                          </span>
                        )}
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {org.role === 'org_admin' ? 'Admin' : 'Member'}
                        </span>
                      </div>
                    </div>

                    <h2 className="ts-title mt-3.5 text-base text-zinc-900 transition-colors group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400">
                      {org.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {org.description || 'Isolated club or department cloud file vault.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
                    <div className="tabular-nums flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
                      <span>{bytesToMB(org.storage_used_bytes)} MB used</span>
                      <span>
                        {bytesToGB(org.storage_quota_bytes)} GB ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-[width] ${
                          pct >= 90
                            ? 'bg-rose-600'
                            : pct >= 75
                              ? 'bg-amber-500'
                              : 'bg-blue-600 dark:bg-blue-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                      <span>Open workspace</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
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
