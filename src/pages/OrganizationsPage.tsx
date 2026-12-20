import { bytesToGB, bytesToMB } from '@shared/validation';
import { RefreshCw } from 'lucide-react';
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
      <div className="space-y-8">
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end dark:border-zinc-800">
          <div>
            <h1 className="ts-title text-2xl">Organizations</h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Select a club or department workspace.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                Platform admin
              </Link>
            )}
          </div>
        </div>

        {memberships.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
            <h2 className="ts-title text-base">No organization memberships yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              Ask your organization admin or platform administrator to add{' '}
              <span className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {profile?.email}
              </span>{' '}
              to an organization, then refresh.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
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
                  className="group flex flex-col justify-between gap-4 py-4 transition-colors hover:bg-zinc-50 sm:flex-row sm:items-center sm:px-2 dark:hover:bg-zinc-900/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <span className="ts-title text-base text-zinc-900 dark:text-zinc-100">
                        {org.name}
                      </span>
                      <span className="text-xs capitalize text-zinc-500 dark:text-zinc-400">
                        {org.org_type}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        · {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                      </span>
                      {suspended && (
                        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          · Suspended
                        </span>
                      )}
                    </div>
                    {org.description && (
                      <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {org.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-5 sm:w-64">
                    <div className="flex-1">
                      <div className="tabular-nums flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
                        <span>{bytesToMB(org.storage_used_bytes)} MB</span>
                        <span>
                          {bytesToGB(org.storage_quota_bytes)} GB ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className={`h-full ${
                            pct >= 90
                              ? 'bg-rose-600'
                              : pct >= 75
                                ? 'bg-amber-500'
                                : 'bg-zinc-900 dark:bg-zinc-100'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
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
