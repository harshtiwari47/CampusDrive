import type { JoinRequestRecord, JoinRequestStatus, MemberRecord, OrgRole } from '@shared/types';
import {
  Check,
  Clock,
  Inbox,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { memberships, profile, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const isAdmin = Boolean(profile?.is_platform_admin || activeOrg?.role === 'org_admin');

  const [tab, setTab] = useState<'members' | 'requests'>('members');
  const [reqFilter, setReqFilter] = useState<'all' | JoinRequestStatus>('pending');

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [requests, setRequests] = useState<JoinRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('member');
  const [canUpload, setCanUpload] = useState(true);
  const [canShare, setCanShare] = useState(true);
  const [adding, setAdding] = useState(false);

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<JoinRequestRecord | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const loadData = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const [memRes, reqRes] = await Promise.all([
        api.listMembers(orgId),
        isAdmin ? api.listJoinRequests(orgId, 'all') : Promise.resolve({ requests: [] }),
      ]);
      setMembers(memRes.members);
      setRequests(reqRes.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members.');
    } finally {
      setLoading(false);
    }
  }, [orgId, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!rejectTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRejectTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rejectTarget]);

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
      await Promise.all([loadData(), refreshProfile()]);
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
      await loadData();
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
      await Promise.all([loadData(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove member.', 'error');
    }
  };

  const handleApprove = async (req: JoinRequestRecord) => {
    if (!orgId || reviewingId) return;
    setReviewingId(req.id);
    try {
      await api.reviewJoinRequest(orgId, req.id, {
        decision: 'approve',
        role: 'member',
        canUpload: true,
        canShare: true,
      });
      notify(`${req.profile.full_name || req.profile.email} approved and added.`, 'success');
      await Promise.all([loadData(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not approve request.', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !rejectTarget || reviewingId) return;
    setReviewingId(rejectTarget.id);
    try {
      await api.reviewJoinRequest(orgId, rejectTarget.id, {
        decision: 'reject',
        reviewNote: rejectNote.trim() || undefined,
      });
      notify('Request declined.', 'success');
      setRejectTarget(null);
      setRejectNote('');
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not decline request.', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const filteredRequests = requests.filter((r) => reqFilter === 'all' || r.status === reqFilter);

  return (
    <AppShell>
      <div className="animate-fade-in space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/90 pb-5 dark:border-stone-800">
          <div>
            <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Members
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              {isAdmin
                ? `Invite users, approve student join requests, and manage permissions for ${activeOrg?.name || 'this workspace'}.`
                : `View team members and roles in ${activeOrg?.name || 'this workspace'}.`}
            </p>
          </div>
          <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
            <Users className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
        </div>

        {/* Highlight banner for Org Admins when students are waiting */}
        {isAdmin && pendingRequests.length > 0 && tab === 'members' && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/75 px-4 py-3.5 sm:flex-row sm:items-center dark:border-orange-900/60 dark:bg-orange-950/35">
            <div className="flex items-center gap-2.5 text-xs text-orange-950 dark:text-orange-200">
              <Clock className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
              <span>
                <span className="font-semibold">
                  {pendingRequests.length}{' '}
                  {pendingRequests.length === 1 ? 'student is' : 'students are'} waiting
                </span>{' '}
                to join {activeOrg?.name || 'this organization'}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTab('requests');
                setReqFilter('pending');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Review requests</span>
            </button>
          </div>
        )}

        {/* Section Tabs (Admin sees Join requests tab) */}
        {isAdmin && (
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === 'members'
                  ? 'bg-stone-900 text-white dark:bg-orange-600'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Members ({members.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === 'requests'
                  ? 'bg-stone-900 text-white dark:bg-orange-600'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Join requests</span>
              {pendingRequests.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    tab === 'requests'
                      ? 'bg-orange-500 text-white dark:bg-stone-950/30'
                      : 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                  }`}
                >
                  {pendingRequests.length}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Invite Form on Members Tab */}
        {isAdmin && tab === 'members' && (
          <form
            onSubmit={handleAddMember}
            className="grid gap-4 rounded-2xl border border-stone-200/90 bg-white p-5 sm:grid-cols-12 sm:items-end dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="invite-member-email"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Invite registered user by email
              </label>
              <input
                id="invite-member-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="student@abes.ac.in"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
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
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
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
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{adding ? 'Adding...' : 'Add member'}</span>
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-900" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : tab === 'requests' && isAdmin ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setReqFilter(status)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      reqFilter === status
                        ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                        : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                    }`}
                  >
                    {status === 'rejected' ? 'Declined' : status}
                  </button>
                ))}
              </div>
              <span className="tabular-nums text-xs text-stone-500">
                {filteredRequests.length}{' '}
                {filteredRequests.length === 1 ? 'request' : 'requests'}
              </span>
            </div>

            {filteredRequests.length === 0 ? (
              <EmptyStateBox
                variant="orgs"
                compact
                title={
                  reqFilter === 'pending'
                    ? 'No pending join requests'
                    : 'No matching join requests'
                }
                description="When students discover this club or department and click Apply to join, their requests will appear right here."
              />
            ) : (
              <div className="space-y-3">
                {filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-4 sm:flex-row sm:items-center dark:border-stone-800 dark:bg-stone-900"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          {req.profile?.full_name || 'Student'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                            req.status === 'pending'
                              ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : req.status === 'approved'
                                ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {req.status === 'rejected' ? 'Declined' : req.status}
                        </span>
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {req.profile?.email}
                        {req.profile?.roll_number ? ` · Roll ${req.profile.roll_number}` : ''} ·{' '}
                        Applied {new Date(req.created_at).toLocaleDateString()}
                      </div>
                      {req.message && (
                        <p className="mt-1.5 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-700 dark:bg-stone-950 dark:text-stone-300">
                          &ldquo;{req.message}&rdquo;
                        </p>
                      )}
                      {req.review_note && req.status !== 'pending' && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          Note: {req.review_note}
                        </p>
                      )}
                    </div>

                    {req.status === 'pending' && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={reviewingId === req.id}
                          onClick={() => {
                            setRejectTarget(req);
                            setRejectNote('');
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 sm:flex-none dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === req.id}
                          onClick={() => void handleApprove(req)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-50 sm:flex-none"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{reviewingId === req.id ? 'Saving...' : 'Approve'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Member Cards (< md) */}
            <div className="space-y-3 md:hidden">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-stone-900 dark:text-stone-100">
                        {m.profile.full_name || 'User'}
                      </div>
                      <div className="truncate text-xs text-stone-500 dark:text-stone-400">
                        {m.profile.email}
                        {m.profile.roll_number ? ` · ${m.profile.roll_number}` : ''}
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleRemove(m)}
                        aria-label={`Remove ${m.profile.full_name || m.profile.email}`}
                        className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs dark:border-stone-800">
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
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {m.role === 'org_admin' ? 'Org Admin' : 'Member'}
                      </span>
                    )}
                    <div className="flex items-center gap-3 text-stone-600 dark:text-stone-300">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={m.role === 'org_admin' || m.can_upload}
                          disabled={!isAdmin || m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canUpload: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded accent-orange-600"
                        />
                        Upload
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={m.role === 'org_admin' || m.can_share}
                          disabled={!isAdmin || m.role === 'org_admin'}
                          onChange={(e) =>
                            void handleUpdateMember(m, { canShare: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded accent-orange-600"
                        />
                        Share
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Member Table (>= md) */}
            <div className="hidden overflow-x-auto rounded-2xl border border-stone-200/90 bg-white md:block dark:border-stone-800 dark:bg-stone-900">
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
          </>
        )}
      </div>

      {/* Decline Join Request Modal */}
      {rejectTarget && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setRejectTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="decline-req-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmReject}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="decline-req-title"
                  className="ts-title text-base text-stone-900 dark:text-stone-100"
                >
                  Decline {rejectTarget.profile?.full_name || 'request'}?
                </h3>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  Optionally leave a short note explaining why. They can reapply later.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={2}
              maxLength={300}
              autoFocus
              aria-label="Decline note"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Please include your roll number and club team."
              className="mt-4 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewingId === rejectTarget.id}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Decline request
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
