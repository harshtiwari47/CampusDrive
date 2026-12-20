import type { FileItem, FileVersion } from '@shared/types';
import { formatBytes, validateFileUploadInput } from '@shared/validation';
import { ArrowLeft, Download, History, RotateCcw, UploadCloud } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { api, uploadFileWithProgress } from '@/lib/api';

export function VersionHistoryPage() {
  const { orgId, fileId } = useParams<{ orgId: string; fileId: string }>();
  const { memberships, refreshProfile } = useAuth();
  const { notify, confirm } = useFeedback();

  const activeOrg = memberships.find((m) => m.id === orgId) || null;
  const canUpload = Boolean(
    activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_upload)
  );

  const [file, setFile] = useState<FileItem | null>(null);
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadVersions = useCallback(async () => {
    if (!fileId) return;
    setLoading(true);
    setError(null);
    try {
      const [details, verRes] = await Promise.all([
        api.getFileDetails(fileId),
        api.listVersions(fileId),
      ]);
      setFile(details.file);
      setVersions(verRes.versions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load version history.');
    } finally {
      setLoading(false);
    }
  }, [fileId]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  const handleUploadNewVersion = async (selectedFile: File) => {
    if (!fileId) return;
    const check = validateFileUploadInput({
      name: file?.name || selectedFile.name,
      mimeType: selectedFile.type || 'application/octet-stream',
      sizeBytes: selectedFile.size,
    });
    if (!check.valid) {
      notify(check.error, 'error');
      return;
    }

    let versionId = '';
    try {
      setUploadingPct(5);
      const prepared = await api.prepareVersionUpload(fileId, {
        mimeType: selectedFile.type || 'application/octet-stream',
        sizeBytes: selectedFile.size,
      });
      versionId = prepared.version_id;

      await uploadFileWithProgress(prepared.signed_upload_url, selectedFile, (pct) => {
        setUploadingPct(Math.max(10, Math.min(95, pct)));
      });
      await api.commitVersion(fileId, versionId);
      setUploadingPct(100);
      notify(`Uploaded version v${prepared.version_number}.`, 'success');
      await Promise.all([loadVersions(), refreshProfile()]);
    } catch (err) {
      if (versionId) {
        await api.abortVersion(fileId, versionId).catch(() => undefined);
      }
      notify(err instanceof Error ? err.message : 'Failed to upload new version.', 'error');
    } finally {
      setUploadingPct(null);
    }
  };

  const handleDownloadVersion = async (ver: FileVersion) => {
    if (!fileId) return;
    try {
      const res = await api.getVersionDownloadUrl(fileId, ver.id);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleRestore = async (ver: FileVersion) => {
    if (!fileId) return;
    const ok = await confirm({
      title: `Restore version v${ver.version_number}?`,
      description:
        'Restoring copies the older storage object into a new immutable version so no prior versions are overwritten. The new copy counts toward your organization quota.',
      confirmLabel: 'Restore version',
      destructive: false,
    });
    if (!ok) return;

    try {
      const res = await api.restoreVersion(fileId, ver.id);
      notify(`Restored v${ver.version_number} as new active version v${res.version.version_number}.`, 'success');
      await Promise.all([loadVersions(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    }
  };

  const totalVersionBytes = versions.reduce((acc, v) => acc + Number(v.size_bytes), 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to={`/orgs/${orgId}/files/${fileId}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to File Details</span>
            </Link>
            <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight">
              <History className="h-5 w-5 text-indigo-600" />
              <span>Version History{file ? `: ${file.name}` : ''}</span>
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Every version is stored as an independent immutable cloud object. All versions ({formatBytes(totalVersionBytes)} total) count toward organization quota.
            </p>
          </div>

          {canUpload && (
            <div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <UploadCloud className="h-4 w-4" />
                <span>Upload New Version</span>
              </button>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) {
                    void handleUploadNewVersion(chosen);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          )}
        </div>

        {uploadingPct !== null && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div className="flex justify-between text-xs font-medium">
              <span>Uploading new version...</span>
              <span>{uploadingPct}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-indigo-200 dark:bg-indigo-900">
              <div className="h-full bg-indigo-600" style={{ width: `${uploadingPct}%` }} />
            </div>
          </div>
        )}

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Uploaded By</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Storage Object Path</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {versions.map((ver) => {
                  const isCurrent = file?.current_version_id === ver.id;
                  return (
                    <tr key={ver.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold">
                            v{ver.version_number}
                          </span>
                          {isCurrent && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Current
                            </span>
                          )}
                          {ver.restored_from_version_id && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              Restored
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {ver.uploader?.full_name || ver.uploader?.email || 'Member'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {formatBytes(ver.size_bytes)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(ver.created_at).toLocaleString()}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {ver.storage_path}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDownloadVersion(ver)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                          {!isCurrent && canUpload && (
                            <button
                              type="button"
                              onClick={() => void handleRestore(ver)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Restore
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
    </AppShell>
  );
}
