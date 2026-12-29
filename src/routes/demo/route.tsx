import { createFileRoute, notFound } from '@tanstack/react-router';
import { config } from '~/config';
import { Loading, Page } from '~/team/parts';
import { seo } from '~/utils/seo';

/** The demo runs in the browser only, so the server just sends an empty wall. */
export const Route = createFileRoute('/demo')({
  ssr: false,
  pendingComponent: () => (
    <Page>
      <p className='poster text-3xl'>{config.name}</p>
      <Loading what='the demo' />
    </Page>
  ),
  beforeLoad: () => {
    if (!config.parts.demo) throw notFound();
  },
  head: () =>
    seo({
      title: `Try ${config.name} with a sample company`,
      description:
        'The whole team side of Callback with 46 made-up candidates. It runs in your browser and saves nothing on a server.',
      noindex: true
    })
});
