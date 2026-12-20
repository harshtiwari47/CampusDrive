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
  MAX_FILE_SIZE_MB,
  SHARE_DURATION_LABELS,
  validateFileUploadInput,
} from '@shared/validation';
import {
  ArrowDownUp,
  ChevronRight,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  FileImage,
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
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api, uploadFileWithProgress } from '@/lib/api';

function FileIcon({ mime, name }: { mime: string; name: string }) {
  const m = mime.toLowerCase();
  const n = name.toLowerCase();
  if (m.startsWith('image/')) {
    return (
      <div className="rounded-md bg-stone-100 p-1.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
        <FileImage className="h-4 w-4" />
      </div>
    );
  }
  if (m.startsWith('video/') || m.startsWith('audio/')) {
    return (
      <div className="rounded-md bg-rose-50 p-1.5 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
        <FileVideo className="h-4 w-4" />
      </div>
    );
  }
  if (m.includes('zip') || m.includes('tar') || n.endsWith('.zip')) {
    return (
      <div className="rounded-md bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
        <FileArchive className="h-4 w-4" />
      </div>
    );
  }
  if (/\.(ts|tsx|js|py|java|cpp|json|sql|md)$/.test(n)) {
    return (
      <div className="rounded-md bg-stone-200/80 p-1.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
        <FileCode2 className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div className="rounded-md bg-orange-50 p-1.5 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
      <FileText className="h-4 w-4" />
    </div>
  );
}

export function FileExplorerPage() {
  const { orgId, folderId } = useParams<{ orgId: string; folderId?: string }>();
  const navigate = useNavigate();
  const { memberships, profile, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const canUpload = Boolean(activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_upload));
  const canShare = Boolean(activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_share));
  const isOrgAdmin = Boolean(activeOrg && activeOrg.role === 'org_admin');

  const [tab, setTab] = useState<'browse' | 'recent' | 'starred'>('browse');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<FileCategory>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const [allFolders, setAllFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ fileName: string; percent: number } | null>(
    null
  );

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [shareTarget, setShareTarget] = useState<FileItem | null>(null);
  const [shareDuration, setShareDuration] = useState<ShareDuration>('24h');
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [creatingShare, setCreatingShare] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const requestIdRef = useRef(0);

  // Debounce search queries to prevent firing an API request on every keystroke
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewFolderOpen(false);
        setShareTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadExplorer = useCallback(async () => {
    if (!orgId) return;
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const [foldersRes, filesRes] = await Promise.all([
        api.listFolders(orgId),
        api.listFiles({
          organizationId: orgId,
          folderId: tab === 'browse' ? folderId || null : undefined,
          search: debouncedSearch || undefined,
          category,
          sort: sortField,
          order: sortOrder,
          starred: tab === 'starred',
          recent: tab === 'recent',
        }),
      ]);
      if (reqId !== requestIdRef.current) return;
      setAllFolders(foldersRes.folders);
      setFiles(filesRes.files);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load files.');
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [orgId, folderId, tab, debouncedSearch, category, sortField, sortOrder]);

  useEffect(() => {
    loadExplorer();
  }, [loadExplorer]);

  const currentFolders =
    tab === 'browse' && !debouncedSearch && category === 'all'
      ? allFolders.filter((f) => (folderId ? f.parent_id === folderId : f.parent_id === null))
      : [];

  const filteredBytes = files.reduce((sum, f) => sum + Number(f.size_bytes), 0);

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
      description: 'Only empty folders can be deleted.',
      confirmLabel: 'Delete folder',
    });
    if (!ok) return;
    try {
      await api.deleteFolder(folder.id);
      notify(`Deleted "${folder.name}".`, 'success');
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
      notify(err instanceof Error ? err.message : 'Could not update star.', 'error');
    }
  };

  const handleDeleteFile = async (file: FileItem) => {
    const ok = await confirm({
      title: `Delete "${file.name}"?`,
      description:
        'Removes the file, all immutable versions in storage, and active share links, reclaiming its used quota.',
      confirmLabel: 'Delete file',
    });
    if (!ok) return;

    try {
      const res = await api.deleteFile(file.id);
      notify(`Deleted "${file.name}" (${formatBytes(res.reclaimedBytes)} reclaimed).`, 'success');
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
      notify('Share link created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create share link.', 'error');
    } finally {
      setCreatingShare(false);
    }
  };

  const copyShareUrl = async () => {
    if (!generatedShareUrl) return;
    await navigator.clipboard.writeText(generatedShareUrl);
    notify('Copied share link.', 'success');
  };

  return (
    <AppShell>
      <div
        className="space-y-6 animate-fade-in"
        onDragOver={(e) => {
          e.preventDefault();
          if (canUpload) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 sm:flex-row sm:items-end dark:border-stone-800">
          <div>
            <h1 className="ts-title text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              Files
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Browse folders, upload files, and create expiring share links.
            </p>
          </div>
          {canUpload && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Max {MAX_FILE_SIZE_MB} MB per file
              </span>
              <button
                type="button"
                onClick={() => setNewFolderOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>New folder</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload file</span>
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
            </div>
          )}
        </div>

        {uploadProgress && (
          <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className="tabular-nums flex justify-between text-xs font-medium text-stone-800 dark:text-stone-200">
              <span>Uploading {uploadProgress.fileName}</span>
              <span>{uploadProgress.percent}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
              <div
                className="progress-gpu h-full w-full rounded-full bg-orange-600 dark:bg-orange-500"
                style={{ transform: `scaleX(${uploadProgress.percent / 100})` }}
              />
            </div>
          </div>
        )}

        {isDragging && (
          <div className="rounded-xl border-2 border-dashed border-orange-500 bg-orange-50/70 p-6 text-center text-sm font-medium text-orange-700 dark:border-orange-500 dark:bg-orange-950/30 dark:text-orange-300">
            Drop files to upload into {breadcrumbs[breadcrumbs.length - 1]?.name || 'Root'}
          </div>
        )}

        {/* Single unified toolbar + segmented tabs */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
              {(['browse', 'recent', 'starred'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    tab === t
                      ? 'bg-orange-600 text-white'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  {t === 'browse' ? 'All files' : t}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-auto">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="text"
                  aria-label="Search files"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search files..."
                  className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pr-7 pl-8 text-xs outline-none transition-colors focus:border-orange-600 sm:w-52 dark:border-stone-800 dark:bg-stone-900 dark:focus:border-orange-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setDebouncedSearch('');
                    }}
                    aria-label="Clear search"
                    className="absolute top-1 right-1 rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filter by file type"
                value={category}
                onChange={(e) => setCategory(e.target.value as FileCategory)}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-orange-600 dark:border-stone-800 dark:bg-stone-900"
              >
                <option value="all">All types</option>
                <option value="document">Documents</option>
                <option value="image">Images</option>
                <option value="code">Code</option>
                <option value="archive">Archives</option>
                <option value="media">Media</option>
              </select>

              <select
                aria-label="Sort files by"
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-orange-600 dark:border-stone-800 dark:bg-stone-900"
              >
                <option value="date">Date</option>
                <option value="name">Name</option>
                <option value="size">Size</option>
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-600 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
                title="Toggle sort direction"
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span>{sortOrder === 'asc' ? 'Asc' : 'Desc'}</span>
              </button>

              <div className="flex overflow-hidden rounded-lg border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 transition-colors ${
                    viewMode === 'list'
                      ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                  }`}
                  title="List view"
                  aria-label="List view"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                  }`}
                  title="Grid view"
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
            <div className="flex flex-wrap items-center gap-1">
              {tab === 'browse' ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`/orgs/${orgId}/files`)}
                    className="font-medium hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    Root
                  </button>
                  {breadcrumbs.map((b) => (
                    <div key={b.id} className="flex items-center gap-1">
                      <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
                      <button
                        type="button"
                        onClick={() => navigate(`/orgs/${orgId}/files/folder/${b.id}`)}
                        className="font-medium hover:text-stone-900 dark:hover:text-stone-100"
                      >
                        {b.name}
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                <span className="capitalize">{tab}</span>
              )}
            </div>
            <span className="tabular-nums">
              {currentFolders.length > 0 ? `${currentFolders.length} folders · ` : ''}
              {files.length} {files.length === 1 ? 'file' : 'files'} · {formatBytes(filteredBytes)}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-stone-200/70 dark:bg-stone-900" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : currentFolders.length === 0 && files.length === 0 ? (
          search.trim() || category !== 'all' || tab !== 'browse' ? (
            <EmptyStateBox
              variant="search"
              title={
                tab === 'starred'
                  ? 'No starred files yet'
                  : tab === 'recent'
                    ? 'No recent uploads yet'
                    : 'No matching files or folders'
              }
              description={
                tab === 'starred'
                  ? 'Star important files in the explorer to pin them here for quick access.'
                  : tab === 'recent'
                    ? 'Recently uploaded files across this organization appear here.'
                    : 'Try adjusting your search query or switching back to All types.'
              }
              primaryAction={{
                label: 'Show all files',
                onClick: () => {
                  setSearch('');
                  setCategory('all');
                  setTab('browse');
                },
              }}
            />
          ) : (
            <EmptyStateBox
              variant="vault"
              title="No files uploaded yet"
              description={
                canUpload
                  ? `Drop files anywhere into ${breadcrumbs[breadcrumbs.length - 1]?.name || 'this vault'}, or upload documents, slides, images, and archives.`
                  : 'This folder does not contain any uploaded files yet.'
              }
              badges={[`Max ${MAX_FILE_SIZE_MB} MB / file`, 'Versioned automatically', 'Quota protected']}
              primaryAction={
                canUpload
                  ? {
                      label: 'Upload your first file',
                      onClick: () => fileInputRef.current?.click(),
                    }
                  : undefined
              }
              secondaryAction={
                canUpload
                  ? {
                      label: 'New folder',
                      onClick: () => setNewFolderOpen(true),
                    }
                  : undefined
              }
            />
          )
        ) : viewMode === 'grid' ? (
          <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {currentFolders.map((folder) => (
              <div
                key={folder.id}
                className="group flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3.5 transition-[border-color,box-shadow] hover:border-orange-300 hover:shadow-sm dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-800"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/orgs/${orgId}/files/folder/${folder.id}`)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <FolderIcon className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                  <span className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                    {folder.name}
                  </span>
                </button>
                {isOrgAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteFolder(folder)}
                    className="rounded-lg p-1 text-stone-400 opacity-0 transition-opacity hover:text-rose-600 group-hover:opacity-100"
                    title="Delete folder"
                    aria-label={`Delete folder ${folder.name}`}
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
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 transition-[border-color,box-shadow] hover:border-orange-300 hover:shadow-sm dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-800"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <FileIcon mime={file.mime_type} name={file.name} />
                      <button
                        type="button"
                        onClick={() => void handleToggleStar(file)}
                        className="text-stone-400 transition-colors hover:text-amber-500"
                        title="Toggle star"
                        aria-label={`Star ${file.name}`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            file.is_starred ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <Link
                      to={`/orgs/${orgId}/files/${file.id}`}
                      className="mt-3 block truncate text-sm font-medium text-stone-900 hover:text-orange-600 hover:underline dark:text-stone-100 dark:hover:text-orange-400"
                    >
                      {file.name}
                    </Link>
                    <div className="tabular-nums mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {formatBytes(file.size_bytes)} · v{file.current_version_number}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-2.5 dark:border-stone-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDownload(file)}
                        className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                        title="Download"
                        aria-label={`Download ${file.name}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <Link
                        to={`/orgs/${orgId}/files/${file.id}/versions`}
                        className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                        title="Versions"
                        aria-label={`Version history for ${file.name}`}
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
                          className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                          title="Share"
                          aria-label={`Share ${file.name}`}
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteFile(file)}
                        className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        title="Delete"
                        aria-label={`Delete ${file.name}`}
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
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <table className="tabular-nums w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                <tr>
                  <th className="py-3 pl-5 pr-4">Name</th>
                  <th className="px-3 py-3">Version</th>
                  <th className="px-3 py-3">Size</th>
                  <th className="px-3 py-3">Modified</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {currentFolders.map((folder) => (
                  <tr
                    key={folder.id}
                    className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-950/40"
                  >
                    <td className="py-3 pl-5 pr-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/orgs/${orgId}/files/folder/${folder.id}`)}
                        className="flex items-center gap-2.5 font-medium text-stone-900 hover:text-orange-600 hover:underline dark:text-stone-100 dark:hover:text-orange-400"
                      >
                        <FolderIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                        <span>{folder.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-xs text-stone-400">Folder</td>
                    <td className="px-3 py-3 text-xs text-stone-400">—</td>
                    <td className="px-3 py-3 text-xs text-stone-500 dark:text-stone-400">
                      {new Date(folder.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      {isOrgAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteFolder(folder)}
                          className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                          title="Delete folder"
                          aria-label={`Delete folder ${folder.name}`}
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
                      className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-950/40"
                    >
                      <td className="py-3 pl-5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleStar(file)}
                            className="text-stone-300 transition-colors hover:text-amber-500 dark:text-stone-600"
                            title="Toggle star"
                            aria-label={`Star ${file.name}`}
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
                            className="font-medium text-stone-900 hover:text-orange-600 hover:underline dark:text-stone-100 dark:hover:text-orange-400"
                          >
                            {file.name}
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-stone-500 dark:text-stone-400">
                        v{file.current_version_number}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-stone-500 dark:text-stone-400">
                        {formatBytes(file.size_bytes)}
                      </td>
                      <td className="px-3 py-3 text-xs text-stone-500 dark:text-stone-400">
                        {new Date(file.updated_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDownload(file)}
                            className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                            title="Download"
                            aria-label={`Download ${file.name}`}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            to={`/orgs/${orgId}/files/${file.id}/versions`}
                            className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                            title="Versions"
                            aria-label={`Version history for ${file.name}`}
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
                              className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                              title="Share"
                              aria-label={`Share ${file.name}`}
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteFile(file)}
                              className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                              title="Delete"
                              aria-label={`Delete ${file.name}`}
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

      {newFolderOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          onClick={() => setNewFolderOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-folder-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between">
              <h3 id="new-folder-title" className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                Create folder
              </h3>
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="new-folder-name" className="sr-only">
              Folder name
            </label>
            <input
              id="new-folder-name"
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCreateFolder();
              }}
              placeholder="e.g. Semester Notes"
              className="mt-3 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreateFolder()}
                className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {shareTarget && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          onClick={() => setShareTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-file-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between">
              <h3 id="share-file-title" className="ts-title text-sm font-semibold text-stone-900 dark:text-stone-100">
                Share &ldquo;{shareTarget.name}&rdquo;
              </h3>
              <button
                type="button"
                onClick={() => setShareTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Anyone with this link can download the file until it expires. You can revoke access anytime.
            </p>

            {!generatedShareUrl ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['1h', '24h', '7d', '30d'] as ShareDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setShareDuration(dur)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        shareDuration === dur
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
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
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={creatingShare}
                    onClick={() => void handleCreateShare()}
                    className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                  >
                    {creatingShare ? 'Creating...' : 'Create link'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 p-2 dark:border-stone-700 dark:bg-stone-950">
                  <input
                    type="text"
                    readOnly
                    aria-label="Generated share link"
                    value={generatedShareUrl}
                    className="flex-1 bg-transparent font-mono text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void copyShareUrl()}
                    className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-orange-700"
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
