import type { AnalyticsResponse } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { Activity, Database, FileText, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';

export function AnalyticsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getAnalytics(orgId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId]);

  return (
    <AppShell>
      {loading ? (
        <div className="h-56 animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-900" />
      ) : error || !data ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Analytics unavailable.'}
        </div>
      ) : (
        <div className="space-y-6 animate-fade-in">
          <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800">
            <h1 className="ts-title text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Storage analytics
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Consumption reconciled across active head objects, preserved versions, and tenant audit logs.
            </p>
          </div>

          <div className="tabular-nums grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Total consumed
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                  <Database className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {data.usage.used_mb} MB
              </div>
              <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {data.usage.used_gb} GB of {data.usage.quota_gb} GB ({data.usage.usage_percentage}%)
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Active head versions
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <FileText className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {formatBytes(data.active_versions_bytes)}
              </div>
              <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {data.usage.file_count} {data.usage.file_count === 1 ? 'current file' : 'current files'}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Historical version overhead
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                  <History className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {formatBytes(data.historical_versions_bytes)}
              </div>
              <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Preserved prior immutable objects
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="ts-title text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Largest files
              </h2>
              {data.largest_files.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                  No files uploaded yet.
                </p>
              ) : (
                <div className="mt-4 space-y-3.5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  {data.largest_files.map((file) => {
                    const ratio =
                      data.usage.storage_used_bytes > 0
                        ? Math.round((file.size_bytes / data.usage.storage_used_bytes) * 100)
                        : 0;
                    return (
                      <div key={file.id} className="space-y-1.5">
                        <div className="tabular-nums flex items-center justify-between gap-3 text-xs">
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}`}
                            className="truncate font-medium text-zinc-900 hover:text-orange-600 hover:underline dark:text-zinc-100 dark:hover:text-orange-400"
                          >
                            {file.name}
                          </Link>
                          <span className="shrink-0 font-mono text-zinc-500 dark:text-zinc-400">
                            {formatBytes(file.size_bytes)} ({ratio}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-orange-600 dark:bg-orange-500"
                            style={{ width: `${Math.max(ratio, 2)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Audit log
                </h2>
                <Activity className="h-4 w-4 text-zinc-400" />
              </div>
              {data.audit_logs.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                  No audit events recorded yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-zinc-100 border-t border-zinc-100 dark:divide-zinc-800/80 dark:border-zinc-800">
                  {data.audit_logs.map((log) => (
                    <div
                      key={log.id}
                      className="tabular-nums flex items-start justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                          {log.action}
                        </span>
                        <div className="mt-0.5 truncate text-zinc-500 dark:text-zinc-400">
                          {log.actor?.full_name || log.actor?.email || 'System'}
                        </div>
                      </div>
                      <span className="shrink-0 text-zinc-400 dark:text-zinc-500">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
