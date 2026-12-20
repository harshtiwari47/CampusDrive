import { formatBytes } from '@shared/validation';
import { AlertTriangle, Download, FileText, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CloudSyncSpinner } from '@/components/BrandAssets';
import { BrandLogo } from '@/components/BrandLogo';
import { api } from '@/lib/api';

interface ResolvedShare {
  file: {
    id: string;
    name: string;
    mime_type: string;
    size_bytes: number;
    current_version_number: number;
  };
  organizationName: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export function PublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<ResolvedShare | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .resolveShareToken(token)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to resolve share link.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleDownload = async () => {
    if (!token || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await api.downloadShareToken(token);
      const a = document.createElement('a');
      a.href = res.downloadUrl;
      a.download = res.fileName;
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-dot-grid flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] px-4 py-12 dark:bg-[#0D0C0B]">
      <div className="mb-6 flex items-center gap-2">
        <BrandLogo variant="full" size="sm" subtitle="Secure Share" />
      </div>

      <div className="org-card-mesh animate-fade-in w-full max-w-md rounded-2xl border border-stone-200/90 p-6 shadow-sm dark:border-stone-800">
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-stone-500">
            <CloudSyncSpinner size={18} />
            <span>Checking share link...</span>
          </div>
        ) : error || !data ? (
          <div className="space-y-3 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
            <h1 className="ts-title text-base text-stone-900 dark:text-stone-100">
              Link unavailable
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {error || 'This share link is invalid, expired, or has been revoked.'}
            </p>
            <Link
              to="/"
              className="mt-2 inline-block text-xs font-semibold text-orange-700 hover:underline dark:text-orange-400"
            >
              Return to Campus Drive
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-orange-50 p-2.5 text-orange-600 ring-1 ring-orange-200/60 dark:bg-orange-950/60 dark:text-orange-400 dark:ring-orange-900/50">
                <FileText className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-orange-700 dark:text-orange-400">
                  {data.organizationName}
                </div>
                <h1 className="ts-title truncate text-base text-stone-900 dark:text-stone-100">
                  {data.file.name}
                </h1>
                <div className="tabular-nums mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {formatBytes(data.file.size_bytes)} · v{data.file.current_version_number}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200/80 bg-white/75 p-3 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
              <div className="flex items-center gap-1.5 font-medium text-stone-800 dark:text-stone-200">
                <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
                <span>Time-limited Download Link</span>
              </div>
              <p className="tabular-nums mt-1">
                Expires {new Date(data.expiresAt).toLocaleString()}. Opening this page does not count
                as a download until you click below.
              </p>
            </div>

            {downloadError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {downloadError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={downloading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-60 dark:bg-orange-600 dark:hover:bg-orange-500"
            >
              {downloading ? <CloudSyncSpinner size={16} /> : <Download className="h-4 w-4" />}
              <span>{downloading ? 'Preparing download...' : 'Download file'}</span>
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
              <Lock className="h-3 w-3" />
              <span>Shared securely with Campus Drive</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
