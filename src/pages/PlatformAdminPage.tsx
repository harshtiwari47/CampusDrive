import type { Organization, OrgType, PlatformStatsResponse } from '@shared/types';
import { bytesToGB, bytesToMB, formatBytes } from '@shared/validation';
import { Building2, Files, HardDrive, Plus, Users } from 'lucide-react';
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
      <div className="space-y-6 animate-fade-in">
        <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <h1 className="ts-title text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Platform administration
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Create ABES clubs or departments, adjust storage quotas, and suspend or activate tenants.
          </p>
        </div>

        {loading ? (
          <div className="h-56 animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-900" />
        ) : error || !stats ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error || 'Unable to load platform administration.'}
          </div>
        ) : (
          <>
            <div className="tabular-nums grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Organizations
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {stats.total_organizations}
                </div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {stats.active_organizations} active Â· {stats.suspended_organizations} suspended
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Platform used
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <HardDrive className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {bytesToMB(stats.total_storage_used_bytes)} MB
                </div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {bytesToGB(stats.total_storage_quota_bytes)} GB allocated
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Users
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {stats.total_users}
                </div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Registered accounts
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Stored files
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                    <Files className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {stats.total_files}
                </div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Across all tenants
                </div>
              </div>
            </div>

            <form
              onSubmit={handleCreateOrg}
              className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 className="ts-title text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Create club or department
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="org-create-name"
                    className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Name
                  </label>
                  <input
                    id="org-create-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Data Science Club"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-orange-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="org-create-type"
                    className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Type
                  </label>
                  <select
                    id="org-create-type"
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as OrgType)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value="club">Club</option>
                    <option value="department">Department</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="org-create-quota"
                    className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Quota (MB)
                  </label>
                  <input
                    id="org-create-quota"
                    type="number"
                    min={1}
                    required
                    value={quotaMB}
                    onChange={(e) => setQuotaMB(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label
                    htmlFor="org-create-admin-email"
                    className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Initial admin email (optional)
                  </label>
                  <input
                    id="org-create-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="coordinator@abes.ac.in"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-9">
                  <input
                    id="org-create-description"
                    aria-label="Organization description"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional description..."
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{creating ? 'Creating...' : 'Create organization'}</span>
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="tabular-nums w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-5 pr-4">Organization</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Usage / Quota</th>
                    <th className="py-3 pl-3 pr-5 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {stats.organizations.map((org) => (
                    <tr
                      key={org.id}
                      className="transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-950/40"
                    >
                      <td className="py-3.5 pl-5 pr-4">
                        <Link
                          to={`/orgs/${org.id}/dashboard`}
                          className="font-medium text-zinc-900 hover:text-orange-600 hover:underline dark:text-zinc-100 dark:hover:text-orange-400"
                        >
                          {org.name}
                        </Link>
                        <div className="font-mono text-[11px] text-zinc-400">{org.slug}</div>
                      </td>
                      <td className="px-3 py-3.5 text-xs capitalize text-zinc-500 dark:text-zinc-400">
                        {org.org_type}
                      </td>
                      <td className="px-3 py-3.5 text-xs capitalize">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            org.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                          }`}
                        >
                          {org.status}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-xs">
                        {editingQuotaId === org.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              aria-label={`Quota in MB for ${org.name}`}
                              value={quotaInputMB}
                              onChange={(e) => setQuotaInputMB(e.target.value)}
                              className="w-24 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                            />
                            <span className="text-zinc-400">MB</span>
                            <button
                              type="button"
                              onClick={() => void handleSaveQuota(org)}
                              className="rounded-lg bg-orange-600 px-2.5 py-1 font-medium text-white hover:bg-orange-700"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingQuotaId(null)}
                              className="rounded-lg border border-zinc-200 px-2.5 py-1 font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-zinc-600 dark:text-zinc-300">
                            {formatBytes(org.storage_used_bytes)} /{' '}
                            {formatBytes(org.storage_quota_bytes)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuotaId(org.id);
                              setQuotaInputMB(
                                String(Math.round(bytesToMB(org.storage_quota_bytes)))
                              );
                            }}
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            Edit quota
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(org)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              org.status === 'active'
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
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
