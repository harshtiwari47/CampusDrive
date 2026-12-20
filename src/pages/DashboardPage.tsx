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
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-orange-600',
  image: 'bg-emerald-600',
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

  const activeSegments =
    usage && usage.usage_percentage > 0
      ? Math.max(1, Math.round((Math.min(100, usage.usage_percentage) / 100) * 6))
      : 0;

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
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      usage.status === 'active' ? 'bg-emerald-600' : 'bg-rose-600'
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

          {/* Asymmetric Editorial Grid: Hero Dark Spotlight Card + Light Surface Ledger */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Hero Dark Atmospheric Capacity Card (Eloqwnt-inspired) */}
            <div
              style={{
                background:
                  usage.usage_percentage >= 90
                    ? 'radial-gradient(circle at 18% 10%, rgba(190, 18, 60, 0.55) 0%, rgba(136, 19, 55, 0.25) 40%, rgba(20, 18, 16, 1) 78%)'
                    : 'radial-gradient(circle at 18% 10%, rgba(217, 83, 30, 0.58) 0%, rgba(124, 45, 18, 0.26) 40%, rgba(20, 18, 16, 1) 78%)',
              }}
              className="flex flex-col justify-between rounded-3xl border border-white/10 p-6 text-white shadow-sm lg:col-span-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-white/90">Storage Quota</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
                    {usage.quota_gb} GB Ceiling
                  </span>
                  <Link
                    to={`/orgs/${usage.organization_id}/analytics`}
                    aria-label="Open analytics"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white/85 transition-colors hover:border-white/40 hover:bg-white/15"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="my-7">
                <div className="tabular-nums flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight text-white">
                    {usage.usage_percentage}%
                  </span>
                  <span className="text-sm text-white/65">allocated capacity used</span>
                </div>
                <p className="tabular-nums mt-3 text-xs leading-relaxed text-white/70">
                  {usage.used_mb} MB ({usage.used_gb} GB) stored across {usage.file_count} active{' '}
                  {usage.file_count === 1 ? 'file' : 'files'} and {usage.version_count} immutable{' '}
                  {usage.version_count === 1 ? 'object' : 'objects'}.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span className="tabular-nums rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
                    {usage.remaining_mb} MB free ({usage.remaining_gb} GB)
                  </span>
                  <span className="tabular-nums rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
                    {usage.member_count} {usage.member_count === 1 ? 'member' : 'members'}
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5" aria-label={`Quota ${usage.usage_percentage}%`}>
                  {[0, 1, 2, 3, 4, 5].map((seg) => (
                    <span
                      key={seg}
                      className={`h-1 rounded-full ${
                        seg < activeSegments ? 'bg-white' : 'bg-white/20'
                      }`}
                    />
                  ))}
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
                    {usage.file_count} files
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {usage.member_count} members · {usage.version_count} objects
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
