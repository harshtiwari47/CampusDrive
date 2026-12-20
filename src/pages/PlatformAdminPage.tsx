import type { Organization, OrgType, PlatformStatsResponse } from '@shared/types';
import { bytesToGB, bytesToMB, formatBytes } from '@shared/validation';
import { Building2, HardDrive, Plus, ShieldCheck, Users } from 'lucide-react';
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
      notify('Provide a valid organization name and positive MB quota.', 'error');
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
          ? 'Suspending blocks all uploads, deletions, and public share downloads for this tenant.'
          : 'Activating restores normal file operations and share link access.',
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
      <div className="space-y-6">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Platform Administration</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage ABES clubs & departments, allocate tenant storage quotas, and monitor platform-wide usage.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : error || !stats ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {error || 'Unable to load platform administration.'}
          </div>
        ) : (
          <>
            {/* Platform Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between text-xs font-medium text-slate-500">
                  <span>Organizations</span>
                  <Building2 className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-2 text-2xl font-semibold">{stats.total_organizations}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {stats.active_organizations} active · {stats.suspended_organizations} suspended
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between text-xs font-medium text-slate-500">
                  <span>Platform Storage Used</span>
                  <HardDrive className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-2xl font-semibold">
                  {bytesToMB(stats.total_storage_used_bytes)} MB
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {bytesToGB(stats.total_storage_quota_bytes)} GB total allocated
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between text-xs font-medium text-slate-500">
                  <span>Registered Users</span>
                  <Users className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-semibold">{stats.total_users}</div>
                <div className="mt-0.5 text-xs text-slate-500">Supabase Auth profiles</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between text-xs font-medium text-slate-500">
                  <span>Stored Files</span>
                  <HardDrive className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-semibold">{stats.total_files}</div>
                <div className="mt-0.5 text-xs text-slate-500">Across all tenants</div>
              </div>
            </div>

            {/* Create Organization */}
            <form
              onSubmit={handleCreateOrg}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-sm font-semibold">Create Club or Department</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Data Science Club"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Type
                  </label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as OrgType)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="club">Club</option>
                    <option value="department">Department</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Quota (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quotaMB}
                    onChange={(e) => setQuotaMB(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Initial Org Admin Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="coordinator@abes.ac.in"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short description of club or department vault..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{creating ? 'Creating...' : 'Create Organization'}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Organizations Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Organization</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Usage / Quota</th>
                    <th className="px-4 py-2.5 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stats.organizations.map((org) => (
                    <tr key={org.id}>
                      <td className="px-4 py-3">
                        <Link
                          to={`/orgs/${org.id}/dashboard`}
                          className="font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                        >
                          {org.name}
                        </Link>
                        <div className="font-mono text-[11px] text-slate-400">{org.slug}</div>
                      </td>
                      <td className="px-4 py-3 text-xs uppercase text-slate-500">
                        {org.org_type}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            org.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {org.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {editingQuotaId === org.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              value={quotaInputMB}
                              onChange={(e) => setQuotaInputMB(e.target.value)}
                              className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                            <span className="text-slate-400">MB</span>
                            <button
                              type="button"
                              onClick={() => void handleSaveQuota(org)}
                              className="rounded bg-indigo-600 px-2 py-1 text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingQuotaId(null)}
                              className="rounded border border-slate-200 px-2 py-1 dark:border-slate-700"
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
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuotaId(org.id);
                              setQuotaInputMB(String(Math.round(bytesToMB(org.storage_quota_bytes))));
                            }}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Edit Quota
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(org)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              org.status === 'active'
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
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
