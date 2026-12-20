import type { StorageUsageSummary } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  AlertTriangle,
  ArrowUpRight,
  Database,
  FileText,
  FolderOpen,
  HardDrive,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, string> = {
  document: 'bg-blue-600',
  image: 'bg-emerald-500',
  archive: 'bg-amber-500',
  media: 'bg-violet-500',
  code: 'bg-sky-500',
  other: 'bg-zinc-400',
};

function QuotaRing({ percentage }: { percentage: number }) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percentage));
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor =
    clamped >= 90 ? '#e11d48' : clamped >= 75 ? '#d97706' : '#2563eb';

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          className="text-zinc-100 dark:text-zinc-800"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="tabular-nums absolute text-center">
        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{clamped}%</div>
        <div className="text-[10px] text-zinc-500 dark:text-zinc-400">used</div>
      </div>
    </div>
  );
}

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
          <div className="h-8 w-56 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900"
              />
            ))}
          </div>
        </div>
      ) : error || !usage ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Unable to load organization dashboard.'}
        </div>
      ) : (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="ts-title text-2xl">{usage.organization_name}</h1>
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
                  {usage.status === 'active' ? 'Active' : 'Suspended'}
                </span>
              </div>
            </div>
            <Link
              to={`/orgs/${usage.organization_id}/files`}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open files</span>
            </Link>
          </div>

          {usage.status === 'suspended' && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Organization suspended. Uploads, deletions, and public share downloads are blocked.
              </span>
            </div>
          )}

          {usage.status === 'active' && usage.usage_percentage >= 85 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                Storage at {usage.usage_percentage}% ({usage.remaining_mb} MB remaining). Uploads larger than {usage.remaining_mb} MB will be rejected.
              </span>
            </div>
          )}

          {/* 4 Modern Stat Cards */}
          <div className="tabular-nums grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Allocated Quota
                </span>
                <div className="rounded-lg bg-blue-50 p-1.5 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <Database className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight">{usage.quota_gb} GB</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.quota_mb} MB ceiling
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Used Storage
                </span>
                <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                  <HardDrive className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight">{usage.used_mb} MB</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.used_gb} GB · includes all versions
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Remaining
                </span>
                <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <HardDrive className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight">
                {usage.remaining_mb} MB
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.remaining_gb} GB available
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Files &amp; Members
                </span>
                <div className="rounded-lg bg-zinc-100 p-1.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight">
                {usage.file_count} files
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {usage.version_count} objects · {usage.member_count} members
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Storage Ring + Category Breakdown */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Storage utilization</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/analytics`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  <span>Analytics</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4 flex items-center gap-5">
                <QuotaRing percentage={usage.usage_percentage} />
                <div className="tabular-nums min-w-0 flex-1 space-y-1 text-xs">
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">
                    {formatBytes(usage.storage_used_bytes)} used
                  </div>
                  <div className="text-zinc-500 dark:text-zinc-400">
                    of {formatBytes(usage.storage_quota_bytes)} allocated
                  </div>
                  <div className="text-emerald-600 dark:text-emerald-400">
                    {formatBytes(usage.storage_remaining_bytes)} free
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                {usage.category_breakdown.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No files uploaded yet. Upload files in the explorer to see category breakdown.
                  </p>
                ) : (
                  usage.category_breakdown.map((cat) => (
                    <div
                      key={cat.category}
                      className="tabular-nums flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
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
            <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h2 className="ts-title text-sm">Recent uploads</h2>
                <Link
                  to={`/orgs/${usage.organization_id}/files`}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Browse all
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
                <div className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
                  {usage.recent_files.map((file) => (
                    <Link
                      key={file.id}
                      to={`/orgs/${usage.organization_id}/files/${file.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="rounded-md bg-blue-50 p-1.5 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                          <FileText className="h-4 w-4" />
                        </div>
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
