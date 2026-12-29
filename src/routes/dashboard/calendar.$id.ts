import { createFileRoute } from '@tanstack/react-router';
import { teamCalendar } from '~/core/team-files';
import { teamCtx } from '~/server/context';
import { calendarResponse } from '~/server/files';

export const Route = createFileRoute('/dashboard/calendar/$id')({
  server: {
    handlers: {
      GET: ({ params }) => calendarResponse(async () => teamCalendar(await teamCtx(), params.id))
    }
  }
});
