import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';

// Better Auth tables. After adding an auth plugin, run
// `pnpm run auth:generate --yes`, copy only its new tables and columns from the
// generated `auth-schema.ts` into this section, then delete that file.

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  role: text('role'),
  banned: integer('banned', { mode: 'boolean' }).default(false),
  banReason: text('ban_reason'),
  banExpires: integer('ban_expires', { mode: 'timestamp' })
});

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  impersonatedBy: text('impersonated_by')
});

export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: integer('access_token_expires_at', {
    mode: 'timestamp'
  }),
  refreshTokenExpiresAt: integer('refresh_token_expires_at', {
    mode: 'timestamp'
  }),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
});

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(
    () => new Date()
  ),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(
    () => new Date()
  )
});

// Callback's own tables. Times are whole milliseconds since 1970, so the same
// code runs on D1, in the tests, and in the visitor's browser for /demo.

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export type Role = 'owner' | 'manager' | 'interviewer';
export type Criterion = { id: string; label: string; hint: string };
/** 1 strong no, 2 no, 3 yes, 4 strong yes. */
export type Step = 1 | 2 | 3 | 4;
export type Mark = { step: Step | null; reason: string };

export const companies = sqliteTable('companies', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  headline: text('headline').notNull().default(''),
  intro: text('intro').notNull().default(''),
  city: text('city').notNull().default(''),
  region: text('region').notNull().default(''),
  country: text('country').notNull().default('US'),
  timezone: text('timezone').notNull(),
  answerDays: integer('answer_days').notNull(),
  keepMonths: integer('keep_months').notNull(),
  createdAt: integer('created_at').notNull()
});

