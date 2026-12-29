import { and, eq } from 'drizzle-orm';
import { files, interviews } from '~/db/schema';
import { getApplication, isHidden } from './access';
import { AppError, notFound, type TeamCtx } from './context';
import { calendarFile } from './ics';
import { links } from './links';
import { cleanLine } from './text';
import { candidates, stages } from '~/db/schema';

/** The only way to a resume. Checks the role, then reads the private file. */
export async function readResume(ctx: TeamCtx, fileId: string) {
  if (ctx.me.removedAt !== null || ctx.me.companyId !== ctx.company.id) throw notFound('file');
  const [file] = await ctx.db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.companyId, ctx.company.id)));
  if (!file) throw notFound('file');
  const row = await getApplication(ctx, file.applicationId);
  if (isHidden(row))
    throw new AppError('sealed', 'The resume opens when the name does.');
  const bytes = await ctx.files.get(file.key);
  if (!bytes) throw notFound('file');
  return { bytes, name: file.name };
}

export async function teamCalendar(ctx: TeamCtx, interviewId: string) {
  if (ctx.me.removedAt !== null || ctx.me.companyId !== ctx.company.id)
    throw notFound('interview');
  const [interview] = await ctx.db
    .select()
    .from(interviews)
    .where(and(eq(interviews.id, interviewId), eq(interviews.companyId, ctx.company.id)));
  if (!interview || interview.startsAt === null) throw notFound('interview');
  const { app, job } = await getApplication(ctx, interview.applicationId);
  const [[person], [stage]] = await Promise.all([
    ctx.db.select().from(candidates).where(eq(candidates.id, app.candidateId)),
    ctx.db.select().from(stages).where(eq(stages.id, interview.stageId))
  ]);
  return calendarFile({
    id: interview.id,
    title: cleanLine(`${person!.name}: ${stage!.name}`),
    description: `${job.title}\n${links.person(ctx, person!.id)}`,
    place: interview.place,
    startsAt: interview.startsAt,
    endsAt: interview.endsAt!,
    sequence: interview.sequence,
    cancelled: interview.status === 'cancelled',
    now: ctx.now()
  });
}
