import type { MemberRecord, OrgRole } from '@shared/types';
import { Trash2, UserPlus } from 'lucide-react';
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
      notify('Member added.', 'success');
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
      notify('Permissions updated.', 'success');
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
        <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <h1 className="ts-title text-2xl">Members</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {members.length} members in this organization
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddMember}
            className="grid gap-3 rounded-lg border border-zinc-200 p-4 sm:grid-cols-12 sm:items-end dark:border-zinc-800"
          >
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Registered user email
              </label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="member@abes.ac.in"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Role
              </label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="member">Member</option>
                <option value="org_admin">Org Admin</option>
              </select>
            </div>

            <div className="flex items-center gap-4 pb-1.5 sm:col-span-3">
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
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{adding ? 'Adding...' : 'Add member'}</span>
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-40 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
        ) : error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-zinc-200 dark:border-zinc-800">
            <table className="tabular-nums w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="py-2.5 pr-4">Member</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Upload</th>
                  <th className="px-3 py-2.5">Share</th>
                  <th className="px-3 py-2.5">Joined</th>
                  {isAdmin && <th className="py-2.5 pl-3 text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        {m.profile.full_name || 'User'}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {m.profile.email}
                        {m.profile.roll_number ? ` · ${m.profile.roll_number}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {isAdmin ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            void handleUpdateMember(m, { role: e.target.value as OrgRole })
                          }
                          className="rounded border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <option value="member">Member</option>
                          <option value="org_admin">Org Admin</option>
                        </select>
                      ) : (
                        <span className="text-xs">
                          {m.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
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
                        'Disabled'
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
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
                    <td className="px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                      {new Date(m.joined_at).toLocaleDateString()}
                    </td>
                    {isAdmin && (
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRemove(m)}
                          className="rounded p-1.5 text-zinc-400 hover:text-rose-600"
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
