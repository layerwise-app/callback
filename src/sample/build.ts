import type * as t from '~/db/schema';
import type { Company, Db } from '~/core/context';
import { DAY, HOUR, MINUTE } from '~/core/context';
import { subjects } from '~/core/drafts';
import { firstName } from '~/core/text';
import { fromLocal, local, showDate } from '~/core/time';
import { candidates as people } from './candidates';
import { company as about, team } from './company';
import { jobs as sampleJobs } from './jobs';
import type { SampleCandidate, SampleJob } from './types';

type Row<K extends keyof typeof t> = (typeof t)[K] extends { $inferInsert: infer I } ? I : never;

const minutesOf = (length: string) => {
  const n = Number(/\d+/.exec(length)?.[0] ?? 30);
  return /hour/.test(length) ? n * 60 : n;
};

/** The same 32 characters every time. Only the demo uses this; real links are random. */
export function sampleToken(key: string) {
  let out = '';
  let h = 2166136261;
  for (let round = 0; out.length < 32; round++) {
    for (const char of `${key}:${round}`) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
    out += (h >>> 0).toString(16).padStart(8, '0');
  }
  return out.slice(0, 32);
}

const kindOf = (job: SampleJob, name: string) => {
  const stage = job.stages.findIndex((s) => s.name === name);
  if (stage < 0) throw new Error(`${job.key} has no step called “${name}”.`);
  return { id: `${job.key}-${stage}`, index: stage, stage: job.stages[stage]! };
};

/**
 * A person's id is also the address of their page. For jobs with a first look
 * without a name, it must not say who they are.
 */
const nameless = new Set(
  sampleJobs.filter((j) => j.firstLook).flatMap((j) => (people[j.key] ?? []).map((p) => p.key))
);
export const personId = (key: string) =>
  nameless.has(key) ? `applicant-${sampleToken(key).slice(0, 8)}` : key;

export const sampleFile = (key: string) => `/sample/resumes/${key}.pdf`;

/** Company and jobs. The public sample pages need nothing else. */
export function buildJobs(now: number) {
  const { slug, name, headline, intro, city, region, country, timezone } = about;
  const company: Company = {
    id: 'sample',
    slug,
    name,
    headline,
    intro,
    city,
    region,
    country,
    timezone,
    answerDays: about.answerDays,
    keepMonths: about.keepMonths,
    createdAt: now - 400 * DAY
  };
  const jobs: (typeof t.jobs.$inferSelect)[] = [];
  const stages: (typeof t.stages.$inferSelect)[] = [];
  const questions: (typeof t.questions.$inferSelect)[] = [];
  for (const [order, job] of sampleJobs.entries()) {
    jobs.push({
      id: job.key,
      companyId: company.id,
      slug: job.slug,
      title: job.title,
      summary: job.summary,
      work: job.work,
      firstMonth: job.firstMonth,
      looking: job.looking,
      city: job.workplace === 'remote' ? '' : city,
      region: job.workplace === 'remote' ? '' : region,
      country,
      workplace: job.workplace,
      hours: job.hours,
      employment: job.employment,
      payFrom: job.pay.from,
      payTo: job.pay.to,
      payUnit: job.pay.unit,
      noPayReason: '',
      status: job.filled === undefined ? 'open' : 'filled',
      managerId: job.manager,
      firstLook: job.firstLook ?? false,
      publishedAt: now - job.online * DAY,
      closedAt: job.filled === undefined ? null : now - job.filled * DAY,
      createdAt: now - (job.online + 2) * DAY + (sampleJobs.length - order) * MINUTE
    });
    for (const [position, s] of job.stages.entries())
      stages.push({
        id: `${job.key}-${position}`,
        jobId: job.key,
        position,
        name: s.name,
        kind: s.kind,
        length: s.length,
        blurb: s.blurb,
        criteria: (s.judge ?? []).map(([label, hint], i) => ({ id: `c${i + 1}`, label, hint }))
      });
    for (const [position, q] of job.questions.entries())
      questions.push({
        id: `${job.key}-q${position}`,
        jobId: job.key,
        position,
        label: q.ask,
        kind: q.kind,
        required: q.required ?? false,
        aboutPay: q.aboutPay ?? false
      });
  }
  return { company, jobs, stages, questions };
}

