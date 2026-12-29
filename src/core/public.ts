import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { config } from '~/config';
import {
  applications,
  candidates,
  companies,
  files,
  interviewers,
  interviews,
  invitations,
  jobs,
  members,
  messages,
  questions,
  stages,
  type Role
} from '~/db/schema';
import { record } from './access';
import { AppError, DAY, MINUTE, notFound, type Company, type Ctx } from './context';
import { calendarFile } from './ics';
import { tellInterviewers, writeTo } from './letters';
import { mayActAsCandidate, mayApply, mayApplyAs, randomToken, sha256 } from './limits';
import { links } from './links';
import { isPdf, maxResumeBytes } from './pdf';
import { cleanLine, cleanText, count, firstName, money, slugify } from './text';
import { showDate, showWhen, showZone } from './time';

type JobRow = typeof jobs.$inferSelect;
type StageRow = typeof stages.$inferSelect;
type QuestionRow = typeof questions.$inferSelect;

/* ---------- Careers and job pages ---------- */

const place = (job: Pick<JobRow, 'city' | 'region' | 'workplace'>) =>
  job.workplace === 'remote'
    ? 'From anywhere in the United States'
    : [job.city, job.region].filter(Boolean).join(', ') +
      (job.workplace === 'hybrid' ? ', some days from home' : '');

export function showJob(
  company: Company,
  job: JobRow,
  steps: Pick<StageRow, 'name' | 'length' | 'blurb' | 'position'>[],
  asks: QuestionRow[]
) {
  return {
    id: job.id,
    companyName: company.name,
    companySlug: company.slug,
    timezone: company.timezone,
    slug: job.slug,
    title: job.title,
    status: job.status as 'open' | 'filled' | 'closed',
    summary: job.summary,
    work: job.work,
    firstMonth: job.firstMonth,
    looking: job.looking,
    place: place(job),
    city: job.city,
    region: job.region,
    country: job.country,
    workplace: job.workplace,
    hours: job.hours,
    employment: job.employment,
    pay: job.payFrom === null ? null : money(job.payFrom, job.payTo, job.payUnit),
    payFrom: job.payFrom,
    payTo: job.payTo,
    payUnit: job.payUnit,
    noPayReason: job.noPayReason,
    publishedAt: job.publishedAt!,
    closedAt: job.closedAt,
    answerDays: company.answerDays,
    steps: [...steps]
      .sort((a, b) => a.position - b.position)
      .map(({ name, length, blurb }) => ({ name, length, blurb })),
    questions: [...asks]
      .sort((a, b) => a.position - b.position)
      .map(({ id, label, kind, required }) => ({ id, label, kind, required }))
  };
}
export type PublicJob = ReturnType<typeof showJob>;

export function showCompany(company: Company, all: JobRow[]) {
  return {
    name: company.name,
    slug: company.slug,
    headline: company.headline,
    intro: company.intro,
    city: company.city,
    region: company.region,
    answerDays: company.answerDays,
    jobs: all
      .filter((j) => j.status !== 'draft' && j.publishedAt !== null)
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .map((j) => ({
        slug: j.slug,
        title: j.title,
        summary: j.summary,
        place: place(j),
        hours: j.hours,
        pay: j.payFrom === null ? null : money(j.payFrom, j.payTo, j.payUnit),
        status: j.status as 'open' | 'filled' | 'closed'
      }))
  };
}
export type PublicCompany = ReturnType<typeof showCompany>;

const findCompany = async (ctx: Ctx, slug: string) => {
  const [company] = await ctx.db.select().from(companies).where(eq(companies.slug, slug));
  if (!company) throw notFound('company');
  return company;
};

export async function careersPage(ctx: Ctx, slug: string): Promise<PublicCompany> {
  const company = await findCompany(ctx, slug);
  return showCompany(
    company,
    await ctx.db.select().from(jobs).where(eq(jobs.companyId, company.id))
  );
}

async function findJob(ctx: Ctx, slug: string, jobSlug: string) {
  const company = await findCompany(ctx, slug);
  const [job] = await ctx.db
    .select()
    .from(jobs)
    .where(and(eq(jobs.companyId, company.id), eq(jobs.slug, jobSlug)));
  if (!job || job.status === 'draft' || job.publishedAt === null) throw notFound('job');
  return { company, job };
}

