import { createHash, randomBytes } from 'node:crypto';

export function generateShareToken(): { rawToken: string; tokenHash: string; tokenPrefix: string } {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashShareToken(rawToken);
  const tokenPrefix = rawToken.slice(0, 8);
  return { rawToken, tokenHash, tokenPrefix };
}

export function hashShareToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}
