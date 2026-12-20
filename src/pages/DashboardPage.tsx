import type { StorageUsageSummary } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { AlertTriangle, FileText, FolderOpen, HardDrive, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-blue-700',
  image: 'bg-emerald-600',
  archive: 'bg-amber-500',
  media: 'bg-slate-600',
  code: 'bg-sky-600',
  other: 'bg-stone-400',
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
          <div className="h-8 w-56 animate-pulse rounded-lg bg-stone-200 dark:bg-slate-800" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl bg-stone-200 dark:bg-slate-800"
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
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="ts-title text-xl">{usage.organization_name}</h1>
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
                Quota balance, active file inventory, and recent uploads (all file versions count toward quota).
              </p>
            </div>
            <Link
              to={`/orgs/${usage.organization_id}/files`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open files</span>
            </Link>
          </div>

          {usage.status === 'suspended' && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Organization suspended: new uploads, deletions, and public share downloads are blocked until reactivated by a Platform Admin.
              </span>
            </div>
          )}

          {usage.status === 'active' && usage.usage_percentage >= 85 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                Storage is at {usage.usage_percentage}% ({usage.remaining_mb} MB remaining). Uploads exceeding {usage.remaining_mb} MB will be rejected.
              </span>
            </div>
          )}

          {/* Reconciled Metric Strip: Used + Remaining = Total Quota */}
          <div className="tabular-nums grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Allocated Quota</span>
                <HardDrive className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.quota_gb} GB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.quota_mb} MB ceiling
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Used Storage</span>
                <span className="font-semibold text-blue-700 dark:text-blue-400">
                  {usage.usage_percentage}%
                </span>
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.used_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.used_gb} GB across {usage.version_count} versions
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Remaining Storage</span>
                <HardDrive className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.remaining_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.remaining_gb} GB available
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Files & Members</span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {usage.file_count} files
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage.version_count} objects · {usage.member_count} members
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Storage Distribution</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/analytics`}
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Inspect analytics
                </Link>
              </div>

              <div className="mt-4">
                <div className="tabular-nums flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{formatBytes(usage.storage_used_bytes)} used</span>
                  <span>{formatBytes(usage.storage_quota_bytes)} limit</span>
                </div>
                <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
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
                          className={CATEGORY_COLORS[cat.category] || 'bg-stone-400'}
                          style={{ width: `${Math.max(widthPct, 1)}%` }}
                        />
                      );
                    })
                  ) : (
                    <div className="h-full w-0 bg-blue-700" />
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {usage.category_breakdown.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No files uploaded yet. Upload files to inspect category usage.
                  </p>
                ) : (
                  usage.category_breakdown.map((cat) => (
                    <div key={cat.category} className="tabular-nums flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            CATEGORY_COLORS[cat.category] || 'bg-stone-400'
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

            <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-[#11141a]">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Recent Uploads</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/files`}
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Browse all files
                </Link>
              </div>

              {usage.recent_files.length === 0 ? (
                <div className="mt-6 rounded-lg border border-dashed border-stone-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  No recent uploads in this organization.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-stone-100 dark:divide-slate-800">
                  {usage.recent_files.map((file) => (
                    <Link
                      key={file.id}
                      to={`/orgs/${usage.organization_id}/files/${file.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-stone-50 dark:hover:bg-slate-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {file.name}
                          </div>
                          <div className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                            v{file.current_version_number} ·{' '}
                            {file.uploader?.full_name || file.uploader?.email || 'Member'} ·{' '}
                            {new Date(file.updated_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 font-mono text-xs text-slate-600 dark:text-slate-400">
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