/** All sample rows, with every date counted from the visitor's own today. */
export function buildSample(now: number) {
  const base = buildJobs(now);
  const { company } = base;
  const today = local(now, company.timezone);
  /** The nth working day from today, at an hour in Duluth. */
  const workday = (n: number, hour: number) => {
    let day = today.day;
    let weekday = today.weekday;
    const step = n < 0 ? -1 : 1;
    const isWork = () => weekday >= 1 && weekday <= 5;
    const go = () => {
      day += step;
      weekday = (weekday + step + 7) % 7;
    };
    if (n === 0) while (!isWork()) go();
    for (let left = Math.abs(n); left > 0; ) {
      go();
      if (isWork()) left--;
    }
    const date = new Date(Date.UTC(today.year, today.month - 1, day));
    return fromLocal(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      hour * 60,
      company.timezone
    )!;
  };

  const members: Row<'members'>[] = team.map((m, i) => ({
    id: m.key,
    companyId: company.id,
    userId: null,
    name: m.name,
    email: m.email,
    title: m.title,
    role: m.role,
    timezone: m.timezone,
    workFrom: m.from * 60,
    workTo: m.to * 60,
    removedAt: null,
    createdAt: company.createdAt + i * MINUTE
  }));
  const nameOf = (key: string) => {
    const found = team.find((m) => m.key === key);
    if (!found) throw new Error(`Nobody on the sample team has the key “${key}”.`);
    return found.name;
  };

  const candidates: Row<'candidates'>[] = [];
  const applications: Row<'applications'>[] = [];
  const files: Row<'files'>[] = [];
  const interviews: Row<'interviews'>[] = [];
  const interviewers: Row<'interviewers'>[] = [];
  const scorecards: Row<'scorecards'>[] = [];
  const notes: Row<'notes'>[] = [];
  const messages: Row<'messages'>[] = [];
  const changes: Omit<Row<'changes'>, 'seq'>[] = [];
  const numbers = new Map<string, number>();

  const add = (
    job: SampleJob,
    person: SampleCandidate,
    app: { stage: string; status?: SampleCandidate['status']; applied: number; waited?: number; answers: string[]; first: boolean }
  ) => {
    const id = `${personId(person.key)}--${job.key}`;
    const at = kindOf(job, app.stage);
    // Spread over the day, so 2 people never applied in the same second.
    const appliedAt = Math.min(now - app.applied * DAY - ((id.length * 37) % 300) * MINUTE, now - 25 * MINUTE);
    const number = (numbers.get(job.key) ?? 0) + 1;
    numbers.set(job.key, number);
    const meeting = app.first ? person.interview : undefined;
    const startsAt = meeting && !meeting.offered ? workday(meeting.day, meeting.hour) : null;
    const length = meeting ? minutesOf(kindOf(job, meeting.stage).stage.length) * MINUTE : 0;
    const heard = Math.max(
      appliedAt,
      app.waited !== undefined
        ? now - app.waited * DAY - 2 * HOUR
        : startsAt !== null && startsAt < now
          ? startsAt - 3 * DAY
          : now - 2 * DAY
    );
    const status = app.status ?? 'active';
    const end = job.filled !== undefined ? now - job.filled * DAY : Math.max(appliedAt + DAY, now - 6 * DAY);
    const last = status === 'active' ? heard : end;
    const waitingSince =
      status !== 'active' || meeting?.offered
        ? null
        : startsAt !== null
          ? startsAt + length
          : app.waited === app.applied
            ? appliedAt
            : heard;
    const note = (kind: string, when: number, who: string | null, detail = {}) =>
      changes.push({
        companyId: company.id,
        jobId: job.key,
        candidateId: personId(person.key),
        applicationId: id,
        memberId: who,
        actor: who ? nameOf(who) : 'Candidate',
        kind,
        detail,
        createdAt: when
      });

    applications.push({
      id,
      companyId: company.id,
      jobId: job.key,
      candidateId: personId(person.key),
      stageId: at.id,
      number,
      status,
      source: person.from,
      lines: person.note,
      answers: Object.fromEntries(app.answers.map((a, i) => [`${job.key}-q${i}`, a])),
      fileId: `resume-${person.key}`,
      version: 1 + at.index,
      stageSince: at.index ? last : appliedAt,
      waitingSince,
      revealedAt: null,
      createdAt: appliedAt,
      closedAt: status === 'active' ? null : end
    });
    note('applied', appliedAt, null);
    messages.push({
      companyId: company.id,
      candidateId: personId(person.key),
      applicationId: id,
      memberId: null,
      kind: 'received',
      subject: `We have your application for ${job.title}`,
      body: `Hi ${firstName(person.name)},\n\nThank you. Your application for the ${job.title} job is here, and a person will read it.\n\nYou’ll hear from us by ${showDate(appliedAt + company.answerDays * DAY, company.timezone)}. Your private page shows where you are and what comes next.\n\n${company.name}`,
      email: 'demo',
      createdAt: appliedAt
    });
    for (let i = 1; i <= at.index; i++) {
      const when = appliedAt + ((last - appliedAt) * i) / at.index;
      note('moved', when, job.manager, {
        from: `${job.key}-${i - 1}`,
        to: `${job.key}-${i}`,
        fromName: job.stages[i - 1]!.name,
        toName: job.stages[i]!.name
      });
      if (status === 'active' || i < at.index)
        messages.push({
          companyId: company.id,
          candidateId: personId(person.key),
          applicationId: id,
          memberId: job.manager,
          kind: 'update',
          subject: subjects.update(job.title, company.name),
          body: `Hi ${firstName(person.name)},\n\nGood news: you’re 1 step further. Next comes ${job.stages[i]!.name}. ${job.stages[i]!.blurb}\n\n${nameOf(job.manager)}\n${company.name}`,
          email: 'demo',
          createdAt: when
        });
    }
    if (status === 'hired' || status === 'declined') {
      note(status, end, job.manager);
      messages.push({
        companyId: company.id,
        candidateId: personId(person.key),
        applicationId: id,
        memberId: job.manager,
        kind: status === 'hired' ? 'hire' : 'decline',
        subject: subjects[status === 'hired' ? 'hire' : 'decline'](job.title, company.name),
        body:
          status === 'hired'
            ? `Hi ${firstName(person.name)},\n\nWe’d like you to join us. The finishing room is ready, and all 4 windows are clean.\n\n${nameOf(job.manager)}\n${company.name}`
            : `Hi ${firstName(person.name)},\n\nWe’ve decided not to go further with your application for the ${job.title} job. Someone else was a closer match, and that is about this job, not about your work.\n\nIf another job here fits you later, please write again. You won’t have to start over.\n\n${nameOf(job.manager)}\n${company.name}`,
        email: 'demo',
        createdAt: end
      });
    }
    if (status === 'withdrawn') note('withdrew', end, null);
    if (!app.first) return;

    const seat = (stageId: string, memberId: string, interviewId: string | null, when: number) => {
      const existing = interviewers.find(
        (s) => s.applicationId === id && s.stageId === stageId && s.memberId === memberId
      );
      if (existing) existing.interviewId ??= interviewId;
      else
        interviewers.push({
          id: `${id}--${stageId}--${memberId}`,
          companyId: company.id,
          applicationId: id,
          stageId,
          memberId,
          interviewId,
          createdAt: when
        });
    };
    if (meeting) {
      const stage = kindOf(job, meeting.stage);
      const interviewId = `interview-${person.key}`;
      const offers = meeting.offered
        ? [0, 1, 2].map((n) => workday(meeting.day + n, meeting.hour + n * 2))
        : [startsAt!];
      interviews.push({
        id: interviewId,
        companyId: company.id,
        applicationId: id,
        stageId: stage.id,
        status: meeting.offered ? 'offered' : 'booked',
        options: offers,
        minutes: length / MINUTE,
        startsAt,
        endsAt: startsAt === null ? null : startsAt + length,
        place: /call/i.test(meeting.stage) || job.workplace === 'remote' ? 'We’ll call you' : 'The boathouse, Duluth harbor',
        sequence: meeting.offered ? 0 : 1,
        createdAt: heard
      });
      note('offered', heard, job.manager, { stage: meeting.stage, times: 3 });
      if (startsAt !== null)
        note('booked', heard + 3 * HOUR, null, { stage: meeting.stage, at: startsAt });
      for (const who of meeting.with) {
        nameOf(who);
        seat(stage.id, who, interviewId, heard);
      }
    }
    for (const { stage, people: who } of person.asked ?? [])
      for (const key of who) {
        nameOf(key);
        seat(kindOf(job, stage).id, key, null, heard);
      }
    for (const [i, card] of (person.cards ?? []).entries()) {
      const stage = kindOf(job, card.stage);
      const judged = stage.stage.judge ?? [];
      if (judged.length !== card.marks.length)
        throw new Error(`${person.name}: a card for “${card.stage}” needs ${judged.length} marks.`);
      const during = meeting?.stage === card.stage && startsAt !== null ? startsAt + length : null;
      const passed = appliedAt + ((last - appliedAt) * Math.min(stage.index + 0.6, at.index || 1)) / (at.index || 1);
      const sentAt = Math.min(during !== null ? during + (i + 1) * 20 * MINUTE : passed + i * 11 * MINUTE, now - (8 - (i % 8)) * MINUTE);
      seat(stage.id, card.by, during !== null ? `interview-${person.key}` : null, sentAt - DAY);
      scorecards.push({
        id: `card-${id}-${stage.index}-${card.by}`,
        companyId: company.id,
        applicationId: id,
        stageId: stage.id,
        memberId: card.by,
        marks: Object.fromEntries(
          card.marks.map(([step, reason], n) => [`c${n + 1}`, { step, reason }])
        ),
        recommendation: card.recommend[0],
        summary: card.recommend[1],
        sentAt,
        updatedAt: sentAt
      });
      note('carded', sentAt, card.by, { stage: card.stage });
    }
    for (const [i, n] of (person.notes ?? []).entries()) {
      const when = now - n.daysAgo * DAY - (i + 1) * 47 * MINUTE;
      notes.push({
        id: `note-${person.key}-${i}`,
        companyId: company.id,
        candidateId: personId(person.key),
        applicationId: id,
        memberId: n.by,
        body: n.text,
        createdAt: when
      });
      note('noted', when, n.by);
    }
  };

  const queue: Parameters<typeof add>[] = [];
  for (const job of sampleJobs)
    for (const person of people[job.key] ?? []) {
      candidates.push({
        id: personId(person.key),
        companyId: company.id,
        name: person.name,
        email: `${person.key.replace(/-/g, '.')}@example.com`,
        line: person.line,
        token: sampleToken(person.key),
        createdAt: now - person.applied * DAY,
        lastActiveAt: now - Math.min(person.applied, person.also?.applied ?? 999) * DAY
      });
      files.push({
        id: `resume-${person.key}`,
        companyId: company.id,
        candidateId: personId(person.key),
        applicationId: `${personId(person.key)}--${job.key}`,
        key: sampleFile(person.key),
        name: `${person.key}.pdf`,
        size: 3000,
        createdAt: now - person.applied * DAY
      });
      queue.push([job, person, { ...person, first: true }]);
      const second = person.also && sampleJobs.find((j) => j.key === person.also!.job);
      if (person.also && second) queue.push([second, person, { ...person.also, first: false }]);
    }
  queue.sort((a, b) => b[2].applied - a[2].applied);
  for (const args of queue) add(...args);
  changes.sort((a, b) => a.createdAt - b.createdAt);

  return {
    ...base,
    members,
    candidates,
    applications,
    files,
    interviews,
    interviewers,
    scorecards,
    notes,
    messages,
    changes
  };
}
export type Sample = ReturnType<typeof buildSample>;

/** Fills an empty database with the sample company. */
export async function seedSample(db: Db, schema: typeof t, now: number) {
  const s = buildSample(now);
  await db.insert(schema.companies).values(s.company);
  const tables = [
    [schema.members, s.members],
    [schema.jobs, s.jobs],
    [schema.stages, s.stages],
    [schema.questions, s.questions],
    [schema.candidates, s.candidates],
    [schema.applications, s.applications],
    [schema.files, s.files],
    [schema.interviews, s.interviews],
    [schema.interviewers, s.interviewers],
    [schema.scorecards, s.scorecards],
    [schema.notes, s.notes],
    [schema.messages, s.messages],
    [schema.changes, s.changes]
  ] as const;
  for (const [table, rows] of tables)
    for (let i = 0; i < rows.length; i += 40)
      // Each pair above belongs together; the compiler can't see that here.
      await db.insert(table as typeof schema.members).values(rows.slice(i, i + 40) as never);
  return s;
}

