/** Step on a scorecard: 1 strong no, 2 no, 3 yes, 4 strong yes. */
type Step = 1 | 2 | 3 | 4;

export type SampleMember = {
  key: string;
  name: string;
  title: string;
  email: string;
  role: 'owner' | 'manager' | 'interviewer';
  timezone: string;
  /** Working hours, in hours of the day on their own clock. */
  from: number;
  to: number;
};

export type SampleStage = {
  name: string;
  kind: 'new' | 'review' | 'interview' | 'offer';
  length: string;
  /** What happens, written for the candidate. */
  blurb: string;
  /** 3 to 6 things to judge: a name, and what to look for. */
  judge?: [name: string, hint: string][];
};

export type SampleJob = {
  /** Candidates point at this key. Keep it when you change the job. */
  key: string;
  /** The address: /careers/osgood-and-pine/<slug>. */
  slug: string;
  title: string;
  /** Key of the team member who runs the job. */
  manager: string;
  /** Hide names, schools, and addresses in the first step. */
  firstLook?: boolean;
  /** Days since it went online. */
  online: number;
  /** Days since it was filled. Leave it out while the job is open. */
  filled?: number;
  workplace: 'site' | 'hybrid' | 'remote';
  hours: string;
  employment: 'FULL_TIME' | 'PART_TIME';
  pay: { from: number; to: number; unit: 'HOUR' | 'YEAR' };
  summary: string;
  /** Empty lines separate paragraphs. */
  work: string;
  firstMonth: string;
  looking: string;
  stages: SampleStage[];
  /** Up to 4. */
  questions: { ask: string; kind: 'short' | 'long' | 'yesno'; required?: boolean; aboutPay?: boolean }[];
};

export type SampleResume = {
  town: string;
  phone: string;
  about: string;
  work: { years: string; role: string; at: string; did: string }[];
  school: string[];
  also: string;
};

export type SampleCard = {
  by: string;
  stage: string;
  /** 1 pair per thing to judge, in the order of the job file. */
  marks: [step: Step, reason: string][];
  recommend: [step: Step, why: string];
};

export type SampleCandidate = {
  key: string;
  name: string;
  /** The 1 line on the board. */
  line: string;
  /** Name of the step they are in. */
  stage: string;
  status?: 'hired' | 'declined' | 'withdrawn';
  /** Days since they applied. */
  applied: number;
  /** Days since they last heard from the company. */
  waited?: number;
  from: string;
  /** Their cover note. */
  note: string;
  /** In the order of the job's questions. */
  answers: string[];
  resume: SampleResume;
  /** day: working days from today, so -1 is the last working day. */
  interview?: { stage: string; day: number; hour: number; with: string[]; offered?: boolean };
  /** People asked for a card who haven't sent one. */
  asked?: { stage: string; people: string[] }[];
  cards?: SampleCard[];
  notes?: { by: string; daysAgo: number; text: string }[];
  /** A second application for another job. */
  also?: { job: string; stage: string; applied: number; waited: number; answers: string[] };
};
