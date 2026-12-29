import { createFileRoute } from '@tanstack/react-router';
import { candidateCalendar } from '~/core/public';
import { calendarResponse } from '~/server/files';
import { serverCtx } from '~/server/context';

export const Route = createFileRoute('/candidate/$token/calendar/$interview')({
  server: {
    handlers: {
      GET: ({ params }) =>
        calendarResponse(() => candidateCalendar(serverCtx(), params.token, params.interview))
    }
  }
});
