import { and, eq, isNull } from 'drizzle-orm';
import { interviewers, members, messages } from '~/db/schema';
import type { Company, Ctx } from './context';
import { links } from './links';
import { send, type Delivery } from './mail';
import { showWhen, showZone } from './time';

type Kind = (typeof messages.$inferInsert)['kind'];

/**
 * Writes to a candidate: the message is saved on their page first, and then
 * emailed. A failed email never loses the message.
 */
export async function writeTo(
  ctx: Ctx & { company: Company },
  input: {
    person: { id: string; email: string; token: string };
    applicationId: string;
    memberId: string | null;
    kind: Kind;
    subject: string;
    body: string;
    button?: { label: string; url: string };
  }
): Promise<Delivery> {
  const { person } = input;
  const [saved] = await ctx.db
    .insert(messages)
    .values({
      companyId: ctx.company.id,
      candidateId: person.id,
      applicationId: input.applicationId,
      memberId: input.memberId,
      kind: input.kind,
      subject: input.subject,
      body: input.body,
      email: 'failed',
      createdAt: ctx.now()
    })
    .returning({ id: messages.id });
  const delivery = await send(ctx, {
    to: person.email,
    subject: input.subject,
    body: input.body,
    button: input.button ?? {
      label: 'Open your page',
      url: links.candidate(ctx, person.token)
    },
    from: ctx.company.name,
    why: `You get this because you applied for a job at ${ctx.company.name}. The link opens your private page, so please don’t forward it.`
  });
  await ctx.db.update(messages).set({ email: delivery }).where(eq(messages.id, saved!.id));
  return delivery;
}

/** Tells each interviewer about a time, on that person's own clock. */
export async function tellInterviewers(
  ctx: Ctx & { company: Company },
  input: {
    interviewId: string;
    kind: 'confirmed' | 'changed';
    name: string;
    candidateId: string;
    jobTitle: string;
    stageName: string;
    startsAt: number | null;
    place: string;
  }
): Promise<Delivery[]> {
  const people = await ctx.db
    .select({ name: members.name, email: members.email, timezone: members.timezone })
    .from(interviewers)
    .innerJoin(members, eq(members.id, interviewers.memberId))
    .where(and(eq(interviewers.interviewId, input.interviewId), isNull(members.removedAt)));
  const out: Delivery[] = [];
  for (const person of people) {
    const when = input.startsAt
      ? `${showWhen(input.startsAt, person.timezone)} (${showZone(input.startsAt, person.timezone)})`
      : '';
    out.push(
      await send(ctx, {
        to: person.email,
        subject:
          input.kind === 'confirmed'
            ? `${input.name}: ${input.stageName} is confirmed`
            : `${input.name}: ${input.stageName} has changed`,
        body:
          input.kind === 'confirmed'
            ? `${input.name} chose a time for ${input.stageName} (${input.jobTitle}).\n\n${when}${input.place ? `\n${input.place}` : ''}\n\nPlease write your scorecard the same day. You’ll see what the others wrote once yours is sent.`
            : `The time for ${input.stageName} with ${input.name} (${input.jobTitle}) no longer holds. You can take it off your calendar.\n\nIf there is a new time, you’ll get it in a separate email.`,
        button:
          input.kind === 'confirmed'
            ? { label: 'Add to your calendar', url: links.teamCalendar(ctx, input.interviewId) }
            : { label: 'Open the candidate’s page', url: links.person(ctx, input.candidateId) },
        from: ctx.company.name,
        why: `You get this because you interview for ${ctx.company.name}.`
      })
    );
  }
  return out;
}