export async function jobPage(ctx: Ctx, slug: string, jobSlug: string): Promise<PublicJob> {
  const { company, job } = await findJob(ctx, slug, jobSlug);
  const [steps, asks] = await Promise.all([
    ctx.db.select().from(stages).where(eq(stages.jobId, job.id)),
    ctx.db.select().from(questions).where(eq(questions.jobId, job.id))
  ]);
  return showJob(company, job, steps, asks);
}

export const publicPaths = async (ctx: Ctx) => {
  const rows = await ctx.db
    .select({ company: companies.slug, job: jobs.slug })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(ne(jobs.status, 'draft'), sql`${jobs.publishedAt} is not null`))
    .limit(5000);
  return [
    ...new Set(rows.map((r) => `/careers/${r.company}`)),
    ...rows.map((r) => `/careers/${r.company}/${r.job}`)
  ];
};

/* ---------- Applying ---------- */

export type ApplyInput = {
  companySlug: string;
  jobSlug: string;
  name: string;
  email: string;
  lines: string;
  answers: Record<string, string>;
  resume: { bytes: Uint8Array; name: string } | null;
  source: string;
  /** A field people don't see. Only a script fills it in. */
  trap: string;
  /** From visitorKey(); never an address. */
  visitor: string;
};
export type ApplyErrors = Partial<Record<'name' | 'email' | 'resume' | (string & {}), string>>;
export type ApplyResult =
  | { ok: true; emailed: boolean; link: string | null; again: boolean }
  | { ok: false; errors: ApplyErrors; message: string };

