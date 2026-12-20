import type { AnalyticsResponse } from '@shared/types';
import { formatBytes } from '@shared/validation';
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
        <div className="h-48 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      ) : error || !data ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Analytics unavailable.'}
        </div>
      ) : (
        <div className="space-y-8">
          <div>
            <h1 className="ts-title text-2xl">Storage analytics</h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Consumption reconciled across active files, prior immutable versions, and audit history.
            </p>
          </div>

          <div className="tabular-nums grid divide-y divide-zinc-200 border-y border-zinc-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800">
            <div className="py-4 pr-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Total consumed</div>
              <div className="mt-1.5 text-2xl font-semibold">{data.usage.used_mb} MB</div>
              <div className="mt-0.5 text-xs text-zinc-500">
                {data.usage.used_gb} GB of {data.usage.quota_gb} GB ({data.usage.usage_percentage}%)
              </div>
            </div>

            <div className="py-4 sm:px-6">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Active head versions</div>
              <div className="mt-1.5 text-2xl font-semibold">
                {formatBytes(data.active_versions_bytes)}
              </div>
              <div className="mt-0.5 text-xs text-zinc-500">{data.usage.file_count} current files</div>
            </div>

            <div className="py-4 sm:pl-6">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Historical version overhead
              </div>
              <div className="mt-1.5 text-2xl font-semibold">
                {formatBytes(data.historical_versions_bytes)}
              </div>
              <div className="mt-0.5 text-xs text-zinc-500">Preserved prior versions</div>
            </div>
          </div>

          <div className="grid gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="ts-title text-sm">Largest files</h2>
              {data.largest_files.length === 0 ? (
                <p className="text-xs text-zinc-500">No files uploaded yet.</p>
              ) : (
                <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  {data.largest_files.map((file) => {
                    const ratio =
                      data.usage.storage_used_bytes > 0
                        ? Math.round((file.size_bytes / data.usage.storage_used_bytes) * 100)
                        : 0;
                    return (
                      <div key={file.id} className="space-y-1">
                        <div className="tabular-nums flex items-center justify-between text-xs">
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}`}
                            className="truncate font-medium hover:underline"
                          >
                            {file.name}
                          </Link>
                          <span className="shrink-0 font-mono text-zinc-500">
                            {formatBytes(file.size_bytes)} ({ratio}%)
                          </span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full bg-zinc-900 dark:bg-zinc-100"
                            style={{ width: `${Math.max(ratio, 2)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="ts-title text-sm">Audit log</h2>
              {data.audit_logs.length === 0 ? (
                <p className="text-xs text-zinc-500">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {data.audit_logs.map((log) => (
                    <div
                      key={log.id}
                      className="tabular-nums flex items-start justify-between gap-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                          {log.action}
                        </span>
                        <div className="text-zinc-500 dark:text-zinc-400">
                          {log.actor?.full_name || log.actor?.email || 'System'}
                        </div>
                      </div>
                      <span className="shrink-0 text-zinc-400">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
