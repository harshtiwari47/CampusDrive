import type { FileItem, FileVersion } from '@shared/types';
import { formatBytes, validateFileUploadInput } from '@shared/validation';
import { ArrowLeft, Download, RotateCcw, UploadCloud } from 'lucide-react';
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
  const canUpload = Boolean(activeOrg && (activeOrg.role === 'org_admin' || activeOrg.can_upload));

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
      notify(err instanceof Error ? err.message : 'Failed to upload version.', 'error');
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
        'Creates a new active version from this storage object without overwriting prior history. The copy counts toward quota.',
      confirmLabel: 'Restore version',
      destructive: false,
    });
    if (!ok) return;

    try {
      const res = await api.restoreVersion(fileId, ver.id);
      notify(`Restored v${ver.version_number} as v${res.version.version_number}.`, 'success');
      await Promise.all([loadVersions(), refreshProfile()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    }
  };

  const totalVersionBytes = versions.reduce((acc, v) => acc + Number(v.size_bytes), 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <div>
            <Link
              to={`/orgs/${orgId}/files/${fileId}`}
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>File details</span>
            </Link>
            <h1 className="ts-title mt-1 text-2xl">
              Version history{file ? `: ${file.name}` : ''}
            </h1>
            <p className="tabular-nums mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {versions.length} immutable objects · {formatBytes(totalVersionBytes)} counted toward quota
            </p>
          </div>

          {canUpload && (
            <div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload new version</span>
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
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="tabular-nums flex justify-between text-xs font-medium">
              <span>Uploading new version</span>
              <span>{uploadingPct}%</span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full bg-zinc-900 dark:bg-zinc-100"
                style={{ width: `${uploadingPct}%` }}
              />
            </div>
          </div>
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
                  <th className="py-2.5 pr-4">Version</th>
                  <th className="px-3 py-2.5">Uploader</th>
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-3 py-2.5">Created</th>
                  <th className="px-3 py-2.5">Object key</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {versions.map((ver) => {
                  const isCurrent = file?.current_version_id === ver.id;
                  return (
                    <tr key={ver.id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold">
                            v{ver.version_number}
                          </span>
                          {isCurrent && (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Current
                            </span>
                          )}
                          {ver.restored_from_version_id && (
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              Restored
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {ver.uploader?.full_name || ver.uploader?.email || 'Member'}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">{formatBytes(ver.size_bytes)}</td>
                      <td className="px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                        {new Date(ver.created_at).toLocaleString()}
                      </td>
                      <td className="max-w-xs truncate px-3 py-3 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {ver.storage_path}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDownloadVersion(ver)}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                          {!isCurrent && canUpload && (
                            <button
                              type="button"
                              onClick={() => void handleRestore(ver)}
                              className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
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
