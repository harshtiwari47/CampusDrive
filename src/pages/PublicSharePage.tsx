import { formatBytes } from '@shared/validation';
import { AlertTriangle, Cloud, Download, FileText, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
  downloadUrl: string;
  expiresInSeconds: number;
}

export function PublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<ResolvedShare | null>(null);
  const [loading, setLoading] = useState(true);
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

  return (
    <div className="bg-dot-grid flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] px-4 py-12 dark:bg-[#0D0C0B]">
      <div className="mb-6 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
          <Cloud className="h-4 w-4" />
        </div>
        <span className="ts-title text-sm text-zinc-900 dark:text-zinc-100">
          CampusDrive Secure Share
        </span>
      </div>

      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
            <span>Validating token...</span>
          </div>
        ) : error || !data ? (
          <div className="space-y-3 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
            <h1 className="ts-title text-base">Link unavailable</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {error || 'This share link is invalid, expired, or has been revoked.'}
            </p>
            <Link
              to="/auth"
              className="mt-2 inline-block text-xs font-medium text-orange-600 hover:underline dark:text-orange-400"
            >
              Sign in to CampusDrive
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-orange-50 p-2.5 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                <FileText className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-orange-600 dark:text-orange-400">
                  {data.organizationName}
                </div>
                <h1 className="ts-title truncate text-base text-zinc-900 dark:text-zinc-100">
                  {data.file.name}
                </h1>
                <div className="tabular-nums mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {formatBytes(data.file.size_bytes)} Â· v{data.file.current_version_number}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>Time-limited Signed Download</span>
              </div>
              <p className="tabular-nums mt-1">
                Expires {new Date(data.expiresAt).toLocaleString()}. Signed URL valid for{' '}
                {data.expiresInSeconds}s.
              </p>
            </div>

            <a
              href={data.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-700"
            >
              <Download className="h-4 w-4" />
              <span>Download file</span>
            </a>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
              <Lock className="h-3 w-3" />
              <span>Protected by SHA-256 token verification</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