export const members = sqliteTable(
  'members',
  {
    id: id(),
    companyId: text('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    title: text('title').notNull().default(''),
    role: text('role').$type<Role>().notNull(),
    timezone: text('timezone').notNull(),
    workFrom: integer('work_from').notNull(),
    workTo: integer('work_to').notNull(),
    removedAt: integer('removed_at'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    uniqueIndex('members_company_user_idx').on(t.companyId, t.userId),
    index('members_user_idx').on(t.userId)
  ]
);

export const invitations = sqliteTable(
  'invitations',
  {
    id: id(),
    companyId: text('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role').$type<Role>().notNull(),
    /** SHA-256 of the token; the token itself is only in the link. */
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: text('invited_by').notNull(),
    expiresAt: integer('expires_at').notNull(),
    acceptedAt: integer('accepted_at'),
    revokedAt: integer('revoked_at'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('invitations_company_idx').on(t.companyId)]
);

export const jobs = sqliteTable(
  'jobs',
  {
    id: id(),
    companyId: text('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    work: text('work').notNull().default(''),
    firstMonth: text('first_month').notNull().default(''),
    looking: text('looking').notNull().default(''),
    city: text('city').notNull().default(''),
    region: text('region').notNull().default(''),
    country: text('country').notNull().default('US'),
    workplace: text('workplace')
      .$type<'site' | 'hybrid' | 'remote'>()
      .notNull()
      .default('site'),
    hours: text('hours').notNull().default(''),
    employment: text('employment')
      .$type<'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'TEMPORARY'>()
      .notNull()
      .default('FULL_TIME'),
    payFrom: integer('pay_from'),
    payTo: integer('pay_to'),
    payUnit: text('pay_unit').$type<'HOUR' | 'YEAR'>().notNull().default('HOUR'),
    noPayReason: text('no_pay_reason').notNull().default(''),
    status: text('status')
      .$type<'draft' | 'open' | 'filled' | 'closed'>()
      .notNull()
      .default('draft'),
    managerId: text('manager_id').references(() => members.id, {
      onDelete: 'set null'
    }),
    /** Hide names, schools, and addresses while someone is in the first stage. */
    firstLook: integer('first_look', { mode: 'boolean' }).notNull().default(false),
    publishedAt: integer('published_at'),
    closedAt: integer('closed_at'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    uniqueIndex('jobs_company_slug_idx').on(t.companyId, t.slug),
    index('jobs_manager_idx').on(t.managerId)
  ]
);

export const stages = sqliteTable(
  'stages',
  {
    id: id(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    kind: text('kind')
      .$type<'new' | 'review' | 'interview' | 'offer'>()
      .notNull(),
    length: text('length').notNull().default(''),
    blurb: text('blurb').notNull().default(''),
    criteria: text('criteria', { mode: 'json' }).$type<Criterion[]>().notNull()
  },
  (t) => [index('stages_job_idx').on(t.jobId)]
);

export const questions = sqliteTable(
  'questions',
  {
    id: id(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    label: text('label').notNull(),
    kind: text('kind').$type<'short' | 'long' | 'yesno'>().notNull(),
    required: integer('required', { mode: 'boolean' }).notNull().default(false),
    /** About pay: interviewers never see the answer. */
    aboutPay: integer('about_pay', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => [index('questions_job_idx').on(t.jobId)]
);

export const candidates = sqliteTable(
  'candidates',
  {
    id: id(),
    companyId: text('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    line: text('line').notNull().default(''),
    /** 128 random bits. Opens the candidate's private page. */
    token: text('token').notNull().unique(),
    createdAt: integer('created_at').notNull(),
    lastActiveAt: integer('last_active_at').notNull()
  },
  (t) => [uniqueIndex('candidates_company_email_idx').on(t.companyId, t.email)]
);

export const applications = sqliteTable(
  'applications',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    candidateId: text('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'cascade' }),
    stageId: text('stage_id')
      .notNull()
      .references(() => stages.id),
    /** "Applicant 14" while the name is hidden. */
    number: integer('number').notNull(),
    status: text('status')
      .$type<'active' | 'hired' | 'declined' | 'withdrawn'>()
      .notNull()
      .default('active'),
    source: text('source').notNull().default('Careers page'),
    /** A few typed lines instead of, or next to, the resume. */
    lines: text('lines').notNull().default(''),
    answers: text('answers', { mode: 'json' })
      .$type<Record<string, string>>()
      .notNull(),
    fileId: text('file_id'),
    /** Goes up with every move; a stale number means someone else was faster. */
    version: integer('version').notNull().default(1),
    stageSince: integer('stage_since').notNull(),
    /** When their wait for an answer began. Empty while the ball is with them. */
    waitingSince: integer('waiting_since'),
    revealedAt: integer('revealed_at'),
    createdAt: integer('created_at').notNull(),
    closedAt: integer('closed_at')
  },
  (t) => [
    uniqueIndex('applications_job_candidate_idx').on(t.jobId, t.candidateId),
    index('applications_company_idx').on(t.companyId),
    index('applications_candidate_idx').on(t.candidateId)
  ]
);

export const files = sqliteTable(
  'files',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    candidateId: text('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'cascade' }),
    applicationId: text('application_id').notNull(),
    key: text('key').notNull(),
    name: text('name').notNull(),
    size: integer('size').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('files_candidate_idx').on(t.candidateId)]
);

export const interviews = sqliteTable(
  'interviews',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    applicationId: text('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    stageId: text('stage_id').notNull(),
    status: text('status')
      .$type<'offered' | 'booked' | 'cancelled'>()
      .notNull(),
    options: text('options', { mode: 'json' }).$type<number[]>().notNull(),
    minutes: integer('minutes').notNull(),
    startsAt: integer('starts_at'),
    endsAt: integer('ends_at'),
    place: text('place').notNull().default(''),
    /** Calendar apps replace an event when this number goes up. */
    sequence: integer('sequence').notNull().default(0),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    index('interviews_company_starts_idx').on(t.companyId, t.startsAt),
    index('interviews_application_idx').on(t.applicationId)
  ]
);

/** Who judges an application at a stage, with or without a meeting. */
export const interviewers = sqliteTable(
  'interviewers',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    applicationId: text('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    stageId: text('stage_id').notNull(),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    interviewId: text('interview_id'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    uniqueIndex('interviewers_unique_idx').on(
      t.applicationId,
      t.stageId,
      t.memberId
    ),
    index('interviewers_member_idx').on(t.memberId),
    index('interviewers_interview_idx').on(t.interviewId)
  ]
);

export const scorecards = sqliteTable(
  'scorecards',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    applicationId: text('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    stageId: text('stage_id').notNull(),
    memberId: text('member_id').notNull(),
    marks: text('marks', { mode: 'json' })
      .$type<Record<string, Mark>>()
      .notNull(),
    recommendation: integer('recommendation').$type<Step>(),
    summary: text('summary').notNull().default(''),
    /** Empty while it is a draft. A sent card can't be changed. */
    sentAt: integer('sent_at'),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [
    uniqueIndex('scorecards_unique_idx').on(
      t.applicationId,
      t.stageId,
      t.memberId
    )
  ]
);

export const notes = sqliteTable(
  'notes',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    candidateId: text('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'cascade' }),
    applicationId: text('application_id').notNull(),
    memberId: text('member_id').notNull(),
    body: text('body').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('notes_candidate_idx').on(t.candidateId)]
);

export const messages = sqliteTable(
  'messages',
  {
    id: id(),
    companyId: text('company_id').notNull(),
    candidateId: text('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'cascade' }),
    applicationId: text('application_id').notNull(),
    /** Empty for the messages the app writes itself, like "we got it". */
    memberId: text('member_id'),
    kind: text('kind')
      .$type<
        | 'received'
        | 'update'
        | 'times'
        | 'booked'
        | 'changed'
        | 'decline'
        | 'hire'
        | 'link'
      >()
      .notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    email: text('email')
      .$type<'sent' | 'failed' | 'limit' | 'demo'>()
      .notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('messages_candidate_idx').on(t.candidateId)]
);

/** Who did what. `seq` is also the cursor a visible board asks with. */
export const changes = sqliteTable(
  'changes',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    companyId: text('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    jobId: text('job_id'),
    candidateId: text('candidate_id'),
    applicationId: text('application_id'),
    memberId: text('member_id'),
    /** Name of the person at that moment, or "Candidate". */
    actor: text('actor').notNull(),
    kind: text('kind').notNull(),
    detail: text('detail', { mode: 'json' })
      .$type<Record<string, string | number | null>>()
      .notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    index('changes_job_idx').on(t.jobId, t.seq),
    index('changes_candidate_idx').on(t.candidateId)
  ]
);

/** Rate limits and the daily email count. Keys never hold a raw address. */
export const counters = sqliteTable('counters', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  expiresAt: integer('expires_at').notNull()
});
