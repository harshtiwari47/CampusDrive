import type { ShareLinkRecord } from '@shared/types';
import { formatBytes } from '@shared/validation';
import { Ban, Link2 } from 'lucide-react';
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
      description: `Anyone holding the link (${share.token_prefix}...) will immediately lose download access.`,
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
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Shared Links</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Monitor active, expired, and revoked share links. Raw tokens are never stored in PostgreSQL—only SHA-256 token hashes.
            </p>
          </div>
          <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {(['all', 'active', 'expired', 'revoked'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                  filter === tab
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <Link2 className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="mt-3 text-sm font-semibold">No share links found</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Generate expiring links from any file in the File Explorer.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Token Prefix</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Expires</th>
                  <th className="px-4 py-2.5">Downloads</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => {
                  const canRevoke =
                    s.status === 'active' && (isOrgAdmin || s.created_by === profile?.id);
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        {s.file ? (
                          <Link
                            to={`/orgs/${orgId}/files/${s.file.id}`}
                            className="font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                          >
                            {s.file.name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Deleted file</span>
                        )}
                        {s.file && (
                          <div className="text-xs text-slate-400">
                            {formatBytes(s.file.size_bytes)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {s.token_prefix}••••
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${
                            s.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : s.status === 'revoked'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(s.expires_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{s.access_count}</td>
                      <td className="px-4 py-3 text-right">
                        {canRevoke && (
                          <button
                            type="button"
                            onClick={() => void handleRevoke(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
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
