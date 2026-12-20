import type { AnalyticsResponse } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { Activity, BarChart3, FileStack, HardDrive } from 'lucide-react';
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
        <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      ) : error || !data ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
          {error || 'Analytics unavailable.'}
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Storage Analytics</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Detailed storage consumption across active files, historical immutable versions, and recent audit events.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Total Consumed</span>
                <HardDrive className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold">
                {data.usage.used_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {data.usage.used_gb} GB of {data.usage.quota_gb} GB ({data.usage.usage_percentage}%)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Active Head Versions</span>
                <BarChart3 className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold">
                {formatBytes(data.active_versions_bytes)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {data.usage.file_count} current files
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Historical Version Overhead</span>
                <FileStack className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold">
                {formatBytes(data.historical_versions_bytes)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Preserved prior versions (counted in quota)
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Largest Files */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold">Largest Files</h2>
              {data.largest_files.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No files uploaded yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.largest_files.map((file) => {
                    const ratio =
                      data.usage.storage_used_bytes > 0
                        ? Math.round((file.size_bytes / data.usage.storage_used_bytes) * 100)
                        : 0;
                    return (
                      <div key={file.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}`}
                            className="truncate font-medium hover:text-indigo-600 dark:hover:text-indigo-400"
                          >
                            {file.name}
                          </Link>
                          <span className="shrink-0 font-mono text-slate-500">
                            {formatBytes(file.size_bytes)} ({ratio}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${Math.max(ratio, 2)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Audit Logs */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">Recent Audit Trail</h2>
              </div>
              {data.audit_logs.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No audit events recorded yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {data.audit_logs.map((log) => (
                    <div key={log.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                          {log.action}
                        </span>
                        <div className="text-slate-500 dark:text-slate-400">
                          {log.actor?.full_name || log.actor?.email || 'System'}
                        </div>
                      </div>
                      <span className="shrink-0 text-slate-400">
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
