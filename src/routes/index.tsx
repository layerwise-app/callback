import { createFileRoute } from '@tanstack/react-router';
import { config } from '~/config';
import { Home } from '~/public-site/Home';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/')({
  head: () =>
    seo({
      title: `${config.name}: hiring where nobody is left without an answer`,
      description: config.description,
      path: '/'
    }),
  component: Home
});
