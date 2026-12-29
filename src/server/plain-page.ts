import poster from '@fontsource/league-gothic/files/league-gothic-latin-400-normal.woff2?url';
import text from '@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2?url';
import { config } from '~/config';
import { escapeHtml } from '~/core/text';

/** A small page for people without JavaScript, after a form was sent. */
export function plainPage(input: {
  title: string;
  lines: string[];
  link?: { href: string; label: string };
  status?: number;
}) {
  const { colors } = config;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(input.title)}</title><style>@font-face{font-family:Poster;src:url(${poster})}@font-face{font-family:Text;font-weight:200 800;src:url(${text})}body{margin:0;font:18px/1.5 Text,'Helvetica Neue',Arial,sans-serif;color:${colors.ink};background:${colors.wall}}main{max-width:36rem;margin:0 auto;padding:12vh 20px}h1{font:400 80px/.92 Poster,'Arial Narrow',sans-serif;margin:0 0 24px}a{color:${colors.green};font-weight:bold}</style></head><body><main><h1>${escapeHtml(input.title)}</h1>${input.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}${input.link ? `<p><a href="${escapeHtml(input.link.href)}">${escapeHtml(input.link.label)}</a></p>` : ''}</main></body></html>`;
  return new Response(html, {
    status: input.status ?? 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'none'"
    }
  });
}

/** Forms may only come from this site. */
export function fromHere(request: Request) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return !origin || origin === 'null' ? site !== null || !origin : new URL(origin).host === new URL(request.url).host;
}
