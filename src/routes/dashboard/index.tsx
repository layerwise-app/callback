import { createFileRoute } from '@tanstack/react-router';
import { TeamPages } from '~/team/TeamPages';

export const Route = createFileRoute('/dashboard/')({
  component: () => <TeamPages path='' />
});
