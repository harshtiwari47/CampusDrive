import type { StorageUsageSummary } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  AlertTriangle,
  ArrowUpRight,
  FileText,
  FolderOpen,
  HardDrive,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-indigo-600',
  image: 'bg-emerald-500',
  archive: 'bg-amber-500',
  media: 'bg-violet-500',
  code: 'bg-sky-500',
  other: 'bg-slate-400',
};

export function DashboardPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [usage, setUsage] = useState<StorageUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getStorageUsage(orgId)
      .then((res) => {
        if (active) setUsage(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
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
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        </div>
      ) : error || !usage ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
          {error || 'Unable to load organization dashboard.'}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-semibold tracking-tight">
                  {usage.organization_name}
                </h1>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                    usage.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {usage.status === 'active' ? 'Active' : 'Suspended'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Real-time storage quota, object count, and recent tenant activity.
              </p>
            </div>
            <Link
              to={`/orgs/${usage.organization_id}/files`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open File Explorer</span>
            </Link>
          </div>

          {usage.status === 'suspended' && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                This organization is suspended. Uploads, deletions, and public share links are blocked until reactivated by a Platform Administrator.
              </span>
            </div>
          )}

          {/* Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Total Quota</span>
                <HardDrive className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.quota_gb} GB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.quota_mb} MB allocated
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Used Storage</span>
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {usage.usage_percentage}%
                </span>
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.used_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.used_gb} GB (includes all versions)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Remaining Storage</span>
                <HardDrive className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.remaining_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.remaining_gb} GB available
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Files & Members</span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.file_count} files
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.version_count} versions · {usage.member_count} members
              </div>
            </div>
          </div>

          {/* Storage Utilization & Category Breakdown */}
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Storage Distribution</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/analytics`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <span>Full analytics</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{formatBytes(usage.storage_used_bytes)} used</span>
                  <span>{formatBytes(usage.storage_quota_bytes)} limit</span>
                </div>
                <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  {usage.category_breakdown.length > 0 ? (
                    usage.category_breakdown.map((cat) => {
                      const widthPct =
                        usage.storage_quota_bytes > 0
                          ? (cat.bytes / usage.storage_quota_bytes) * 100
                          : 0;
                      return (
                        <div
                          key={cat.category}
                          title={`${cat.category}: ${formatBytes(cat.bytes)}`}
                          className={CATEGORY_COLORS[cat.category] || 'bg-slate-400'}
                          style={{ width: `${Math.max(widthPct, 1)}%` }}
                        />
                      );
                    })
                  ) : (
                    <div className="h-full w-0 bg-indigo-600" />
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {usage.category_breakdown.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No files uploaded yet. Upload files in the explorer to see storage breakdown by category.
                  </p>
                ) : (
                  usage.category_breakdown.map((cat) => (
                    <div key={cat.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            CATEGORY_COLORS[cat.category] || 'bg-slate-400'
                          }`}
                        />
                        <span className="capitalize text-slate-700 dark:text-slate-300">
                          {cat.category}
                        </span>
                        <span className="text-slate-400">({cat.count})</span>
                      </div>
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {formatBytes(cat.bytes)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Uploads */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Uploads</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/files`}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Browse all
                </Link>
              </div>

              {usage.recent_files.length === 0 ? (
                <div className="mt-6 rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  No recent uploads in this organization.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {usage.recent_files.map((file) => (
                    <Link
                      key={file.id}
                      to={`/orgs/${usage.organization_id}/files/${file.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-500" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {file.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            v{file.current_version_number} ·{' '}
                            {file.uploader?.full_name || file.uploader?.email || 'Member'} ·{' '}
                            {new Date(file.updated_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {formatBytes(file.size_bytes)}
                      </span>
                    </Link>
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
