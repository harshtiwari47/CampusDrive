import type { Organization, OrgType, PlatformStatsResponse } from '@shared/types';
import { bytesToGB, bytesToMB, formatBytes } from '@shared/validation';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function PlatformAdminPage() {
  const { refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const [stats, setStats] = useState<PlatformStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<OrgType>('club');
  const [quotaMB, setQuotaMB] = useState('500');
  const [adminEmail, setAdminEmail] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingQuotaId, setEditingQuotaId] = useState<string | null>(null);
  const [quotaInputMB, setQuotaInputMB] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPlatformStats();
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleCreateOrg = async (e: FormEvent) => {
    e.preventDefault();
    const mb = Number(quotaMB);
    if (!name.trim() || !Number.isFinite(mb) || mb <= 0) {
      notify('Enter a valid name and positive MB quota.', 'error');
      return;
    }
    setCreating(true);
    try {
      await api.createOrganization({
        name: name.trim(),
        orgType,
        storageQuotaBytes: Math.round(mb * 1024 * 1024),
        description: description.trim(),
        adminEmail: adminEmail.trim() || undefined,
      });
      setName('');
      setDescription('');
      setAdminEmail('');
      notify('Organization created.', 'success');
      await Promise.all([loadStats(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not create organization.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (org: Organization) => {
    const nextStatus = org.status === 'active' ? 'suspended' : 'active';
    const ok = await confirm({
      title: `${nextStatus === 'suspended' ? 'Suspend' : 'Activate'} "${org.name}"?`,
      description:
        nextStatus === 'suspended'
          ? 'Blocks uploads, deletions, and public share downloads for this tenant.'
          : 'Restores file operations and share link access.',
      confirmLabel: nextStatus === 'suspended' ? 'Suspend' : 'Activate',
      destructive: nextStatus === 'suspended',
    });
    if (!ok) return;

    try {
      await api.updateOrganization(org.id, { status: nextStatus });
      notify(`Organization ${nextStatus}.`, 'success');
      await Promise.all([loadStats(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const handleSaveQuota = async (org: Organization) => {
    const mb = Number(quotaInputMB);
    if (!Number.isFinite(mb) || mb <= 0) {
      notify('Enter a positive quota in MB.', 'error');
      return;
    }
    try {
      await api.updateOrganization(org.id, {
        storageQuotaBytes: Math.round(mb * 1024 * 1024),
      });
      setEditingQuotaId(null);
      notify(`Updated quota for ${org.name} to ${mb} MB.`, 'success');
      await Promise.all([loadStats(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Quota update failed.', 'error');
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div>
          <h1 className="ts-title text-2xl">Platform administration</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Create ABES clubs or departments, set storage quotas, and suspend or activate tenants.
          </p>
        </div>

        {loading ? (
          <div className="h-48 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
        ) : error || !stats ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error || 'Unable to load platform administration.'}
          </div>
        ) : (
          <>
            <div className="tabular-nums grid grid-cols-2 divide-y divide-zinc-200 border-y border-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800">
              <div className="py-4 pr-4">
                <div className="text-xs text-zinc-500">Organizations</div>
                <div className="mt-1.5 text-2xl font-semibold">{stats.total_organizations}</div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  {stats.active_organizations} active · {stats.suspended_organizations} suspended
                </div>
              </div>

              <div className="py-4 pl-4 sm:px-6">
                <div className="text-xs text-zinc-500">Platform used</div>
                <div className="mt-1.5 text-2xl font-semibold">
                  {bytesToMB(stats.total_storage_used_bytes)} MB
                </div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  {bytesToGB(stats.total_storage_quota_bytes)} GB allocated
                </div>
              </div>

              <div className="py-4 pr-4 sm:px-6">
                <div className="text-xs text-zinc-500">Users</div>
                <div className="mt-1.5 text-2xl font-semibold">{stats.total_users}</div>
                <div className="mt-0.5 text-xs text-zinc-500">Registered accounts</div>
              </div>

              <div className="py-4 pl-4 sm:pl-6">
                <div className="text-xs text-zinc-500">Stored files</div>
                <div className="mt-1.5 text-2xl font-semibold">{stats.total_files}</div>
                <div className="mt-0.5 text-xs text-zinc-500">Across all tenants</div>
              </div>
            </div>

            <form
              onSubmit={handleCreateOrg}
              className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800"
            >
              <h2 className="ts-title text-sm">Create club or department</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Data Science Club"
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Type
                  </label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as OrgType)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value="club">Club</option>
                    <option value="department">Department</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Quota (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quotaMB}
                    onChange={(e) => setQuotaMB(e.target.value)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Initial admin email (optional)
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="coordinator@abes.ac.in"
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional description..."
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{creating ? 'Creating...' : 'Create organization'}</span>
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto border-y border-zinc-200 dark:border-zinc-800">
              <table className="tabular-nums w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">Organization</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Usage / Quota</th>
                    <th className="py-2.5 pl-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                  {stats.organizations.map((org) => (
                    <tr key={org.id}>
                      <td className="py-3 pr-4">
                        <Link
                          to={`/orgs/${org.id}/dashboard`}
                          className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                        >
                          {org.name}
                        </Link>
                        <div className="font-mono text-[11px] text-zinc-400">{org.slug}</div>
                      </td>
                      <td className="px-3 py-3 text-xs capitalize text-zinc-500">
                        {org.org_type}
                      </td>
                      <td className="px-3 py-3 text-xs capitalize">
                        <span
                          className={
                            org.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {org.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {editingQuotaId === org.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              value={quotaInputMB}
                              onChange={(e) => setQuotaInputMB(e.target.value)}
                              className="w-24 rounded border border-zinc-300 px-2 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                            />
                            <span className="text-zinc-400">MB</span>
                            <button
                              type="button"
                              onClick={() => void handleSaveQuota(org)}
                              className="rounded bg-zinc-900 px-2 py-1 text-white dark:bg-zinc-100 dark:text-zinc-950"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingQuotaId(null)}
                              className="rounded border border-zinc-200 px-2 py-1 dark:border-zinc-700"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono">
                            {formatBytes(org.storage_used_bytes)} /{' '}
                            {formatBytes(org.storage_quota_bytes)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuotaId(org.id);
                              setQuotaInputMB(
                                String(Math.round(bytesToMB(org.storage_quota_bytes)))
                              );
                            }}
                            className="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                          >
                            Edit quota
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(org)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                              org.status === 'active'
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400'
                            }`}
                          >
                            {org.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
