import type { StorageUsageSummary } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  AlertTriangle,
  ArrowUpRight,
  Database,
  FileText,
  FolderOpen,
  HardDrive,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { CircularQuotaGauge, formatQuotaPercentage } from '@/components/CircularQuotaGauge';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-orange-600',
  image: 'bg-orange-400',
  archive: 'bg-amber-500',
  media: 'bg-rose-500',
  code: 'bg-stone-700 dark:bg-stone-300',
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

  const quotaVisual =
    usage ? formatQuotaPercentage(usage.storage_used_bytes, usage.storage_quota_bytes) : null;

  return (
    <AppShell>
      {loading ? (
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-3xl bg-stone-200 lg:col-span-5 dark:bg-stone-900" />
            <div className="h-80 animate-pulse rounded-3xl bg-stone-200 lg:col-span-7 dark:bg-stone-900" />
          </div>
        </div>
      ) : error || !usage ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Unable to load organization dashboard.'}
        </div>
      ) : (
        <div className="animate-fade-in space-y-6">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 border-b border-stone-200/90 pb-5 sm:flex-row sm:items-end dark:border-stone-800">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
                  {usage.organization_name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    usage.status === 'active'
                      ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      usage.status === 'active' ? 'bg-orange-600' : 'bg-rose-600'
                    }`}
                  />
                  {usage.status === 'active' ? 'Active tenant' : 'Suspended'}
                </span>
              </div>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Real-time storage consumption across active files and immutable object revisions.
              </p>
            </div>
            <Link
              to={`/orgs/${usage.organization_id}/files`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-orange-600 dark:hover:bg-orange-700"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open files</span>
            </Link>
          </div>

          {usage.status === 'suspended' && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Organization suspended. Uploads, deletions, and public share downloads are blocked.
              </span>
            </div>
          )}

          {usage.status === 'active' && usage.usage_percentage >= 85 && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                Storage at {usage.usage_percentage}% ({usage.remaining_mb} MB remaining). Uploads
                larger than {usage.remaining_mb} MB will be rejected.
              </span>
            </div>
          )}

          {/* Asymmetric Editorial Grid: Mesh Quota Card + Surface Ledger */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Storage Quota Card (Light white-orange mesh in light mode; obsidian-copper mesh in dark mode) */}
            <div className="org-card-mesh flex flex-col justify-between rounded-2xl border border-stone-200/90 p-6 lg:col-span-5 dark:border-stone-800">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100/80 text-orange-700 dark:bg-orange-950/60 dark:text-orange-400">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-stone-700 dark:text-stone-200">
                    Storage Quota
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-stone-200 bg-white/80 px-3 py-1 text-[11px] font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200">
                    {usage.quota_gb} GB Ceiling
                  </span>
                  <Link
                    to={`/orgs/${usage.organization_id}/analytics`}
                    aria-label="Open analytics"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-200 bg-white/80 text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 dark:hover:border-orange-600"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="my-6 flex flex-wrap items-center gap-5">
                <CircularQuotaGauge
                  usedBytes={usage.storage_used_bytes}
                  quotaBytes={usage.storage_quota_bytes}
                  size="lg"
                />
                <div className="tabular-nums min-w-0 flex-1 space-y-1.5 text-xs">
                  <div>
                    <div className="text-stone-500 dark:text-stone-400">Consumed storage</div>
                    <div className="mt-0.5 font-mono text-base font-semibold text-stone-900 dark:text-white">
                      {formatBytes(usage.storage_used_bytes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500 dark:text-stone-400">Remaining headroom</div>
                    <div className="mt-0.5 font-mono text-sm font-medium text-stone-700 dark:text-stone-300">
                      {formatBytes(usage.storage_remaining_bytes)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-stone-200/70 pt-4 dark:border-stone-800">
                <div className="tabular-nums flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                  <span>0%</span>
                  <span>
                    {usage.used_mb} MB of {usage.quota_mb} MB ({quotaVisual?.label})
                  </span>
                  <span>100%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/12">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out ${
                      usage.usage_percentage >= 90
                        ? 'bg-rose-500'
                        : usage.usage_percentage >= 75
                          ? 'bg-amber-500'
                          : 'bg-orange-600 dark:bg-orange-500'
                    }`}
                    style={{ width: `${quotaVisual?.visualPct ?? 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Compact Ledger Strip + Category Distribution */}
            <div className="flex flex-col gap-5 lg:col-span-7">
              <div className="tabular-nums grid divide-y divide-stone-200 rounded-2xl border border-stone-200/90 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
                <div className="p-5">
                  <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Allocated ceiling
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                    {usage.quota_gb} GB
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {usage.quota_mb} MB total quota
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Used storage
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                    {usage.used_mb} MB
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    Includes prior versions
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Vault activity
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                    {usage.file_count} {usage.file_count === 1 ? 'file' : 'files'}
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {usage.member_count} {usage.member_count === 1 ? 'member' : 'members'} ·{' '}
                    {usage.version_count} {usage.version_count === 1 ? 'version' : 'versions'}
                  </div>
                </div>
              </div>

              {/* Category Composition Surface */}
              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Database className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                      <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Storage by content type
                      </h2>
                    </div>
                    <Link
                      to={`/orgs/${usage.organization_id}/analytics`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 hover:underline dark:text-orange-400"
                    >
                      <span>Detailed analytics</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {usage.category_breakdown.length > 0 && usage.storage_used_bytes > 0 && (
                    <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                      {usage.category_breakdown.map((cat) => {
                        const width = Math.max(
                          3,
                          Math.round((cat.bytes / usage.storage_used_bytes) * 100)
                        );
                        return (
                          <div
                            key={cat.category}
                            style={{ width: `${width}%` }}
                            className={`h-full border-r border-white/60 last:border-r-0 dark:border-stone-900 ${
                              CATEGORY_COLORS[cat.category] || 'bg-stone-400'
                            }`}
                            title={`${cat.category}: ${formatBytes(cat.bytes)}`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid gap-2.5 border-t border-stone-100 pt-4 sm:grid-cols-2 dark:border-stone-800">
                  {usage.category_breakdown.length === 0 ? (
                    <p className="text-xs text-stone-500 sm:col-span-2 dark:text-stone-400">
                      No objects uploaded yet. Upload files in the explorer to inspect distribution.
                    </p>
                  ) : (
                    usage.category_breakdown.map((cat) => (
                      <div
                        key={cat.category}
                        className="tabular-nums flex items-center justify-between rounded-lg bg-stone-50/80 px-3 py-2 text-xs dark:bg-stone-950/60"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              CATEGORY_COLORS[cat.category] || 'bg-stone-400'
                            }`}
                          />
                          <span className="capitalize font-medium text-stone-800 dark:text-stone-200">
                            {cat.category}
                          </span>
                          <span className="text-stone-400">({cat.count})</span>
                        </div>
                        <span className="font-mono text-stone-600 dark:text-stone-400">
                          {formatBytes(cat.bytes)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Uploads */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between">
              <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                Recent uploads
              </h2>
              <Link
                to={`/orgs/${usage.organization_id}/files`}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 hover:underline dark:text-orange-400"
              >
                <span>Browse all</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {usage.recent_files.length === 0 ? (
              <div className="mt-4">
                <EmptyStateBox
                  variant="uploads"
                  compact
                  title="No files uploaded yet"
                  description="Start filling this organization's cloud vault with documents, notes, media, or code."
                  primaryAction={{
                    label: 'Upload your first file',
                    to: `/orgs/${usage.organization_id}/files`,
                  }}
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-stone-100 dark:divide-stone-800">
                {usage.recent_files.map((file) => (
                  <Link
                    key={file.id}
                    to={`/orgs/${usage.organization_id}/files/${file.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-md bg-orange-50 p-1.5 text-orange-700 dark:bg-orange-950/60 dark:text-orange-400">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                          {file.name}
                        </div>
                        <div className="tabular-nums text-xs text-stone-500 dark:text-stone-400">
                          v{file.current_version_number} ·{' '}
                          {file.uploader?.full_name || file.uploader?.email || 'Member'} ·{' '}
                          {new Date(file.updated_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-mono text-xs text-stone-500 dark:text-stone-400">
                      {formatBytes(file.size_bytes)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
