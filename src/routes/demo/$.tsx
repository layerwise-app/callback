import { createFileRoute } from '@tanstack/react-router';
import { Demo } from '~/demo/Demo';

export const Route = createFileRoute('/demo/$')({
  component: function Page() {
    return <Demo path={Route.useParams()._splat ?? ''} />;
  }
});
