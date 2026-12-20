import type { AnalyticsResponse } from '@shared/types';
import { formatBytes } from '@shared/validation';
import {
  Activity,
  ArrowUpRight,
  Database,
  FileText,
  FolderPlus,
  History,
  Link2,
  RotateCcw,
  Shield,
  Trash2,
  UploadCloud,
  UserPlus,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { CircularQuotaGauge } from '@/components/CircularQuotaGauge';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { api } from '@/lib/api';

const CATEGORY_COLORS: Record<string, { bar: string; dot: string; label: string }> = {
  document: { bar: 'bg-orange-600', dot: 'bg-orange-600', label: 'Documents' },
  image: { bar: 'bg-orange-400', dot: 'bg-orange-400', label: 'Images' },
  archive: { bar: 'bg-amber-500', dot: 'bg-amber-500', label: 'Archives' },
  media: { bar: 'bg-rose-500', dot: 'bg-rose-500', label: 'Media' },
  code: { bar: 'bg-stone-700 dark:bg-stone-300', dot: 'bg-stone-700 dark:bg-stone-300', label: 'Code' },
  other: { bar: 'bg-stone-400', dot: 'bg-stone-400', label: 'Other' },
};

type LogFilter = 'all' | 'uploads' | 'versions' | 'shares' | 'deletes';

function formatAuditEvent(action: string): {
  label: string;
  group: Exclude<LogFilter, 'all'> | 'other';
  icon: typeof Activity;
  tone: string;
} {
  const a = action.toLowerCase();
  if (a.includes('restore')) {
    return {
      label: 'Version restored',
      group: 'versions',
      icon: RotateCcw,
      tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  if (a.includes('version')) {
    return {
      label: action.replace(/[._]/g, ' '),
      group: 'versions',
      icon: History,
      tone: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    };
  }
  if (a.includes('share') || a.includes('revoke')) {
    return {
      label: a.includes('revoke') ? 'Share link revoked' : 'Share link created',
      group: 'shares',
      icon: Link2,
      tone: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
    };
  }
  if (a.includes('delete') || a.includes('remove')) {
    return {
      label: a.includes('folder') ? 'Folder deleted' : a.includes('member') ? 'Member removed' : 'File deleted',
      group: 'deletes',
      icon: Trash2,
      tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    };
  }
  if (a.includes('upload') || a.includes('file.create')) {
    return {
      label: 'File uploaded',
      group: 'uploads',
      icon: UploadCloud,
      tone: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    };
  }
  if (a.includes('folder')) {
    return {
      label: 'Folder created',
      group: 'uploads',
      icon: FolderPlus,
      tone: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
    };
  }
  if (a.includes('member')) {
    return {
      label: a.includes('add') ? 'Member added' : 'Member updated',
      group: 'other',
      icon: UserPlus,
      tone: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
    };
  }
  return {
    label: action.replace(/[._]/g, ' '),
    group: 'other',
    icon: Shield,
    tone: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  };
}

export function AnalyticsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');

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

  const filteredLogs = useMemo(() => {
    if (!data) return [];
    if (logFilter === 'all') return data.audit_logs;
    return data.audit_logs.filter((log) => formatAuditEvent(log.action).group === logFilter);
  }, [data, logFilter]);

  const totalUsed = data?.usage.storage_used_bytes || 0;
  const totalQuota = data?.usage.storage_quota_bytes || 1;
  const activeSharePct = totalUsed > 0 ? Math.round(((data?.active_versions_bytes || 0) / totalUsed) * 100) : 0;
  const historySharePct = totalUsed > 0 ? Math.max(0, 100 - activeSharePct) : 0;
  const maxLargestBytes = data?.largest_files[0]?.size_bytes || 1;

  const activeBarPct = Math.min(100, ((data?.active_versions_bytes || 0) / totalQuota) * 100);
  const historyBarPct = Math.min(100 - activeBarPct, ((data?.historical_versions_bytes || 0) / totalQuota) * 100);

  return (
    <AppShell>
      {loading ? (
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="h-44 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900" />
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900" />
            <div className="h-64 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900" />
          </div>
        </div>
      ) : error || !data ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'Analytics unavailable.'}
        </div>
      ) : (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200/90 pb-5 sm:flex-row sm:items-end dark:border-stone-800">
            <div>
              <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
                Storage analytics
              </h1>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                See how space is divided across current files, saved older versions, and team activity.
              </p>
            </div>
            <Link
              to={`/orgs/${orgId}/files`}
              className="inline-flex items-center justify-center gap-1.5 self-start rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-600 sm:self-auto dark:bg-orange-600 dark:hover:bg-orange-500"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Manage files</span>
            </Link>
          </div>

          {/* Storage Health Overview Banner (White + Soft Orange Mesh) */}
          <section className="org-card-mesh rounded-2xl border border-stone-200/90 p-5 sm:p-6 dark:border-stone-800">
            <div className="flex flex-col gap-6 md:flex-row md:items-center">
              <div className="flex items-center gap-5">
                <CircularQuotaGauge
                  usedBytes={data.usage.storage_used_bytes}
                  quotaBytes={data.usage.storage_quota_bytes}
                  size="lg"
                />
                <div className="tabular-nums space-y-1">
                  <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Total consumed
                  </div>
                  <div className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
                    {formatBytes(data.usage.storage_used_bytes)}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    of {data.usage.quota_gb} GB quota ·{' '}
                    <span className="font-medium text-stone-700 dark:text-stone-200">
                      {formatBytes(data.usage.storage_remaining_bytes)} free
                    </span>
                  </div>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-3 border-t border-stone-200/70 pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-stone-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    Capacity allocation breakdown
                  </span>
                  <span className="tabular-nums font-mono text-stone-500 dark:text-stone-400">
                    {data.usage.file_count} {data.usage.file_count === 1 ? 'file' : 'files'} ·{' '}
                    {data.usage.version_count}{' '}
                    {data.usage.version_count === 1 ? 'version' : 'versions'}
                  </span>
                </div>

                {/* Stacked Bar: Active Head vs Historical Versions vs Free */}
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-stone-900/8 dark:bg-white/10">
                  {activeBarPct > 0 && (
                    <div
                      className="h-full bg-orange-600 transition-[width] duration-700 ease-out"
                      style={{ width: `${Math.max(activeBarPct, 1.5)}%` }}
                      title={`Active files: ${formatBytes(data.active_versions_bytes)}`}
                    />
                  )}
                  {historyBarPct > 0 && (
                    <div
                      className="h-full bg-amber-400 transition-[width] duration-700 ease-out"
                      style={{ width: `${Math.max(historyBarPct, 1.5)}%` }}
                      title={`Older versions: ${formatBytes(data.historical_versions_bytes)}`}
                    />
                  )}
                </div>

                <div className="tabular-nums flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-orange-600" />
                    <span className="text-stone-600 dark:text-stone-400">Current files</span>
                    <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                      {formatBytes(data.active_versions_bytes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="text-stone-600 dark:text-stone-400">Older versions</span>
                    <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                      {formatBytes(data.historical_versions_bytes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-stone-300 dark:bg-stone-600" />
                    <span className="text-stone-600 dark:text-stone-400">Available</span>
                    <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                      {formatBytes(data.usage.storage_remaining_bytes)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Card Insight Row: Version Split + Category Breakdown + Top Metric */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Content Type Distribution */}
            <section className="rounded-2xl border border-stone-200/90 bg-white p-5 lg:col-span-6 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-orange-600" />
                  <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Space by file type
                  </h2>
                </div>
                <span className="tabular-nums text-xs text-stone-500">
                  {data.usage.category_breakdown.length}{' '}
                  {data.usage.category_breakdown.length === 1 ? 'category' : 'categories'}
                </span>
              </div>

              {data.usage.category_breakdown.length === 0 ? (
                <div className="mt-4">
                  <EmptyStateBox
                    variant="uploads"
                    compact
                    title="No file type data yet"
                    description="Upload documents, images, or archives to see how storage is distributed."
                    primaryAction={{ label: 'Upload files', to: `/orgs/${orgId}/files` }}
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {/* Stacked summary bar */}
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                    {data.usage.category_breakdown.map((cat) => {
                      const pct =
                        totalUsed > 0 ? Math.max(2, (cat.bytes / totalUsed) * 100) : 0;
                      const style = CATEGORY_COLORS[cat.category] || CATEGORY_COLORS.other;
                      return (
                        <div
                          key={cat.category}
                          style={{ width: `${pct}%` }}
                          className={`h-full border-r border-white last:border-r-0 dark:border-stone-900 ${style.bar}`}
                        />
                      );
                    })}
                  </div>

                  {/* Detailed Category Bars */}
                  <div className="space-y-3">
                    {data.usage.category_breakdown.map((cat) => {
                      const pct = totalUsed > 0 ? Math.round((cat.bytes / totalUsed) * 100) : 0;
                      const style = CATEGORY_COLORS[cat.category] || CATEGORY_COLORS.other;
                      return (
                        <div key={cat.category} className="space-y-1.5">
                          <div className="tabular-nums flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                              <span className="font-medium text-stone-800 dark:text-stone-200">
                                {style.label}
                              </span>
                              <span className="text-stone-400">
                                ({cat.count} {cat.count === 1 ? 'file' : 'files'})
                              </span>
                            </div>
                            <span className="font-mono text-stone-600 dark:text-stone-300">
                              {formatBytes(cat.bytes)} · {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                            <div
                              className={`h-full rounded-full transition-[width] duration-700 ease-out ${style.bar}`}
                              style={{ width: `${Math.max(pct, 2)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Largest Files Ranking */}
            <section className="rounded-2xl border border-stone-200/90 bg-white p-5 lg:col-span-6 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-orange-600" />
                  <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Largest files
                  </h2>
                </div>
                <div className="tabular-nums flex items-center gap-2 text-xs text-stone-500">
                  <span>{activeSharePct}% current</span>
                  <span>·</span>
                  <span>{historySharePct}% history</span>
                </div>
              </div>

              {data.largest_files.length === 0 ? (
                <div className="mt-4">
                  <EmptyStateBox
                    variant="search"
                    compact
                    title="No files ranked yet"
                    description="Your heaviest files will automatically appear here after uploading."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {data.largest_files.map((file, idx) => {
                    const relWidth = Math.max(4, Math.round((file.size_bytes / maxLargestBytes) * 100));
                    const quotaPct =
                      totalUsed > 0 ? Math.round((file.size_bytes / totalUsed) * 100) : 0;
                    return (
                      <Link
                        key={file.id}
                        to={`/orgs/${orgId}/files/${file.id}`}
                        className="group block space-y-1.5 rounded-xl p-2 transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50"
                      >
                        <div className="tabular-nums flex items-center justify-between gap-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-50 font-mono text-[10px] font-bold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                              {idx + 1}
                            </span>
                            <span className="truncate font-medium text-stone-900 group-hover:text-orange-700 dark:text-stone-100 dark:group-hover:text-orange-400">
                              {file.name}
                            </span>
                          </div>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-stone-500 dark:text-stone-400">
                            <span>
                              {formatBytes(file.size_bytes)} ({quotaPct}%)
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-600 transition-[width] duration-700 ease-out"
                            style={{ width: `${relWidth}%` }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Filterable Activity Feed */}
          <section className="rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-orange-600" />
                <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Recent activity
                </h2>
              </div>

              <div className="inline-flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-stone-800 dark:bg-stone-950">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'uploads', label: 'Uploads' },
                    { id: 'versions', label: 'Versions' },
                    { id: 'shares', label: 'Shares' },
                    { id: 'deletes', label: 'Deletes' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLogFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      logFilter === item.id
                        ? 'bg-white text-stone-900 shadow-2xs dark:bg-stone-800 dark:text-stone-100'
                        : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <p className="mt-4 py-6 text-center text-xs text-stone-500 dark:text-stone-400">
                {logFilter === 'all'
                  ? 'No activity recorded yet.'
                  : `No ${logFilter} activity recorded yet.`}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800/80 dark:border-stone-800">
                {filteredLogs.map((log) => {
                  const meta = formatAuditEvent(log.action);
                  const Icon = meta.icon;
                  return (
                    <div
                      key={log.id}
                      className="tabular-nums flex flex-col justify-between gap-2 py-3 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.tone}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold capitalize text-stone-900 dark:text-stone-100">
                            {meta.label}
                          </div>
                          <div className="truncate text-stone-500 dark:text-stone-400">
                            {log.actor?.full_name || log.actor?.email || 'System'}
                          </div>
                        </div>
                      </div>
                      <span className="pl-11 text-[11px] text-stone-400 sm:shrink-0 sm:pl-0 dark:text-stone-500">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
