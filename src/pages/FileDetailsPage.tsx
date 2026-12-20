import type { FileItem, Folder, ShareDuration } from '@shared/types';
import { formatBytes, SHARE_DURATION_LABELS } from '@shared/validation';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  History,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

export function FileDetailsPage() {
  const { orgId, fileId } = useParams<{ orgId: string; fileId: string }>();
  const navigate = useNavigate();
  const { memberships, profile, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const isOrgAdmin = Boolean(activeOrg && activeOrg.role === 'org_admin');
  const canShare = Boolean(activeOrg && (isOrgAdmin || activeOrg.can_share));

  const [file, setFile] = useState<FileItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Folder[]>([]);
  const [versionsCount, setVersionsCount] = useState(1);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [moveFolderId, setMoveFolderId] = useState('');

  const [shareOpen, setShareOpen] = useState(false);
  const [shareDuration, setShareDuration] = useState<ShareDuration>('24h');
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    if (!fileId || !orgId) return;
    setLoading(true);
    setError(null);
    try {
      const [details, foldersRes] = await Promise.all([
        api.getFileDetails(fileId),
        api.listFolders(orgId),
      ]);
      setFile(details.file);
      setBreadcrumbs(details.breadcrumbs);
      setVersionsCount(details.versionsCount);
      setFolders(foldersRes.folders);
      setDraftName(details.file.name);
      setMoveFolderId(details.file.folder_id || '');

      if (details.file.mime_type.startsWith('image/')) {
        const dl = await api.getFileDownloadUrl(fileId).catch(() => null);
        if (dl) setPreviewUrl(dl.url);
      } else {
        setPreviewUrl(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load file details.');
    } finally {
      setLoading(false);
    }
  }, [fileId, orgId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    if (!shareOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shareOpen]);

  const canEdit = Boolean(file && (isOrgAdmin || file.created_by === profile?.id));

  const handleDownload = async () => {
    if (!file) return;
    try {
      const res = await api.getFileDownloadUrl(file.id);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleSaveRename = async () => {
    if (!file || !draftName.trim()) return;
    try {
      const res = await api.updateFile(file.id, { name: draftName.trim() });
      setFile(res.file);
      setRenaming(false);
      notify('File renamed.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rename failed.', 'error');
    }
  };

  const handleMove = async (targetFolderId: string) => {
    if (!file) return;
    try {
      await api.updateFile(file.id, { folderId: targetFolderId || null });
      notify('File moved.', 'success');
      await loadDetails();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Move failed.', 'error');
    }
  };

  const handleToggleStar = async () => {
    if (!file) return;
    try {
      const res = await api.updateFile(file.id, { isStarred: !file.is_starred });
      setFile(res.file);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update star.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!file) return;
    const ok = await confirm({
      title: `Delete "${file.name}"?`,
      description: 'All versions and share links for this file will be permanently deleted.',
      confirmLabel: 'Delete file',
    });
    if (!ok) return;
    try {
      await api.deleteFile(file.id);
      await refreshProfile();
      notify('File deleted.', 'success');
      navigate(`/orgs/${orgId}/files`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleShare = async () => {
    if (!file) return;
    try {
      const res = await api.createShareLink(file.id, shareDuration);
      setShareUrl(res.shareUrl);
      notify('Share link created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not create share link.', 'error');
    }
  };

  return (
    <AppShell>
      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800" />
      ) : error || !file ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error || 'File not found.'}
        </div>
      ) : (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <Link
                to={
                  file.folder_id
                    ? `/orgs/${orgId}/files/folder/${file.folder_id}`
                    : `/orgs/${orgId}/files`
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Files</span>
              </Link>
              <div className="flex items-center gap-2">
                {renaming ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="File name"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-base font-semibold outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-900"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveRename()}
                      aria-label="Save name"
                      className="rounded-lg bg-orange-600 p-1.5 text-white hover:bg-orange-700"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenaming(false);
                        setDraftName(file.name);
                      }}
                      aria-label="Cancel rename"
                      className="rounded-lg border border-stone-200 bg-white p-1.5 dark:border-stone-700 dark:bg-stone-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="ts-title text-xl">{file.name}</h1>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setRenaming(true)}
                        className="rounded-md p-1 text-stone-400 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                        title="Rename file"
                        aria-label="Rename file"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                Root{breadcrumbs.map((b) => ` / ${b.name}`).join('')} / {file.name}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleStar()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-800"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    file.is_starred ? 'fill-amber-400 text-amber-400' : 'text-stone-400'
                  }`}
                />
                <span>{file.is_starred ? 'Starred' : 'Star'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-orange-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
              <Link
                to={`/orgs/${orgId}/files/${file.id}/versions`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-800"
              >
                <History className="h-3.5 w-3.5" />
                <span>Versions ({versionsCount})</span>
              </Link>
              {canShare && (
                <button
                  type="button"
                  onClick={() => {
                    setShareOpen(true);
                    setShareUrl(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-stone-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="ts-title text-sm">Preview</h2>
              {previewUrl ? (
                <div className="mt-4 overflow-hidden rounded-lg border border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                  <img
                    src={previewUrl}
                    alt={file.name}
                    className="mx-auto max-h-96 object-contain"
                  />
                </div>
              ) : (
                <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-200 py-16 text-center dark:border-stone-800">
                  <div className="rounded-full bg-orange-50 p-3 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                    <FileText className="h-7 w-7" />
                  </div>
                  <p className="mt-3 text-sm font-medium">{file.name}</p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    {file.mime_type} · Signed download URL valid for 60 seconds
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="ts-title text-sm">Details</h2>
              <dl className="tabular-nums divide-y divide-stone-100 text-xs dark:divide-stone-800">
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">Current version</dt>
                  <dd className="font-mono font-medium">v{file.current_version_number}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">Size</dt>
                  <dd className="font-mono">{formatBytes(file.size_bytes)}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">MIME type</dt>
                  <dd className="truncate font-mono">{file.mime_type}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">Uploaded by</dt>
                  <dd className="truncate">
                    {file.uploader?.full_name || file.uploader?.email || 'Member'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">Created</dt>
                  <dd>{new Date(file.created_at).toLocaleDateString()}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-stone-500 dark:text-stone-400">Modified</dt>
                  <dd>{new Date(file.updated_at).toLocaleDateString()}</dd>
                </div>
              </dl>

              {canEdit && (
                <div className="border-t border-stone-100 pt-4 dark:border-stone-800">
                  <label
                    htmlFor="move-folder-select"
                    className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Move to folder
                  </label>
                  <select
                    id="move-folder-select"
                    value={moveFolderId}
                    onChange={(e) => {
                      setMoveFolderId(e.target.value);
                      void handleMove(e.target.value);
                    }}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs outline-none focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950"
                  >
                    <option value="">Root</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {shareOpen && file && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setShareOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="details-share-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between">
              <h3 id="details-share-title" className="ts-title text-sm">
                Create share link
              </h3>
              <button type="button" onClick={() => setShareOpen(false)} aria-label="Close">
                <X className="h-4 w-4 text-stone-400" />
              </button>
            </div>
            {!shareUrl ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['1h', '24h', '7d', '30d'] as ShareDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setShareDuration(dur)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                        shareDuration === dur
                          ? 'border-orange-600 bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                          : 'border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {SHARE_DURATION_LABELS[dur]}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShareOpen(false)}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium dark:border-stone-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-orange-700"
                  >
                    Create link
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 p-2 dark:border-stone-700 dark:bg-stone-950">
                  <input
                    readOnly
                    aria-label="Share URL"
                    value={shareUrl}
                    className="flex-1 bg-transparent font-mono text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(shareUrl);
                      notify('Copied share link.', 'success');
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-orange-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-orange-700"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
