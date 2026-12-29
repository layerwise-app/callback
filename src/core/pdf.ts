import { config } from '~/config';

const text = (bytes: Uint8Array) => {
  let out = '';
  for (const byte of bytes) out += String.fromCharCode(byte);
  return out;
};

/**
 * Whether the bytes really are a PDF: the header is the very first thing in
 * the file, and it ends the way every PDF ends. A name or a content type sent
 * by the browser proves nothing.
 */
export function isPdf(bytes: Uint8Array): boolean {
  if (bytes.length < 100) return false;
  if (!/^%PDF-(1\.[0-7]|2\.0)[\r\n\s%]/.test(text(bytes.subarray(0, 12)))) return false;
  const end = text(bytes.subarray(Math.max(0, bytes.length - 2048)));
  return /startxref\s+\d+\s+%%EOF/.test(end);
}

export const maxResumeBytes = config.limits.resumeMegabytes * 1024 * 1024;
