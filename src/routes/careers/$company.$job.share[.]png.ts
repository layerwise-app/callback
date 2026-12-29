import { createFileRoute } from '@tanstack/react-router';
import { loadJob } from '~/server/public';
import { reply } from '~/server/context';
import { sharePicture } from '~/server/share-picture';

export const Route = createFileRoute('/careers/$company/$job/share.png')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const found = await reply(() => loadJob(params.company, params.job));
        if (!found.ok) return new Response('Not found', { status: 404 });
        const job = found.data;
        const bytes = await sharePicture({
          title: job.title,
          company: job.companyName,
          line: job.status === 'open' ? `${job.place}. ${job.pay ?? job.hours}.` : 'This job is filled.',
          closed: job.status !== 'open'
        });
        return new Response(bytes.slice().buffer, {
          headers: {
            'content-type': 'image/png',
            'cache-control': 'public, max-age=3600, s-maxage=3600'
          }
        });
      }
    }
  }
});
