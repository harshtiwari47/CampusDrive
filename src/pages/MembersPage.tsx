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
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5 dark:border-stone-800">
          <div>
            <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              Members
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Manage access and upload/share permissions for {activeOrg?.name || 'this tenant'}.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600 tabular-nums dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
            <Users className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddMember}
            className="grid gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:grid-cols-12 sm:items-end dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="invite-member-email"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Registered user email
              </label>
              <input
                id="invite-member-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="member@abes.ac.in"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="invite-member-role"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Role
              </label>
              <select
                id="invite-member-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
              >
                <option value="member">Member</option>
                <option value="org_admin">Org Admin</option>
              </select>
            </div>

            <div className="flex items-center gap-5 pb-2 sm:col-span-3">
              <label
                htmlFor="invite-can-upload"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                <input
                  id="invite-can-upload"
                  type="checkbox"
                  checked={inviteRole === 'org_admin' || canUpload}
                  disabled={inviteRole === 'org_admin'}
                  onChange={(e) => setCanUpload(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-orange-600"
                />
                Upload
              </label>
              <label
                htmlFor="invite-can-share"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                <input
                  id="invite-can-share"
                  type="checkbox"
                  checked={inviteRole === 'org_admin' || canShare}
                  disabled={inviteRole === 'org_admin'}
                  onChange={(e) => setCanShare(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-orange-600"
                />
                Share
              </label>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={adding}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{adding ? 'Adding...' : 'Add member'}</span>
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-44 animate-pulse rounded-xl bg-stone-200/70 dark:bg-stone-900" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <table className="tabular-nums w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                <tr>
                  <th className="py-3 pl-5 pr-4">Member</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Upload</th>
                  <th className="px-3 py-3">Share</th>
                  <th className="px-3 py-3">Joined</th>
                  {isAdmin && <th className="py-3 pl-3 pr-5 text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-950/40"
                  >
                    <td className="py-3.5 pl-5 pr-4">
                      <div className="font-medium text-stone-900 dark:text-stone-100">
                        {m.profile.full_name || 'User'}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {m.profile.email}
                        {m.profile.roll_number ? ` · ${m.profile.roll_number}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      {isAdmin ? (
                        <select
                          aria-label={`Role for ${m.profile.full_name || m.profile.email}`}
                          value={m.role}
                          onChange={(e) =>
                            void handleUpdateMember(m, { role: e.target.value as OrgRole })
                          }
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                        >
                          <option value="member">Member</option>
                          <option value="org_admin">Org Admin</option>
                        </select>
                      ) : (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            m.role === 'org_admin'
                              ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                              : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                          }`}
                        >
                          {m.role === 'org_admin' ? 'Org Admin' : 'Member'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      {isAdmin ? (
                        <input
                          type="checkbox"
                          aria-label={`Upload permission for ${m.profile.full_name || m.profile.email}`}
                          checked={m.role === 'org_admin' || m.can_upload}
                          disabled={m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canUpload: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded accent-orange-600"
                        />
                      ) : (
                        <span
                          className={
                            m.can_upload
                              ? 'font-medium text-stone-900 dark:text-stone-100'
                              : 'text-stone-400'
                          }
                        >
                          {m.can_upload ? 'Allowed' : 'Disabled'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      {isAdmin ? (
                        <input
                          type="checkbox"
                          aria-label={`Share permission for ${m.profile.full_name || m.profile.email}`}
                          checked={m.role === 'org_admin' || m.can_share}
                          disabled={m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canShare: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded accent-orange-600"
                        />
                      ) : (
                        <span
                          className={
                            m.can_share
                              ? 'font-medium text-stone-900 dark:text-stone-100'
                              : 'text-stone-400'
                          }
                        >
                          {m.can_share ? 'Allowed' : 'Disabled'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-stone-500 dark:text-stone-400">
                      {new Date(m.joined_at).toLocaleDateString()}
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRemove(m)}
                          aria-label={`Remove ${m.profile.full_name || m.profile.email}`}
                          className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          title="Remove member"
                        >
                          <Trash2 className="h-4 w-4" />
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
