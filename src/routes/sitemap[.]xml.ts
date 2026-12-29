import { createFileRoute } from '@tanstack/react-router';
import { config } from '~/config';
import { publicPaths } from '~/core/public';
import { sitemapPaths, siteUrl } from '~/lib/site';
import { buildJobs } from '~/sample/build';
import { reply, serverCtx } from '~/server/context';

const samplePaths = () => {
  const { company, jobs } = buildJobs(Date.now());
  return [
    `/careers/${company.slug}`,
    ...jobs.map((job) => `/careers/${company.slug}/${job.slug}`)
  ];
};

// `sitemapPaths`, plus every company and job that is or was public.
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const jobs = await reply(() => publicPaths(serverCtx()));
        const urls = [
          ...sitemapPaths,
          ...(config.parts.sampleInSearch ? samplePaths() : []),
          ...(jobs.ok ? jobs.data : [])
        ]
          .map((path) => `  <url><loc>${escapeXml(siteUrl(path))}</loc></url>`)
          .join('\n');
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
          { headers: { 'content-type': 'application/xml; charset=utf-8' } }
        );
      }
    }
  }
});

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
