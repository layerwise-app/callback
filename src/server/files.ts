import { reply, statusOf } from './context';

const refuse = (code: string, message: string) =>
  new Response(message, {
    status: statusOf(code),
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
  });

export async function calendarResponse(make: () => Promise<string>) {
  const made = await reply(make);
  if (!made.ok) return refuse(made.code, made.message);
  return new Response(made.data, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'attachment; filename="interview.ics"',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff'
    }
  });
}

/**
 * Resumes always leave as a download, in a sandbox, and never as a page. The
 * app draws them itself, so nothing inside a PDF can run on this address.
 */
export async function resumeResponse(read: () => Promise<{ bytes: Uint8Array; name: string }>) {
  const found = await reply(read);
  if (!found.ok) return refuse(found.code, found.message);
  return new Response(found.data.bytes.slice().buffer, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${found.data.name.replace(/[^\w.-]/g, '')}"`,
      'content-security-policy': "sandbox; default-src 'none'",
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      'cache-control': 'private, no-store'
    }
  });
}
