import { createFileRoute } from '@tanstack/react-router';
import { siteUrl } from '~/lib/site';

// Signed-in pages, private links, and the API stay out of search. Public pages
// that shouldn't show in results use `seo({ noindex: true })` instead.
const closed = ['/api/', '/dashboard', '/demo', '/candidate/', '/join/'];

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(
          [
            'User-agent: *',
            ...closed.map((path) => `Disallow: ${path}`),
            '',
            `Sitemap: ${siteUrl('/sitemap.xml')}`,
            ''
          ].join('\n'),
          { headers: { 'content-type': 'text/plain; charset=utf-8' } }
        )
    }
  }
});