const isEmail = (value: string) =>
  value.length <= 200 && /^[^\s@<>"(),:;]+@[^\s@<>"(),:;]+\.[^\s@<>"(),:;]{2,}$/.test(value);

export function checkApplication(
  input: Pick<ApplyInput, 'name' | 'email' | 'lines' | 'answers' | 'resume'>,
  asks: { id: string; label: string; required: boolean }[]
): ApplyErrors {
  const errors: ApplyErrors = {};
  if (cleanLine(input.name, 120).length < 2) errors.name = 'Write your name.';
  if (!isEmail(input.email.trim()))
    errors.email = 'Write a full email address, like ada@example.com.';
  if (!input.resume && cleanText(input.lines).length < 20)
    errors.resume = 'Add a PDF, or write a few lines about your work instead.';
  if (input.resume) {
    if (input.resume.bytes.length > maxResumeBytes)
      errors.resume = `This file is larger than ${config.limits.resumeMegabytes} MB. Try a smaller PDF, or write a few lines.`;
    else if (!isPdf(input.resume.bytes))
      errors.resume = 'This file isn’t a PDF we can read. Save it as a PDF, or write a few lines.';
  }
  for (const q of asks)
    if (q.required && !cleanText(input.answers[q.id] ?? ''))
      errors[`q-${q.id}`] = 'Please answer this one.';
  return errors;
}

const firstLine = (text: string) => {
  const sentence = text.split(/(?<=[.!?])\s|\n/)[0]?.trim() ?? '';
  return sentence.length > 72 ? `${sentence.slice(0, 70).replace(/\s+\S*$/, '')}…` : sentence;
};

export async function apply(ctx: Ctx, input: ApplyInput): Promise<ApplyResult> {
  const { company, job } = await findJob(ctx, input.companySlug, input.jobSlug);
  if (input.trap) return { ok: true, emailed: true, link: null, again: false };
  if (job.status !== 'open')
    throw new AppError('conflict', 'This job is no longer open, so nothing was sent.');
  const [steps, asks] = await Promise.all([
    ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(asc(stages.position)),
    ctx.db.select().from(questions).where(eq(questions.jobId, job.id))
  ]);
  const errors = checkApplication(input, asks);
  if (Object.keys(errors).length)
    return { ok: false, errors, message: 'A few things are missing.' };
  const email = input.email.trim().toLowerCase();
  if (!(await mayApply(ctx, input.visitor)) || !(await mayApplyAs(ctx, company.id, email)))
    throw new AppError(
      'limit',
      'That’s a lot of applications from 1 place. What you wrote is saved in this browser. Please try again in an hour.'
    );

  const now = ctx.now();
  const name = cleanLine(input.name, 120);
  const lines = cleanText(input.lines, 5000);
  const answers = Object.fromEntries(
    asks.map((q) => [q.id, cleanText(input.answers[q.id] ?? '', 3000)])
  );
  const created = await ctx.db
    .insert(candidates)
    .values({
      companyId: company.id,
      name,
      email,
      line: firstLine(lines || Object.values(answers).find(Boolean) || ''),
      token: randomToken(),
      createdAt: now,
      lastActiveAt: now
    })
    .onConflictDoNothing()
    .returning();
  const [person] = created.length
    ? created
    : await ctx.db
        .select()
        .from(candidates)
        .where(and(eq(candidates.companyId, company.id), eq(candidates.email, email)));

  const fresh = await ctx.db
    .insert(applications)
    .values({
      companyId: company.id,
      jobId: job.id,
      candidateId: person!.id,
      stageId: steps[0]!.id,
      number: sql`(select coalesce(max(number), 0) + 1 from applications where job_id = ${job.id})`,
      source: cleanLine(input.source, 60) || 'Careers page',
      lines,
      answers,
      stageSince: now,
      waitingSince: now,
      createdAt: now
    })
    .onConflictDoNothing()
    .returning();
  const again = !fresh.length;
  const [app] = again
    ? await ctx.db
        .select()
        .from(applications)
        .where(and(eq(applications.jobId, job.id), eq(applications.candidateId, person!.id)))
    : fresh;

  // The job may have closed a moment ago. Nobody lands in a closed job.
  const [still] = await ctx.db
    .select({ status: jobs.status })
    .from(jobs)
    .where(eq(jobs.id, job.id));
  if (still?.status !== 'open') {
    if (!again) {
      await ctx.db.delete(applications).where(eq(applications.id, app!.id));
      if (created.length) await ctx.db.delete(candidates).where(eq(candidates.id, person!.id));
    }
    throw new AppError('conflict', 'This job closed a moment ago, so nothing was sent.');
  }

  let fileId = app!.fileId;
  if (input.resume) {
    fileId = crypto.randomUUID();
    const key = `companies/${company.id}/resumes/${fileId}.pdf`;
    const fileName = `${slugify(input.resume.name.replace(/\.pdf$/i, ''))}.pdf`;
    try {
      await ctx.files.put(key, input.resume.bytes, fileName);
    } catch {
      if (!again) await ctx.db.delete(applications).where(eq(applications.id, app!.id));
      if (created.length) await ctx.db.delete(candidates).where(eq(candidates.id, person!.id));
      return {
        ok: false,
        errors: {
          resume: 'We couldn’t store the file just now. Try again, or write a few lines instead.'
        },
        message: 'The file didn’t go through.'
      };
    }
    // An earlier resume stays on the page, so nobody can overwrite it.
    await ctx.db.insert(files).values({
      id: fileId,
      companyId: company.id,
      candidateId: person!.id,
      applicationId: app!.id,
      key,
      name: fileName,
      size: input.resume.bytes.length,
      createdAt: now
    });
  }
  if (again) {
    const back = app!.status === 'withdrawn';
    await ctx.db
      .update(applications)
      .set({
        lines: lines || app!.lines,
        answers: {
          ...app!.answers,
          ...Object.fromEntries(Object.entries(answers).filter(([, v]) => v))
        },
        fileId,
        ...(back
          ? {
              status: 'active' as const,
              stageId: steps[0]!.id,
              stageSince: now,
              waitingSince: now,
              closedAt: null
            }
          : {}),
        version: sql`${applications.version} + 1`
      })
      .where(eq(applications.id, app!.id));
  } else if (fileId)
    await ctx.db.update(applications).set({ fileId }).where(eq(applications.id, app!.id));
  await ctx.db.update(candidates).set({ lastActiveAt: now }).where(eq(candidates.id, person!.id));
  const scope = { ...ctx, company };
  await record(scope, null, {
    kind: again ? 'applied.again' : 'applied',
    jobId: job.id,
    candidateId: person!.id,
    applicationId: app!.id
  });
  const delivery = await writeTo(scope, {
    person: person!,
    applicationId: app!.id,
    memberId: null,
    kind: 'received',
    subject: again
      ? `We updated your application for ${job.title}`
      : `We have your application for ${job.title}`,
    body: again
      ? `Hi ${firstName(person!.name)},\n\nYou applied for the ${job.title} job before, so we updated that application with what you just sent. There is still only 1 of you on our board.\n\nIf this wasn’t you, you can withdraw it on your private page.\n\n${company.name}`
      : `Hi ${firstName(person!.name)},\n\nThank you. Your application for the ${job.title} job is here, and a person will read it.\n\nYou’ll hear from us by ${showDate(now + company.answerDays * DAY, company.timezone)}. Your private page shows where you are and what comes next.\n\n${company.name}`
  });
  return {
    ok: true,
    again,
    emailed: delivery === 'sent',
    // Only someone who wrote for the first time may see the link right away.
    // Anybody can type an address that isn't theirs.
    link:
      created.length && delivery !== 'sent' ? links.candidate(ctx, person!.token) : null
  };
}

/* ---------- The candidate's private page ---------- */

const byToken = async (ctx: Ctx, token: string) => {
  if (!/^[0-9a-f]{32}$/.test(token)) throw notFound();
  const [row] = await ctx.db
    .select({ person: candidates, company: companies })
    .from(candidates)
    .innerJoin(companies, eq(companies.id, candidates.companyId))
    .where(eq(candidates.token, token));
  if (!row) throw notFound();
  return row;
};

/** Offered times that are still ahead and still free for every interviewer. */
async function openOptions(ctx: Ctx, interview: typeof interviews.$inferSelect) {
  const taken = await ctx.db
    .select({ from: interviews.startsAt, to: interviews.endsAt })
    .from(interviews)
    .innerJoin(interviewers, eq(interviewers.interviewId, interviews.id))
    .where(
      and(
        eq(interviews.companyId, interview.companyId),
        eq(interviews.status, 'booked'),
        ne(interviews.id, interview.id),
        sql`${interviewers.memberId} in (select member_id from interviewers where interview_id = ${interview.id})`
      )
    );
  return interview.options.filter(
    (from) =>
      from > ctx.now() &&
      !taken.some((t) => from < t.to! && t.from! < from + interview.minutes * MINUTE)
  );
}

export async function candidatePage(ctx: Ctx, token: string) {
  const { person, company } = await byToken(ctx, token);
  const [rows, letters] = await Promise.all([
    ctx.db
      .select({ app: applications, job: jobs, manager: members })
      .from(applications)
      .innerJoin(jobs, eq(jobs.id, applications.jobId))
      .leftJoin(members, eq(members.id, jobs.managerId))
      .where(eq(applications.candidateId, person.id))
      .orderBy(sql`${applications.status} <> 'active'`, desc(applications.createdAt)),
    ctx.db
      .select()
      .from(messages)
      .where(eq(messages.candidateId, person.id))
      .orderBy(desc(messages.createdAt))
  ]);
  const now = ctx.now();
  const apps = await Promise.all(
    rows.map(async ({ app, job, manager }) => {
      const [steps, times] = await Promise.all([
        ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(stages.position),
        ctx.db
          .select()
          .from(interviews)
          .where(and(eq(interviews.applicationId, app.id), ne(interviews.status, 'cancelled')))
          .orderBy(desc(interviews.createdAt))
      ]);
      const next =
        times.find((t) => t.status === 'offered') ??
        times.find((t) => t.status === 'booked' && t.endsAt! > now);
      const seats = next
        ? await ctx.db
            .select({ name: members.name, title: members.title })
            .from(interviewers)
            .innerJoin(members, eq(members.id, interviewers.memberId))
            .where(eq(interviewers.interviewId, next.id))
        : [];
      const hearBy =
        app.status === 'active' && app.waitingSince !== null
          ? app.waitingSince + company.answerDays * DAY
          : null;
      return {
        id: app.id,
        jobTitle: job.title,
        jobSlug: job.slug,
        jobOpen: job.status === 'open',
        status: app.status,
        appliedAt: app.createdAt,
        current: steps.findIndex((s) => s.id === app.stageId),
        steps: steps.map(({ name, length, blurb }) => ({ name, length, blurb })),
        contact: manager ? { name: manager.name, title: manager.title } : null,
        hearBy,
        late: hearBy !== null && hearBy < now,
        asked: next?.status === 'offered' && app.waitingSince !== null,
        interview: next
          ? {
              id: next.id,
              status: next.status as 'offered' | 'booked',
              stageName: steps.find((s) => s.id === next.stageId)?.name ?? '',
              minutes: next.minutes,
              place: next.place,
              startsAt: next.startsAt,
              options: next.status === 'offered' ? await openOptions(ctx, next) : [],
              people: seats
            }
          : null
      };
    })
  );
  return {
    name: person.name,
    company: { name: company.name, slug: company.slug, timezone: company.timezone },
    answerDays: company.answerDays,
    applications: apps,
    messages: letters.map(({ id, subject, body, createdAt, applicationId }) => ({
      id,
      subject,
      body,
      createdAt,
      applicationId
    }))
  };
}
export type CandidatePage = Awaited<ReturnType<typeof candidatePage>>;

const act = async (ctx: Ctx, token: string) => {
  const found = await byToken(ctx, token);
  if (!(await mayActAsCandidate(ctx, token)))
    throw new AppError('limit', 'That was a lot of clicks. Please try again in an hour.');
  return found;
};

const ownInterview = async (ctx: Ctx, candidateId: string, interviewId: string) => {
  const [row] = await ctx.db
    .select({ interview: interviews, app: applications, job: jobs, stage: stages })
    .from(interviews)
    .innerJoin(applications, eq(applications.id, interviews.applicationId))
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(stages, eq(stages.id, interviews.stageId))
    .where(and(eq(interviews.id, interviewId), eq(applications.candidateId, candidateId)));
  if (!row) throw notFound('interview');
  return row;
};

export async function chooseTime(
  ctx: Ctx,
  token: string,
  interviewId: string,
  startsAt: number
) {
  const { person, company } = await act(ctx, token);
  const { interview, app, job, stage } = await ownInterview(ctx, person.id, interviewId);
  if (interview.status === 'booked' && interview.startsAt === startsAt)
    return { startsAt, emailed: true };
  if (interview.status !== 'offered')
    throw new AppError('conflict', 'These times are no longer open. Reload to see what changed.');
  if (!interview.options.includes(startsAt) || startsAt <= ctx.now())
    throw new AppError('invalid', 'That time isn’t open anymore. Please choose another one.');
  const endsAt = startsAt + interview.minutes * MINUTE;
  // 1 statement checks every interviewer's calendar and books. 2 candidates
  // who choose the same hour at the same moment can't both get it.
  const booked = await ctx.db
    .update(interviews)
    .set({ status: 'booked', startsAt, endsAt, sequence: interview.sequence + 1 })
    .where(
      and(
        eq(interviews.id, interview.id),
        eq(interviews.status, 'offered'),
        eq(interviews.sequence, interview.sequence),
        sql`not exists (
          select 1 from interviewers mine
          join interviewers theirs on theirs.member_id = mine.member_id and theirs.interview_id <> mine.interview_id
          join interviews other on other.id = theirs.interview_id
          where mine.interview_id = ${interview.id}
            and other.status = 'booked'
            and other.starts_at < ${endsAt} and other.ends_at > ${startsAt}
        )`
      )
    )
    .returning({ id: interviews.id });
  if (!booked.length)
    throw new AppError('conflict', 'Someone just took that time. Please choose another one.');
  const scope = { ...ctx, company };
  await ctx.db.batch([
    ctx.db
      .update(applications)
      .set({ waitingSince: endsAt, version: sql`${applications.version} + 1` })
      .where(eq(applications.id, app.id)),
    ctx.db
      .update(candidates)
      .set({ lastActiveAt: ctx.now() })
      .where(eq(candidates.id, person.id)),
    record(scope, null, {
      kind: 'booked',
      jobId: job.id,
      candidateId: person.id,
      applicationId: app.id,
      detail: { stage: stage.name, at: startsAt }
    })
  ]);
  const when = `${showWhen(startsAt, company.timezone)} (${showZone(startsAt, company.timezone)})`;
  const delivery = await writeTo(scope, {
    person,
    applicationId: app.id,
    memberId: null,
    kind: 'booked',
    subject: `Confirmed: ${stage.name} on ${showDate(startsAt, company.timezone)}`,
    body: `Hi ${firstName(person.name)},\n\nYour time is confirmed.\n\n${stage.name}, ${count(interview.minutes, 'minute')}\n${when}${interview.place ? `\n${interview.place}` : ''}\n\nYour private page has the calendar file and the names of the people you’ll meet. If something comes up, you can ask for another time there.\n\n${company.name}`,
    button: {
      label: 'Add to your calendar',
      url: links.calendar(ctx, person.token, interview.id)
    }
  });
  await tellInterviewers(scope, {
    interviewId: interview.id,
    kind: 'confirmed',
    name: person.name,
    candidateId: person.id,
    jobTitle: job.title,
    stageName: stage.name,
    startsAt,
    place: interview.place
  });
  return { startsAt, emailed: delivery === 'sent' };
}

/** None of the times work, or a confirmed time no longer does. */
export async function askForOtherTimes(ctx: Ctx, token: string, interviewId: string) {
  const { person, company } = await act(ctx, token);
  const { interview, app, job, stage } = await ownInterview(ctx, person.id, interviewId);
  if (interview.status === 'cancelled' || app.status !== 'active')
    throw new AppError('conflict', 'This interview is no longer planned.');
  const scope = { ...ctx, company };
  if (interview.status === 'booked') {
    if (interview.startsAt! <= ctx.now())
      throw new AppError('invalid', 'This interview has already started.');
    await ctx.db
      .update(interviews)
      .set({
        status: 'offered',
        options: [],
        startsAt: null,
        endsAt: null,
        sequence: interview.sequence + 1
      })
      .where(eq(interviews.id, interview.id));
    await tellInterviewers(scope, {
      interviewId: interview.id,
      kind: 'changed',
      name: person.name,
      candidateId: person.id,
      jobTitle: job.title,
      stageName: stage.name,
      startsAt: null,
      place: ''
    });
  }
  await ctx.db.batch([
    ctx.db
      .update(applications)
      .set({ waitingSince: ctx.now(), version: sql`${applications.version} + 1` })
      .where(eq(applications.id, app.id)),
    record(scope, null, {
      kind: 'asked.times',
      jobId: job.id,
      candidateId: person.id,
      applicationId: app.id,
      detail: { stage: stage.name }
    })
  ]);
  return { asked: true };
}

export async function withdraw(ctx: Ctx, token: string, applicationId: string) {
  const { person, company } = await act(ctx, token);
  const now = ctx.now();
  const [app] = await ctx.db
    .update(applications)
    .set({
      status: 'withdrawn',
      waitingSince: null,
      closedAt: now,
      version: sql`${applications.version} + 1`
    })
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.candidateId, person.id),
        eq(applications.status, 'active')
      )
    )
    .returning();
  if (!app) throw new AppError('conflict', 'This application is already closed.');
  const scope = { ...ctx, company };
  const planned = await ctx.db
    .select({ interview: interviews, stage: stages, job: jobs })
    .from(interviews)
    .innerJoin(stages, eq(stages.id, interviews.stageId))
    .innerJoin(jobs, eq(jobs.id, stages.jobId))
    .where(
      and(
        eq(interviews.applicationId, app.id),
        ne(interviews.status, 'cancelled'),
        sql`(${interviews.startsAt} is null or ${interviews.startsAt} > ${now})`
      )
    );
  for (const { interview, stage, job } of planned) {
    await ctx.db
      .update(interviews)
      .set({ status: 'cancelled', sequence: interview.sequence + 1 })
      .where(eq(interviews.id, interview.id));
    if (interview.status === 'booked')
      await tellInterviewers(scope, {
        interviewId: interview.id,
        kind: 'changed',
        name: person.name,
        candidateId: person.id,
        jobTitle: job.title,
        stageName: stage.name,
        startsAt: null,
        place: ''
      });
  }
  await record(scope, null, {
    kind: 'withdrew',
    jobId: app.jobId,
    candidateId: person.id,
    applicationId: app.id
  });
  return { withdrawn: true };
}

