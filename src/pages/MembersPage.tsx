import type { MemberRecord, OrgRole } from '@shared/types';
import { Trash2, UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { memberships, profile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const isAdmin = Boolean(profile?.is_platform_admin || activeOrg?.role === 'org_admin');

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('member');
  const [canUpload, setCanUpload] = useState(true);
  const [canShare, setCanShare] = useState(true);
  const [adding, setAdding] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listMembers(orgId);
      setMembers(res.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members.');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !inviteEmail.trim()) return;
    setAdding(true);
    try {
      await api.addMember(orgId, {
        email: inviteEmail.trim(),
        role: inviteRole,
        canUpload,
        canShare,
      });
      setInviteEmail('');
      notify('Member added to organization.', 'success');
      await loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add member.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleUpdateMember = async (
    member: MemberRecord,
    patch: { role?: OrgRole; canUpload?: boolean; canShare?: boolean }
  ) => {
    if (!orgId) return;
    try {
      await api.updateMember(orgId, member.id, patch);
      notify('Member permissions updated.', 'success');
      await loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleRemove = async (member: MemberRecord) => {
    if (!orgId) return;
    const ok = await confirm({
      title: `Remove ${member.profile.full_name || member.profile.email}?`,
      description: 'They will immediately lose access to this organization’s files and metadata.',
      confirmLabel: 'Remove member',
    });
    if (!ok) return;
    try {
      await api.removeMember(orgId, member.id);
      notify('Member removed.', 'success');
      await loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove member.', 'error');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Organization Members</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage tenant membership and granular upload/sharing permissions.
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddMember}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12 sm:items-end dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Registered User Email
              </label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="member@abes.ac.in"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Role
              </label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="member">Member</option>
                <option value="org_admin">Org Admin</option>
              </select>
            </div>

            <div className="flex items-center gap-4 pb-2 sm:col-span-3">
              <label className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={inviteRole === 'org_admin' || canUpload}
                  disabled={inviteRole === 'org_admin'}
                  onChange={(e) => setCanUpload(e.target.checked)}
                />
                Upload
              </label>
              <label className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={inviteRole === 'org_admin' || canShare}
                  disabled={inviteRole === 'org_admin'}
                  onChange={(e) => setCanShare(e.target.checked)}
                />
                Share
              </label>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={adding}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{adding ? 'Adding...' : 'Add Member'}</span>
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        ) : members.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <Users className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-medium">No members yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Member</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Upload</th>
                  <th className="px-4 py-2.5">Share</th>
                  <th className="px-4 py-2.5">Joined</th>
                  {isAdmin && <th className="px-4 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {m.profile.full_name || 'User'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {m.profile.email}
                        {m.profile.roll_number ? ` · ${m.profile.roll_number}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {isAdmin ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            void handleUpdateMember(m, { role: e.target.value as OrgRole })
                          }
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="member">Member</option>
                          <option value="org_admin">Org Admin</option>
                        </select>
                      ) : (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
                          {m.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {isAdmin ? (
                        <input
                          type="checkbox"
                          checked={m.role === 'org_admin' || m.can_upload}
                          disabled={m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canUpload: e.target.checked })
                          }
                        />
                      ) : m.can_upload ? (
                        'Allowed'
                      ) : (
                        'Read-only'
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {isAdmin ? (
                        <input
                          type="checkbox"
                          checked={m.role === 'org_admin' || m.can_share}
                          disabled={m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canShare: e.target.checked })
                          }
                        />
                      ) : m.can_share ? (
                        'Allowed'
                      ) : (
                        'Disabled'
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(m.joined_at).toLocaleDateString()}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRemove(m)}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                          title="Remove member"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
