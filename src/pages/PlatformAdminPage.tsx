import type {
  AdminUserRecord,
  Organization,
  OrgRole,
  OrgType,
  PlatformStatsResponse,
} from '@shared/types';
import { bytesToGB, bytesToMB, formatBytes } from '@shared/validation';
import {
  ArrowUpRight,
  Ban,
  Building2,
  Check,
  Files,
  HardDrive,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function PlatformAdminPage() {
  const { refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const [tab, setTab] = useState<'orgs' | 'users'>('orgs');
  const [stats, setStats] = useState<PlatformStatsResponse | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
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

  const [userSearch, setUserSearch] = useState('');
  const [assignTarget, setAssignTarget] = useState<AdminUserRecord | null>(null);
  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignRole, setAssignRole] = useState<OrgRole>('member');
  const [assignCanUpload, setAssignCanUpload] = useState(true);
  const [assignCanShare, setAssignCanShare] = useState(true);
  const [assigning, setAssigning] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.getPlatformStats(),
        api.listAdminUsers(),
      ]);
      setStats(statsRes);
      setUsers(usersRes.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform administration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!assignTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAssignTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [assignTarget]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        (u.roll_number || '').toLowerCase().includes(q) ||
        u.memberships.some((m) => m.organization_name.toLowerCase().includes(q))
    );
  }, [users, userSearch]);

  const availableOrgsForAssign = useMemo(() => {
    if (!stats || !assignTarget) return [];
    const joined = new Set(assignTarget.memberships.map((m) => m.organization_id));
    return stats.organizations.filter((o) => o.status === 'active' && !joined.has(o.id));
  }, [stats, assignTarget]);

  const handleOpenAssign = (user: AdminUserRecord) => {
    setAssignTarget(user);
    const joined = new Set(user.memberships.map((m) => m.organization_id));
    const firstActive = stats?.organizations.find((o) => o.status === 'active' && !joined.has(o.id));
    setAssignOrgId(firstActive?.id || '');
    setAssignRole('member');
    setAssignCanUpload(true);
    setAssignCanShare(true);
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !assignOrgId || assigning) return;
    setAssigning(true);
    try {
      await api.addMember(assignOrgId, {
        email: assignTarget.email,
        role: assignRole,
        canUpload: assignRole === 'org_admin' ? true : assignCanUpload,
        canShare: assignRole === 'org_admin' ? true : assignCanShare,
      });
      notify(`Added ${assignTarget.full_name || assignTarget.email} to organization.`, 'success');
      setAssignTarget(null);
      await Promise.all([loadAll(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add user.', 'error');
    } finally {
      setAssigning(false);
    }
  };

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
      await Promise.all([loadAll(), refreshProfile()]);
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
      await Promise.all([loadAll(), refreshProfile()]);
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
      await Promise.all([loadAll(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Quota update failed.', 'error');
    }
  };

  const renderOrgControls = (org: Organization, fullWidth = false) => {
    const isEditing = editingQuotaId === org.id;
    return (
      <div className={`flex flex-wrap items-center gap-2 ${fullWidth ? 'w-full' : 'justify-end'}`}>
        {isEditing ? (
          <>
            <button
              type="button"
              onClick={() => void handleSaveQuota(org)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700 sm:flex-none"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingQuotaId(null)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 sm:flex-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setEditingQuotaId(org.id);
                setQuotaInputMB(String(Math.round(bytesToMB(org.storage_quota_bytes))));
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-800 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:border-orange-800 dark:hover:bg-orange-950/40 ${
                fullWidth ? 'flex-1' : ''
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Edit quota</span>
            </button>
            <button
              type="button"
              onClick={() => void handleToggleStatus(org)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                fullWidth ? 'flex-1' : ''
              } ${
                org.status === 'active'
                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40'
                  : 'border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-900/60 dark:text-orange-300 dark:hover:bg-orange-950/40'
              }`}
            >
              {org.status === 'active' ? (
                <>
                  <Ban className="h-3.5 w-3.5" />
                  <span>Suspend</span>
                </>
              ) : (
                <>
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>Activate</span>
                </>
              )}
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <AppShell>
      <div className="animate-fade-in space-y-6">
        <div className="border-b border-stone-200/90 pb-5 dark:border-stone-800">
          <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
            Platform administration
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Create clubs or departments, adjust storage quotas, and view or assign registered users.
          </p>
        </div>

        {loading ? (
          <div className="h-56 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900" />
        ) : error || !stats ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error || 'Unable to load platform administration.'}
          </div>
        ) : (
          <>
            <div className="tabular-nums grid grid-cols-2 gap-4 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setTab('orgs')}
                className={`rounded-2xl border p-5 text-left transition-colors ${
                  tab === 'orgs'
                    ? 'border-orange-300 bg-white dark:border-orange-800/80 dark:bg-stone-900'
                    : 'border-stone-200/90 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Organizations
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  {stats.total_organizations}
                </div>
                <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {stats.active_organizations} active · {stats.suspended_organizations} suspended
                </div>
              </button>

              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Platform used
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    <HardDrive className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  {bytesToMB(stats.total_storage_used_bytes)} MB
                </div>
                <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {bytesToGB(stats.total_storage_quota_bytes)} GB allocated
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTab('users')}
                className={`rounded-2xl border p-5 text-left transition-colors ${
                  tab === 'users'
                    ? 'border-orange-300 bg-white dark:border-orange-800/80 dark:bg-stone-900'
                    : 'border-stone-200/90 bg-white hover:border-orange-200 dark:border-stone-800 dark:bg-stone-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Users
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  {stats.total_users}
                </div>
                <div className="mt-1 text-xs text-orange-700 dark:text-orange-400">
                  View directory →
                </div>
              </button>

              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Stored files
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                    <Files className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  {stats.total_files}
                </div>
                <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  Across all tenants
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
              <button
                type="button"
                onClick={() => setTab('orgs')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === 'orgs'
                    ? 'bg-stone-900 text-white dark:bg-orange-600'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Organizations ({stats.total_organizations})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === 'users'
                    ? 'bg-stone-900 text-white dark:bg-orange-600'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Users ({users.length})</span>
              </button>
            </div>

            {tab === 'orgs' ? (
              <>
                <form
                  onSubmit={handleCreateOrg}
                  className="rounded-2xl border border-stone-200/90 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
                >
                  <h2 className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Create club or department
                  </h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label
                        htmlFor="org-create-name"
                        className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-400"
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
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="org-create-type"
                        className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-400"
                      >
                        Type
                      </label>
                      <select
                        id="org-create-type"
                        value={orgType}
                        onChange={(e) => setOrgType(e.target.value as OrgType)}
                        className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                      >
                        <option value="club">Club</option>
                        <option value="department">Department</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="org-create-quota"
                        className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-400"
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
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label
                        htmlFor="org-create-admin-email"
                        className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-400"
                      >
                        Initial admin email (optional)
                      </label>
                      <input
                        id="org-create-admin-email"
                        type="email"
                        list="admin-user-emails"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="coordinator@abes.ac.in"
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                      />
                      <datalist id="admin-user-emails">
                        {users.map((u) => (
                          <option key={u.id} value={u.email}>
                            {u.full_name}
                          </option>
                        ))}
                      </datalist>
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        id="org-create-description"
                        aria-label="Organization description"
                        type="text"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Short description shown in the student directory..."
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        disabled={creating}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-600 disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{creating ? 'Creating...' : 'Create organization'}</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Mobile Card List (< md) */}
                <div className="space-y-3 md:hidden">
                  {stats.organizations.map((org) => {
                    const pct =
                      org.storage_quota_bytes > 0
                        ? Math.min(
                            100,
                            Math.round((org.storage_used_bytes / org.storage_quota_bytes) * 100)
                          )
                        : 0;
                    return (
                      <div
                        key={org.id}
                        className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to={`/orgs/${org.id}/dashboard`}
                              className="inline-flex items-center gap-1 font-semibold text-stone-900 hover:text-orange-700 dark:text-stone-100 dark:hover:text-orange-400"
                            >
                              <span className="truncate">{org.name}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                            </Link>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                              <span className="capitalize">{org.org_type}</span>
                              <span>·</span>
                              <span className="font-mono text-[11px] text-stone-400">{org.slug}</span>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                              org.status === 'active'
                                ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                            }`}
                          >
                            {org.status}
                          </span>
                        </div>

                        <div className="space-y-1.5 border-y border-stone-100 py-3 dark:border-stone-800">
                          {editingQuotaId === org.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                aria-label={`Quota in MB for ${org.name}`}
                                value={quotaInputMB}
                                onChange={(e) => setQuotaInputMB(e.target.value)}
                                className="w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                              />
                              <span className="text-xs text-stone-400">MB quota limit</span>
                            </div>
                          ) : (
                            <>
                              <div className="tabular-nums flex items-center justify-between text-xs">
                                <span className="text-stone-500">Usage / Quota</span>
                                <span className="font-mono font-medium text-stone-800 dark:text-stone-200">
                                  {formatBytes(org.storage_used_bytes)} /{' '}
                                  {formatBytes(org.storage_quota_bytes)}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                                <div
                                  className="progress-gpu h-full w-full rounded-full bg-orange-500"
                                  style={{
                                    transform: `scaleX(${Math.max(org.storage_used_bytes > 0 ? 2 : 0, pct) / 100})`,
                                  }}
                                />
                              </div>
                            </>
                          )}
                        </div>

                        {renderOrgControls(org, true)}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden overflow-x-auto rounded-2xl border border-stone-200/90 bg-white md:block dark:border-stone-800 dark:bg-stone-900">
                  <table className="tabular-nums w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                      <tr>
                        <th className="py-3 pl-5 pr-4">Organization</th>
                        <th className="px-3 py-3">Type</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Usage / Quota</th>
                        <th className="py-3 pl-3 pr-5 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                      {stats.organizations.map((org) => (
                        <tr
                          key={org.id}
                          className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-950/40"
                        >
                          <td className="py-3.5 pl-5 pr-4">
                            <Link
                              to={`/orgs/${org.id}/dashboard`}
                              className="inline-flex items-center gap-1 font-medium text-stone-900 hover:text-orange-700 hover:underline dark:text-stone-100 dark:hover:text-orange-400"
                            >
                              <span>{org.name}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-stone-400" />
                            </Link>
                            <div className="font-mono text-[11px] text-stone-400">{org.slug}</div>
                          </td>
                          <td className="px-3 py-3.5 text-xs capitalize text-stone-500 dark:text-stone-400">
                            {org.org_type}
                          </td>
                          <td className="px-3 py-3.5 text-xs capitalize">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                org.status === 'active'
                                  ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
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
                                  className="w-24 rounded-lg border border-stone-300 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                                />
                                <span className="text-stone-400">MB</span>
                              </div>
                            ) : (
                              <span className="font-mono text-stone-600 dark:text-stone-300">
                                {formatBytes(org.storage_used_bytes)} /{' '}
                                {formatBytes(org.storage_quota_bytes)}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">{renderOrgControls(org, false)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              /* USERS DIRECTORY TAB */
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-md">
                    <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      aria-label="Search registered users"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, email, roll number, or org..."
                      className="w-full rounded-xl border border-stone-200 bg-white py-2 pr-9 pl-10 text-sm text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100"
                    />
                    {userSearch && (
                      <button
                        type="button"
                        onClick={() => setUserSearch('')}
                        aria-label="Clear user search"
                        className="absolute top-2 right-2.5 rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="tabular-nums text-xs text-stone-500">
                    {filteredUsers.length} of {users.length}{' '}
                    {users.length === 1 ? 'user' : 'users'}
                  </span>
                </div>

                {filteredUsers.length === 0 ? (
                  <EmptyStateBox
                    variant="search"
                    compact
                    title="No matching users"
                    description="Try searching by another name, email address, or roll number."
                    primaryAction={{
                      label: 'Clear search',
                      onClick: () => setUserSearch(''),
                    }}
                  />
                ) : (
                  <>
                    {/* Mobile User Cards (< md) */}
                    <div className="space-y-3 md:hidden">
                      {filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
                                <span className="truncate">{u.full_name || 'Campus User'}</span>
                                {u.is_platform_admin && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800 dark:bg-orange-950/70 dark:text-orange-300">
                                    <ShieldCheck className="h-2.5 w-2.5" />
                                    Admin
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-xs text-stone-500 dark:text-stone-400">
                                {u.email}
                                {u.roll_number ? ` · ${u.roll_number}` : ''}
                              </div>
                            </div>
                            <span className="tabular-nums shrink-0 text-[11px] text-stone-400">
                              {new Date(u.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {u.memberships.length === 0 ? (
                              <span className="text-xs text-stone-400">No organizations yet</span>
                            ) : (
                              u.memberships.map((m) => (
                                <Link
                                  key={m.member_id}
                                  to={`/orgs/${m.organization_id}/members`}
                                  className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-orange-300 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                                >
                                  {m.organization_name}
                                  {m.role === 'org_admin' ? ' · Admin' : ''}
                                </Link>
                              ))
                            )}
                            {u.pending_requests_count > 0 && (
                              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {u.pending_requests_count} pending
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenAssign(u)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition-colors hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-800 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Add to organization</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Users Table (>= md) */}
                    <div className="hidden overflow-x-auto rounded-2xl border border-stone-200/90 bg-white md:block dark:border-stone-800 dark:bg-stone-900">
                      <table className="tabular-nums w-full text-left text-sm">
                        <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                          <tr>
                            <th className="py-3 pl-5 pr-4">User</th>
                            <th className="px-3 py-3">Role</th>
                            <th className="px-3 py-3">Organizations</th>
                            <th className="px-3 py-3">Joined</th>
                            <th className="py-3 pl-3 pr-5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                          {filteredUsers.map((u) => (
                            <tr
                              key={u.id}
                              className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-950/40"
                            >
                              <td className="py-3.5 pl-5 pr-4">
                                <div className="font-medium text-stone-900 dark:text-stone-100">
                                  {u.full_name || 'Campus User'}
                                </div>
                                <div className="text-xs text-stone-500 dark:text-stone-400">
                                  {u.email}
                                  {u.roll_number ? ` · ${u.roll_number}` : ''}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 text-xs">
                                {u.is_platform_admin ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 font-semibold text-orange-800 dark:bg-orange-950/70 dark:text-orange-300">
                                    <ShieldCheck className="h-3 w-3" />
                                    Platform admin
                                  </span>
                                ) : (
                                  <span className="inline-flex rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                                    Student
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-xs">
                                <div className="flex flex-wrap gap-1.5">
                                  {u.memberships.length === 0 ? (
                                    <span className="text-stone-400">None yet</span>
                                  ) : (
                                    u.memberships.map((m) => (
                                      <Link
                                        key={m.member_id}
                                        to={`/orgs/${m.organization_id}/members`}
                                        className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-orange-300 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                                      >
                                        {m.organization_name}
                                        {m.role === 'org_admin' ? ' · Admin' : ''}
                                      </Link>
                                    ))
                                  )}
                                  {u.pending_requests_count > 0 && (
                                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                      {u.pending_requests_count} pending
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 text-xs text-stone-500 dark:text-stone-400">
                                {new Date(u.created_at).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 pl-3 pr-5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssign(u)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-800 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:border-orange-800 dark:hover:bg-orange-950/40"
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  <span>Add to org</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Assign User to Organization Modal */}
      {assignTarget && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setAssignTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-user-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAssignSubmit}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="assign-user-title"
                  className="ts-title text-base text-stone-900 dark:text-stone-100"
                >
                  Add {assignTarget.full_name || assignTarget.email}
                </h3>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {assignTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {availableOrgsForAssign.length === 0 ? (
              <p className="mt-4 rounded-xl bg-stone-50 p-3 text-xs text-stone-600 dark:bg-stone-950 dark:text-stone-400">
                This user already belongs to every active organization.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="assign-org-select"
                    className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Organization
                  </label>
                  <select
                    id="assign-org-select"
                    required
                    value={assignOrgId}
                    onChange={(e) => setAssignOrgId(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                  >
                    {availableOrgsForAssign.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.org_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="assign-role-select"
                    className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Role
                  </label>
                  <select
                    id="assign-role-select"
                    value={assignRole}
                    onChange={(e) => setAssignRole(e.target.value as OrgRole)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                  >
                    <option value="member">Member</option>
                    <option value="org_admin">Org Admin</option>
                  </select>
                </div>

                <div className="flex items-center gap-5 pt-1 text-xs font-medium text-stone-700 dark:text-stone-300">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={assignRole === 'org_admin' || assignCanUpload}
                      disabled={assignRole === 'org_admin'}
                      onChange={(e) => setAssignCanUpload(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-orange-600"
                    />
                    Can upload
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={assignRole === 'org_admin' || assignCanShare}
                      disabled={assignRole === 'org_admin'}
                      onChange={(e) => setAssignCanShare(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-orange-600"
                    />
                    Can share links
                  </label>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              {availableOrgsForAssign.length > 0 && (
                <button
                  type="submit"
                  disabled={assigning}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{assigning ? 'Adding...' : 'Add user'}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