/* ---------- Calendar files ---------- */

export async function candidateCalendar(ctx: Ctx, token: string, interviewId: string) {
  const { person, company } = await byToken(ctx, token);
  const { interview, job, stage } = await ownInterview(ctx, person.id, interviewId);
  if (interview.startsAt === null) throw notFound('interview');
  return calendarFile({
    id: interview.id,
    title: `${stage.name} at ${company.name}`,
    description: `For the ${job.title} job.\n${links.candidate(ctx, person.token)}`,
    place: interview.place,
    startsAt: interview.startsAt,
    endsAt: interview.endsAt!,
    sequence: interview.sequence,
    cancelled: interview.status === 'cancelled',
    now: ctx.now()
  });
}

/* ---------- Joining a team ---------- */

export type SignedIn = { id: string; name: string; email: string };

const openInvitation = async (ctx: Ctx, token: string) => {
  const [row] = await ctx.db
    .select({ invitation: invitations, company: companies })
    .from(invitations)
    .innerJoin(companies, eq(companies.id, invitations.companyId))
    .where(eq(invitations.tokenHash, await sha256(token)));
  if (
    !row ||
    row.invitation.acceptedAt !== null ||
    row.invitation.revokedAt !== null ||
    row.invitation.expiresAt <= ctx.now()
  )
    throw new AppError(
      'not_found',
      `This invitation was already used, replaced, or is older than ${config.limits.invitationDays} days. Ask for a new one.`
    );
  return row;
};

