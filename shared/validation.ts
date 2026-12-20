import type { FileCategory, ShareDuration } from './types.ts';

// Supabase Free Tier limits per single uploaded file object: 50 MB
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const MAX_FILE_SIZE_MB = 50;

export const ALLOWED_MIME_PREFIXES = [
  'image/',
  'text/',
  'audio/',
  'video/',
];

export const ALLOWED_EXACT_MIMES = new Set<string>([
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-tar',
  'application/gzip',
  'application/json',
  'application/xml',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/rtf',
  'application/octet-stream',
]);

export const BLOCKED_EXTENSIONS = new Set<string>([
  '.exe',
  '.bat',
  '.cmd',
  '.msi',
  '.scr',
  '.vbs',
  '.ps1',
  '.dll',
  '.com',
]);

export const SHARE_DURATION_MS: Record<ShareDuration, number> = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export const SHARE_DURATION_LABELS: Record<ShareDuration, string> = {
  '1h': '1 hour',
  '24h': '24 hours',
  '7d': '7 days',
  '30d': '30 days',
};

export function validateFileUploadInput(input: {
  name: string;
  mimeType: string;
  sizeBytes: number;
}): { valid: true } | { valid: false; error: string } {
  const trimmed = input.name.trim();
  if (!trimmed || trimmed.length > 255) {
    return { valid: false, error: 'File name must be between 1 and 255 characters.' };
  }
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    return { valid: false, error: 'File name contains invalid path characters.' };
  }

  const lower = trimmed.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx !== -1) {
    const ext = lower.slice(dotIdx);
    if (BLOCKED_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        error: `Executable file extension (${ext}) is blocked by security policy.`,
      };
    }
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    return { valid: false, error: 'File must be non-empty (greater than 0 bytes).' };
  }

  if (input.sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the ${MAX_FILE_SIZE_MB} MB free-tier single-object upload limit.`,
    };
  }

  const mime = (input.mimeType || 'application/octet-stream').toLowerCase();
  const allowedByPrefix = ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p));
  if (!allowedByPrefix && !ALLOWED_EXACT_MIMES.has(mime)) {
    return {
      valid: false,
      error: `File MIME type "${mime}" is not in the permitted academic document/media allowlist.`,
    };
  }

  return { valid: true };
}

export function classifyFileCategory(mimeType: string, fileName: string): Exclude<FileCategory, 'all'> {
  const mime = (mimeType || '').toLowerCase();
  const lower = (fileName || '').toLowerCase();

  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/') || mime.startsWith('audio/')) return 'media';
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    lower.endsWith('.zip') ||
    lower.endsWith('.tar') ||
    lower.endsWith('.gz') ||
    lower.endsWith('.rar') ||
    lower.endsWith('.7z')
  ) {
    return 'archive';
  }
  if (
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript') ||
    mime.includes('typescript') ||
    /\.(ts|tsx|js|jsx|py|java|c|cpp|h|cs|go|rs|sql|html|css|md|yml|yaml)$/.test(lower)
  ) {
    return 'code';
  }
  if (
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('powerpoint') ||
    mime.includes('rtf') ||
    mime.startsWith('text/') ||
    /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv)$/.test(lower)
  ) {
    return 'document';
  }
  return 'other';
}

export function bytesToMB(bytes: number): number {
  return Number((bytes / (1024 * 1024)).toFixed(2));
}

export function bytesToGB(bytes: number): number {
  return Number((bytes / (1024 * 1024 * 1024)).toFixed(3));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(2)} ${units[idx]}`;
}

export function slugifyOrgName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
