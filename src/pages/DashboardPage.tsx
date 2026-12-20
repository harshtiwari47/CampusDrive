import type { StorageUsageSummary } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { AlertTriangle, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-zinc-900 dark:bg-zinc-100',
  image: 'bg-emerald-600',
  archive: 'bg-amber-500',
  media: 'bg-sky-600',
  code: 'bg-zinc-500',
  other: 'bg-zinc-300 dark:bg-zinc-700',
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
        if (active) setError(err instanceof Error ? err.message : 'Failed to load overview.');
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
        <div className="space-y-6">
          <div className="h-8 w-56 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-24 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
        </div>
      ) : error || !usage ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Unable to load organization overview.'}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <h1 className="ts-title text-2xl">{usage.organization_name}</h1>
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    usage.status === 'active' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                />
                {usage.status === 'active' ? 'Active' : 'Suspended'}
              </span>
            </div>
            <Link
              to={`/orgs/${usage.organization_id}/files`}
              className="inline-flex items-center justify-center rounded-md bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Open files
            </Link>
          </div>

          {usage.status === 'suspended' && (
            <div className="flex items-center gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Organization suspended. Uploads, deletions, and public share downloads are blocked.
              </span>
            </div>
          )}

          {usage.status === 'active' && usage.usage_percentage >= 85 && (
            <div className="flex items-center gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                Storage at {usage.usage_percentage}% ({usage.remaining_mb} MB remaining). Uploads larger than {usage.remaining_mb} MB will be rejected.
              </span>
            </div>
          )}

          {/* Flat 4-column hairline ledger */}
          <div className="tabular-nums grid grid-cols-2 divide-y divide-zinc-200 border-y border-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800">
            <div className="py-4 pr-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Allocated quota</div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight">{usage.quota_gb} GB</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.quota_mb} MB
              </div>
            </div>

            <div className="py-4 pl-4 sm:px-6">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Used storage ({usage.usage_percentage}%)
              </div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight">{usage.used_mb} MB</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.used_gb} GB · includes all versions
              </div>
            </div>

            <div className="py-4 pr-4 sm:px-6">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Remaining</div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight">
                {usage.remaining_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.remaining_gb} GB
              </div>
            </div>

            <div className="py-4 pl-4 sm:pl-6">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Inventory</div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight">
                {usage.file_count} files
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.version_count} objects · {usage.member_count} members
              </div>
            </div>
          </div>

          <div className="grid gap-10 lg:grid-cols-5">
            {/* Storage Breakdown */}
            <div className="space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Storage breakdown</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/analytics`}
                  className="text-xs text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  Analytics
                </Link>
              </div>

              <div>
                <div className="tabular-nums flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{formatBytes(usage.storage_used_bytes)} used</span>
                  <span>{formatBytes(usage.storage_quota_bytes)} limit</span>
                </div>
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  {usage.category_breakdown.map((cat) => {
                    const widthPct =
                      usage.storage_quota_bytes > 0
                        ? (cat.bytes / usage.storage_quota_bytes) * 100
                        : 0;
                    return (
                      <div
                        key={cat.category}
                        title={`${cat.category}: ${formatBytes(cat.bytes)}`}
                        className={CATEGORY_COLORS[cat.category] || 'bg-zinc-400'}
                        style={{ width: `${Math.max(widthPct, 1)}%` }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {usage.category_breakdown.length === 0 ? (
                  <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400">
                    No files uploaded yet.
                  </p>
                ) : (
                  usage.category_breakdown.map((cat) => (
                    <div
                      key={cat.category}
                      className="tabular-nums flex items-center justify-between py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            CATEGORY_COLORS[cat.category] || 'bg-zinc-400'
                          }`}
                        />
                        <span className="capitalize text-zinc-700 dark:text-zinc-300">
                          {cat.category}
                        </span>
                        <span className="text-zinc-400">({cat.count})</span>
                      </div>
                      <span className="font-mono text-zinc-600 dark:text-zinc-400">
                        {formatBytes(cat.bytes)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Uploads */}
            <div className="space-y-4 lg:col-span-3">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Recent uploads</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/files`}
                  className="text-xs text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  All files
                </Link>
              </div>

              {usage.recent_files.length === 0 ? (
                <div className="rounded-md border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  No recent uploads.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {usage.recent_files.map((file) => (
                    <Link
                      key={file.id}
                      to={`/orgs/${usage.organization_id}/files/${file.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {file.name}
                          </div>
                          <div className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
                            v{file.current_version_number} ·{' '}
                            {file.uploader?.full_name || file.uploader?.email || 'Member'} ·{' '}
                            {new Date(file.updated_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 font-mono text-xs text-zinc-500 dark:text-zinc-400">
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