export async function readInvitation(ctx: Ctx, token: string) {
  const { invitation, company } = await openInvitation(ctx, token);
  return { company: company.name, role: invitation.role, email: invitation.email };
}

export async function acceptInvitation(ctx: Ctx, token: string, user: SignedIn) {
  const { invitation, company } = await openInvitation(ctx, token);
  if (invitation.email !== user.email.toLowerCase())
    throw new AppError(
      'forbidden',
      `This invitation is for ${invitation.email}. Sign in with that address to use it.`
    );
  const [already] = await ctx.db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.companyId, company.id), eq(members.userId, user.id)));
  if (already) throw new AppError('conflict', `You’re already on the team of ${company.name}.`);
  const used = await ctx.db
    .update(invitations)
    .set({ acceptedAt: ctx.now() })
    .where(
      and(
        eq(invitations.id, invitation.id),
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt)
      )
    )
    .returning({ id: invitations.id });
  if (!used.length) throw new AppError('conflict', 'This invitation was just used.');
  const member = await addMember(ctx, company, user, invitation.role);
  await record({ ...ctx, company }, member, { kind: 'joined' });
  return { companyId: company.id };
}

const addMember = async (ctx: Ctx, company: Company, user: SignedIn, role: Role) => {
  const [member] = await ctx.db
    .insert(members)
    .values({
      companyId: company.id,
      userId: user.id,
      name: cleanLine(user.name, 80) || user.email,
      email: user.email.toLowerCase(),
      role,
      timezone: company.timezone,
      workFrom: config.defaults.workFrom,
      workTo: config.defaults.workTo,
      createdAt: ctx.now()
    })
    .returning();
  return member!;
};

/** A new account gets a company of its own. */
export async function createCompany(
  ctx: Ctx,
  user: SignedIn,
  input: { name: string; timezone: string },
  reserved: string[] = []
) {
  const name = cleanLine(input.name, 80);
  if (name.length < 2) throw new AppError('invalid', 'Give the company a name.');
  const [owns] = await ctx.db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.userId, user.id), eq(members.role, 'owner')));
  if (owns) throw new AppError('conflict', 'You already have a company.');
  const wanted = slugify(name);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? wanted : `${wanted}-${n}`;
    if (reserved.includes(slug)) continue;
    const [company] = await ctx.db
      .insert(companies)
      .values({
        slug,
        name,
        timezone: input.timezone,
        answerDays: config.defaults.answerDays,
        keepMonths: config.defaults.keepMonths,
        createdAt: ctx.now()
      })
      .onConflictDoNothing()
      .returning();
    if (!company) continue;
    const member = await addMember(ctx, company, user, 'owner');
    await record({ ...ctx, company }, member, { kind: 'company.created' });
    return { companyId: company.id };
  }
}

