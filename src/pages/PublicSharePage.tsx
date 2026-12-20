import { formatBytes } from '@shared/validation';
import { AlertTriangle, Download, FileText } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12 dark:bg-zinc-950">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          CampusDrive
        </div>

        {loading ? (
          <div className="py-10 text-sm text-zinc-500">Checking link...</div>
        ) : error || !data ? (
          <div className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <AlertTriangle className="h-6 w-6 text-rose-600" />
            <h1 className="ts-title text-lg">Link unavailable</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {error || 'This share link is invalid, expired, or has been revoked.'}
            </p>
            <Link
              to="/auth"
              className="inline-block pt-2 text-xs font-medium text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
            >
              Sign in to CampusDrive
            </Link>
          </div>
        ) : (
          <div className="space-y-6 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500" />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {data.organizationName}
                </div>
                <h1 className="ts-title truncate text-lg text-zinc-900 dark:text-zinc-100">
                  {data.file.name}
                </h1>
                <div className="tabular-nums mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {formatBytes(data.file.size_bytes)} · v{data.file.current_version_number}
                </div>
              </div>
            </div>

            <div className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
              Expires {new Date(data.expiresAt).toLocaleString()} · Signed download URL valid for{' '}
              {data.expiresInSeconds}s
            </div>

            <a
              href={data.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Download className="h-4 w-4" />
              <span>Download file</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
