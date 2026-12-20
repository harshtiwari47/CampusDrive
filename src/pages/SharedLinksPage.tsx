import type { ShareLinkRecord } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { Ban } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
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
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-end dark:border-zinc-800">
          <div>
            <h1 className="ts-title text-2xl">Shared links</h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              SHA-256 hashed tokens · 60s signed download URLs · {filtered.length} shown
            </p>
          </div>
          <div className="flex gap-4 text-xs font-medium">
            {(['all', 'active', 'expired', 'revoked'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`capitalize transition-colors ${
                  filter === tab
                    ? 'text-zinc-900 underline underline-offset-8 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
        ) : error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 py-12 text-center dark:border-zinc-800">
            <p className="text-sm font-medium">No share links found</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Generate expiring links from any file in the explorer.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-zinc-200 dark:border-zinc-800">
            <table className="tabular-nums w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="py-2.5 pr-4">File</th>
                  <th className="px-3 py-2.5">Token</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Expires</th>
                  <th className="px-3 py-2.5">Downloads</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {filtered.map((s) => {
                  const canRevoke =
                    s.status === 'active' && (isOrgAdmin || s.created_by === profile?.id);
                  return (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        {s.file ? (
                          <Link
                            to={`/orgs/${orgId}/files/${s.file.id}`}
                            className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                          >
                            {s.file.name}
                          </Link>
                        ) : (
                          <span className="text-zinc-400">Deleted file</span>
                        )}
                        {s.file && (
                          <div className="text-xs text-zinc-400">
                            {formatBytes(s.file.size_bytes)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-zinc-500">
                        {s.token_prefix}••••
                      </td>
                      <td className="px-3 py-3 text-xs capitalize">
                        <span
                          className={
                            s.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : s.status === 'revoked'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-zinc-500'
                          }
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                        {new Date(s.expires_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">{s.access_count}</td>
                      <td className="py-3 pl-3 text-right">
                        {canRevoke && (
                          <button
                            type="button"
                            onClick={() => void handleRevoke(s)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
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
