import { count } from './text';

/**
 * Starting points for an answer. A person reads, changes, and sends each one;
 * nothing here goes out by itself. "{first name}" is filled in on sending, so
 * a draft never gives away a name that is still hidden.
 */
export type DraftKind = 'decline' | 'update' | 'hire';

export function draftAnswer(input: {
  kind: DraftKind;
  jobTitle: string;
  company: string;
  sender: string;
  stageName: string;
  /** 0 is the first stage. */
  stagePosition: number;
  hadInterview: boolean;
  days: number | null;
  answerDays: number;
  /** Whether the whole job ends, and whether someone got it. */
  closing: 'filled' | 'closed' | false;
}): string {
  const { kind, jobTitle, company, sender, stageName, days, answerDays } = input;
  const late =
    days !== null && days >= answerDays
      ? ` You waited ${count(days, 'day')} for this, which is longer than we promise, and I’m sorry.`
      : '';
  const sign = `${sender}\n${company}`;

  if (kind === 'hire')
    return `Hi {first name},\n\nWe’d like you to join us as ${an(jobTitle)}. We’re looking forward to working with you.\n\nI’ll call you to go through the start date and the details. Bring every question you have.\n\n${sign}`;

  if (kind === 'update')
    return `Hi {first name},\n\nA short update on the ${jobTitle} job.${late} You’re at this step now: ${stageName}. We’re still reading and talking, and you’ll hear from us again within ${count(answerDays, 'day')}.\n\nYour private page always shows where things are.\n\n${sign}`;

  const because = input.closing
    ? `We’${input.closing === 'filled' ? 've filled' : 're closing'} the ${jobTitle} job, and I didn’t want you to find out from silence.`
    : `We’ve decided not to go further with your application for the ${jobTitle} job.`;
  const thanks = input.hadInterview
    ? 'Thank you for the time you spent with us. Getting ready for a conversation like that is work, and we know it.'
    : input.stagePosition > 0
      ? 'Your application was 1 of the few we talked about at length, so this wasn’t a quick no.'
      : 'Thank you for writing to us. A person here read all of it.';
  return `Hi {first name},\n\n${because}${late}\n\n${thanks}\n\nIf another job here fits you later, please write again. You won’t have to start over.\n\n${sign}`;
}

const an = (title: string) =>
  `${/^[aeiou]/i.test(title) ? 'an' : 'a'} ${title.charAt(0).toLowerCase()}${title.slice(1)}`;

export const subjects: Record<DraftKind, (job: string, company: string) => string> = {
  decline: (job, company) => `Your application for ${job} at ${company}`,
  update: (job, company) => `An update on ${job} at ${company}`,
  hire: (job, company) => `Yes: ${job} at ${company}`
};
