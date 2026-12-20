import type {
  FileCategory,
  FileItem,
  Folder,
  ShareDuration,
  SortField,
  SortOrder,
} from '@shared/types';
import {
  formatBytes,
  SHARE_DURATION_LABELS,
  validateFileUploadInput,
} from '@shared/validation';
import {
  ArrowDownUp,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileArchive,
  FileText,
  FileVideo,
  Folder as FolderIcon,
  FolderPlus,
  History,
  LayoutGrid,
  List,
  Search,
  Share2,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api, uploadFileWithProgress } from '@/lib/api';

function FileIcon({ mime, name }: { mime: string; name: string }) {
  const m = mime.toLowerCase();
  const n = name.toLowerCase();
  if (m.startsWith('image/')) return <FileImage className="h-5 w-5 text-emerald-500" />;
  if (m.startsWith('video/') || m.startsWith('audio/'))
    return <FileVideo className="h-5 w-5 text-violet-500" />;
  if (m.includes('zip') || m.includes('tar') || n.endsWith('.zip'))
    return <FileArchive className="h-5 w-5 text-amber-500" />;
  if (/\.(ts|tsx|js|py|java|cpp|json|sql|md)$/.test(n))
    return <FileCode2 className="h-5 w-5 text-sky-500" />;
  return <FileText className="h-5 w-5 text-indigo-500" />;
}

