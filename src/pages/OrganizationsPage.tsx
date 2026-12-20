import { bytesToGB, bytesToMB } from '@shared/validation';
import { ArrowRight, Building2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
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
            <h1 className="text-xl font-semibold tracking-tight">Select Organization</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Each ABES club or department operates as an isolated cloud tenant with independent files, members, and quota.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {profile?.is_platform_admin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Platform Admin</span>
              </Link>
            )}
          </div>
        </div>

        {memberships.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Building2 className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold">No Organization Memberships Yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Tenant access is strictly enforced via PostgreSQL RLS. Ask your Club Coordinator, Department Admin, or Platform Administrator to add{' '}
              <span className="font-mono text-xs text-slate-700 dark:text-slate-200">
                {profile?.email}
              </span>{' '}
              to an organization.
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
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-600"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {org.org_type}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {suspended && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <ShieldAlert className="h-3 w-3" />
                            Suspended
                          </span>
                        )}
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {org.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      </div>
                    </div>

                    <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                      {org.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {org.description || 'Isolated club/department cloud file vault.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {bytesToMB(org.storage_used_bytes)} MB used
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {bytesToGB(org.storage_quota_bytes)} GB quota ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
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
