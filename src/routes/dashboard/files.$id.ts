import { createFileRoute } from '@tanstack/react-router';
import { readResume } from '~/core/team-files';
import { teamCtx } from '~/server/context';
import { resumeResponse } from '~/server/files';

/** The only way to a resume: signed in, on the team, and allowed to see it. */
export const Route = createFileRoute('/dashboard/files/$id')({
  server: {
    handlers: {
      GET: ({ params }) => resumeResponse(async () => readResume(await teamCtx(), params.id))
    }
  }
});
