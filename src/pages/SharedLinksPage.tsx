import type { ShareLinkRecord } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { Ban } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function SharedLinksPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { memberships, profile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const isOrgAdmin = Boolean(activeOrg && activeOrg.role === 'org_admin');

  const [shares, setShares] = useState<ShareLinkRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'expired' | 'revoked'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listShares(orgId);
      setShares(res.shares);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shared links.');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadShares();
  }, [loadShares]);

  const handleRevoke = async (share: ShareLinkRecord) => {
    const ok = await confirm({
      title: 'Revoke share link?',
      description: `Anyone holding token ${share.token_prefix}... will lose download access immediately.`,
      confirmLabel: 'Revoke link',
    });
    if (!ok) return;
    try {
      await api.revokeShareLink(share.id);
      notify('Share link revoked.', 'success');
      await loadShares();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not revoke link.', 'error');
    }
  };

  const filtered = shares.filter((s) => filter === 'all' || s.status === filter);

  return (
    <AppShell>
      <div className="animate-fade-in space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="ts-title text-2xl">Shared links</h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Time-limited download links · {filtered.length}{' '}
              {filtered.length === 1 ? 'link' : 'links'} shown
            </p>
          </div>
          <div className="flex rounded-lg border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
            {(['all', 'active', 'expired', 'revoked'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  filter === tab
                    ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                    : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyStateBox
            variant="shares"
            title="No share links created yet"
            description="Generate time-limited download links (1h, 24h, 7d, or 30d) for any file inside your club vault."
            badges={['256-bit SHA-256 tokens', 'Instant revocation']}
            primaryAction={{
              label: 'Browse files to share',
              to: `/orgs/${orgId}/files`,
            }}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <table className="tabular-nums w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                <tr>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Token</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Expires</th>
                  <th className="px-4 py-2.5">Downloads</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filtered.map((s) => {
                  const canRevoke =
                    s.status === 'active' && (isOrgAdmin || s.created_by === profile?.id);
                  return (
                    <tr key={s.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/40">
                      <td className="px-4 py-3">
                        {s.file ? (
                          <Link
                            to={`/orgs/${orgId}/files/${s.file.id}`}
                            className="font-medium text-stone-900 hover:text-orange-600 dark:text-stone-100 dark:hover:text-orange-400"
                          >
                            {s.file.name}
                          </Link>
                        ) : (
                          <span className="text-stone-400">Deleted file</span>
                        )}
                        {s.file && (
                          <div className="text-xs text-stone-400">
                            {formatBytes(s.file.size_bytes)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-stone-500">
                        {s.token_prefix}••••
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${
                            s.status === 'active'
                              ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                              : s.status === 'revoked'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-500 dark:text-stone-400">
                        {new Date(s.expires_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{s.access_count}</td>
                      <td className="px-4 py-3 text-right">
                        {canRevoke && (
                          <button
                            type="button"
                            onClick={() => void handleRevoke(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <Ban className="h-3 w-3" />
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