export function FileExplorerPage() {
  const { orgId, folderId } = useParams<{ orgId: string; folderId?: string }>();
  const navigate = useNavigate();
  const { memberships, profile, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const canUpload = Boolean(
    activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_upload)
  );
  const canShare = Boolean(
    activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_share)
  );
  const isOrgAdmin = Boolean(activeOrg && activeOrg.role === 'org_admin');

  const [tab, setTab] = useState<'browse' | 'recent' | 'starred'>('browse');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FileCategory>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const [allFolders, setAllFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    fileName: string;
    percent: number;
  } | null>(null);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [shareTarget, setShareTarget] = useState<FileItem | null>(null);
  const [shareDuration, setShareDuration] = useState<ShareDuration>('24h');
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [creatingShare, setCreatingShare] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadExplorer = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const [foldersRes, filesRes] = await Promise.all([
        api.listFolders(orgId),
        api.listFiles({
          organizationId: orgId,
          folderId: tab === 'browse' ? folderId || null : undefined,
          search: search.trim() || undefined,
          category,
          sort: sortField,
          order: sortOrder,
          starred: tab === 'starred',
          recent: tab === 'recent',
        }),
      ]);
      setAllFolders(foldersRes.folders);
      setFiles(filesRes.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load files.');
    } finally {
      setLoading(false);
    }
  }, [orgId, folderId, tab, search, category, sortField, sortOrder]);

  useEffect(() => {
    loadExplorer();
  }, [loadExplorer]);

  const currentFolders =
    tab === 'browse' && !search.trim() && category === 'all'
      ? allFolders.filter((f) => (folderId ? f.parent_id === folderId : f.parent_id === null))
      : [];

  // Build folder breadcrumbs
  const breadcrumbs: Folder[] = [];
  if (folderId) {
    const byId = new Map(allFolders.map((f) => [f.id, f]));
    let cursor = byId.get(folderId);
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      breadcrumbs.unshift(cursor);
      cursor = cursor.parent_id ? byId.get(cursor.parent_id) : undefined;
    }
  }

  const performUpload = async (fileList: FileList | File[]) => {
    if (!orgId || !canUpload) return;
    const selected = Array.from(fileList);
    for (const file of selected) {
      const check = validateFileUploadInput({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      });
      if (!check.valid) {
        notify(check.error, 'error');
        continue;
      }

      let preparedFileId = '';
      let preparedVersionId = '';
      try {
        setUploadProgress({ fileName: file.name, percent: 5 });
        const prepared = await api.prepareFileUpload({
          organizationId: orgId,
          folderId: tab === 'browse' ? folderId || null : null,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });
        preparedFileId = prepared.file_id;
        preparedVersionId = prepared.version_id;

        await uploadFileWithProgress(prepared.signed_upload_url, file, (pct) => {
          setUploadProgress({ fileName: file.name, percent: Math.max(10, Math.min(95, pct)) });
        });

        await api.commitVersion(preparedFileId, preparedVersionId);
        setUploadProgress({ fileName: file.name, percent: 100 });
        notify(`Uploaded "${file.name}" (${formatBytes(file.size)}).`, 'success');
      } catch (err) {
        if (preparedFileId && preparedVersionId) {
          await api.abortVersion(preparedFileId, preparedVersionId).catch(() => undefined);
        }
        notify(err instanceof Error ? err.message : `Upload failed for ${file.name}.`, 'error');
      } finally {
        setUploadProgress(null);
      }
    }
    await Promise.all([loadExplorer(), refreshProfile()]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void performUpload(e.dataTransfer.files);
    }
  };

  const handleCreateFolder = async () => {
    if (!orgId || !newFolderName.trim()) return;
    try {
      await api.createFolder({
        organizationId: orgId,
        parentId: folderId || null,
        name: newFolderName.trim(),
      });
      setNewFolderName('');
      setNewFolderOpen(false);
      notify('Folder created.', 'success');
      await loadExplorer();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not create folder.', 'error');
    }
  };

  const handleDeleteFolder = async (folder: Folder) => {
    const ok = await confirm({
      title: `Delete folder "${folder.name}"?`,
      description: 'Only empty folders can be deleted. This action cannot be undone.',
      confirmLabel: 'Delete folder',
    });
    if (!ok) return;
    try {
      await api.deleteFolder(folder.id);
      notify(`Deleted folder "${folder.name}".`, 'success');
      await loadExplorer();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete folder.', 'error');
    }
  };

  const handleDownload = async (file: FileItem) => {
    try {
      const res = await api.getFileDownloadUrl(file.id);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleToggleStar = async (file: FileItem) => {
    try {
      await api.updateFile(file.id, { isStarred: !file.is_starred });
      setFiles((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, is_starred: !f.is_starred } : f))
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update star status.', 'error');
    }
  };

  const handleDeleteFile = async (file: FileItem) => {
    const ok = await confirm({
      title: `Delete "${file.name}"?`,
      description:
        'This permanently deletes the file, all of its version history objects in cloud storage, and active share links, reclaiming its consumed quota.',
      confirmLabel: 'Delete permanently',
    });
    if (!ok) return;

    try {
      const res = await api.deleteFile(file.id);
      notify(
        `Deleted "${file.name}" and reclaimed ${formatBytes(res.reclaimedBytes)}.`,
        'success'
      );
      await Promise.all([loadExplorer(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete file.', 'error');
    }
  };

  const handleCreateShare = async () => {
    if (!shareTarget) return;
    setCreatingShare(true);
    try {
      const res = await api.createShareLink(shareTarget.id, shareDuration);
      setGeneratedShareUrl(res.shareUrl);
      notify('Expiring share link generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create share link.', 'error');
    } finally {
      setCreatingShare(false);
    }
  };

  const copyShareUrl = async () => {
    if (!generatedShareUrl) return;
    await navigator.clipboard.writeText(generatedShareUrl);
    notify('Share link copied to clipboard.', 'success');
  };

  return (
    <AppShell>
      <div
        className="space-y-5"
        onDragOver={(e) => {
          e.preventDefault();
          if (canUpload) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        {/* Top Toolbar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">File Explorer</h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Objects stored under <code className="font-mono">organizations/{orgId}/files/</code>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canUpload && (
              <>
                <button
                  type="button"
                  onClick={() => setNewFolderOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>New Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <UploadCloud className="h-4 w-4" />
                  <span>Upload File</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void performUpload(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </>
            )}
          </div>
        </div>

        {/* Upload progress banner */}
        {uploadProgress && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-900 dark:text-indigo-200">
              <span>Uploading {uploadProgress.fileName}...</span>
              <span>{uploadProgress.percent}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-indigo-200 dark:bg-indigo-900">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${uploadProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Drag overlay indicator */}
        {isDragging && (
          <div className="rounded-xl border-2 border-dashed border-indigo-500 bg-indigo-50/80 p-6 text-center text-sm font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
            Drop files here to upload into {breadcrumbs[breadcrumbs.length - 1]?.name || 'Root'}
          </div>
        )}

        {/* Tabs, Search, Filter, Sort, View */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setTab('browse')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'browse'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                All Files
              </button>
              <button
                type="button"
                onClick={() => setTab('recent')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'recent'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Clock className="h-3 w-3" />
                Recent
              </button>
              <button
                type="button"
                onClick={() => setTab('starred')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'starred'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Star className="h-3 w-3" />
                Starred
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search files..."
                  className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs outline-none focus:border-indigo-500 sm:w-56 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FileCategory)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">All types</option>
                <option value="document">Documents</option>
                <option value="image">Images</option>
                <option value="code">Code & Data</option>
                <option value="archive">Archives</option>
                <option value="media">Media</option>
              </select>

              <select
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="date">Sort: Date</option>
                <option value="name">Sort: Name</option>
                <option value="size">Sort: Size</option>
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800"
                title="Toggle sort direction"
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span>{sortOrder === 'asc' ? 'Asc' : 'Desc'}</span>
              </button>

              <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`rounded-md p-1 ${
                    viewMode === 'list'
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'text-slate-500'
                  }`}
                  title="List view"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`rounded-md p-1 ${
                    viewMode === 'grid'
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'text-slate-500'
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Breadcrumbs */}
          {tab === 'browse' && (
            <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <button
                type="button"
                onClick={() => navigate(`/orgs/${orgId}/files`)}
                className="font-medium hover:text-indigo-600 dark:hover:text-indigo-400"
              >
                Root
              </button>
              {breadcrumbs.map((b) => (
                <div key={b.id} className="flex items-center gap-1">
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => navigate(`/orgs/${orgId}/files/folder/${b.id}`)}
                    className="font-medium hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    {b.name}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        ) : currentFolders.length === 0 && files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-700 dark:bg-slate-900">
            <UploadCloud className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-sm font-semibold">No files or folders here</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {canUpload
                ? 'Drag and drop files here or click "Upload File" to add content to this vault.'
                : 'No files match the current filter.'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {currentFolders.map((folder) => (
              <div
                key={folder.id}
                className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-600"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/orgs/${orgId}/files/folder/${folder.id}`)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <FolderIcon className="h-5 w-5 shrink-0 text-amber-500" />
                  <span className="truncate text-sm font-medium">{folder.name}</span>
                </button>
                {isOrgAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteFolder(folder)}
                    className="rounded p-1 text-slate-400 opacity-0 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                    title="Delete folder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            {files.map((file) => {
              const canDelete = isOrgAdmin || file.created_by === profile?.id;
              return (
                <div
                  key={file.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <FileIcon mime={file.mime_type} name={file.name} />
                      <button
                        type="button"
                        onClick={() => void handleToggleStar(file)}
                        className="rounded p-1 text-slate-400 hover:text-amber-500"
                        title="Toggle star"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            file.is_starred ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <Link
                      to={`/orgs/${orgId}/files/${file.id}`}
                      className="mt-3 block truncate text-sm font-medium hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      {file.name}
                    </Link>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {formatBytes(file.size_bytes)} · v{file.current_version_number}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDownload(file)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <Link
                        to={`/orgs/${orgId}/files/${file.id}/versions`}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Version history"
                      >
                        <History className="h-3.5 w-3.5" />
                      </Link>
                      {canShare && (
                        <button
                          type="button"
                          onClick={() => {
                            setShareTarget(file);
                            setGeneratedShareUrl(null);
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Share"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteFile(file)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        title="Delete file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">Modified</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {currentFolders.map((folder) => (
                  <tr
                    key={folder.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/orgs/${orgId}/files/folder/${folder.id}`)}
                        className="flex items-center gap-2.5 font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                      >
                        <FolderIcon className="h-4 w-4 text-amber-500" />
                        <span>{folder.name}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-400">Folder</td>
                    <td className="px-4 py-2.5 text-xs text-slate-400">—</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(folder.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {isOrgAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteFolder(folder)}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

                {files.map((file) => {
                  const canDelete = isOrgAdmin || file.created_by === profile?.id;
                  return (
                    <tr
                      key={file.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleStar(file)}
                            className="text-slate-400 hover:text-amber-500"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                file.is_starred ? 'fill-amber-400 text-amber-400' : ''
                              }`}
                            />
                          </button>
                          <FileIcon mime={file.mime_type} name={file.name} />
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}`}
                            className="font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                          >
                            {file.name}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                        v{file.current_version_number}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {formatBytes(file.size_bytes)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(file.updated_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDownload(file)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Download"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}/versions`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Versions"
                          >
                            <History className="h-3.5 w-3.5" />
                          </Link>
                          {canShare && (
                            <button
                              type="button"
                              onClick={() => {
                                setShareTarget(file);
                                setGeneratedShareUrl(null);
                              }}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Share link"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteFile(file)}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Create Folder</h3>
              <button type="button" onClick={() => setNewFolderOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Semester Notes"
              className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreateFolder()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Link Modal */}
      {shareTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Share "{shareTarget.name}"</h3>
              <button type="button" onClick={() => setShareTarget(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Creates a 256-bit random token link (only its SHA-256 hash is persisted). Downloads use short-lived 60s signed URLs.
            </p>

            {!generatedShareUrl ? (
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Link Expiration
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['1h', '24h', '7d', '30d'] as ShareDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setShareDuration(dur)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                        shareDuration === dur
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {SHARE_DURATION_LABELS[dur]}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShareTarget(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={creatingShare}
                    onClick={() => void handleCreateShare()}
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {creatingShare ? 'Generating...' : 'Generate Link'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="text"
                    readOnly
                    value={generatedShareUrl}
                    className="flex-1 bg-transparent font-mono text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void copyShareUrl()}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShareTarget(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                  >
                    Done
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
