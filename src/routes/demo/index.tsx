import { createFileRoute } from '@tanstack/react-router';
import { Demo } from '~/demo/Demo';

export const Route = createFileRoute('/demo/')({
  component: () => <Demo path='' />
});
