import { candidatePage } from '~/core/public';
import type { Input, OpName } from '~/core/team';
import type { World } from './world';

/** A plausible input for every action, so a new action can't skip the sweeps. */
export const inputs = (t: {
  jobId: string;
  stageId: string;
  nextStageId: string;
  applicationId: string;
  candidateId: string;
  interviewId: string;
  memberId: string;
  otherMemberId: string;
}): { [K in OpName]: Input<K> } => ({
  'me.get': undefined,
  'home.get': undefined,
  'company.get': undefined,
  'company.save': {
    name: 'Changed', headline: '', intro: '', city: '', region: '', country: 'US',
    timezone: 'America/Chicago', answerDays: 9, keepMonths: 9
  },
  'member.save': {
    memberId: t.otherMemberId, name: 'Changed', title: '', role: 'owner',
    timezone: 'America/Chicago', workFrom: 540, workTo: 1020
  },
  'member.remove': { memberId: t.otherMemberId },
  'invite.send': { email: 'new@example.com', role: 'interviewer' },
  'invite.revoke': { invitationId: 'none' },
  'numbers.get': { jobId: t.jobId },
  'export.csv': { jobId: t.jobId },
  'job.get': { jobId: t.jobId },
  'job.save': {
    id: t.jobId, title: 'Changed', summary: 's', work: 'w', firstMonth: 'f', looking: '',
    city: 'Duluth', region: 'Minnesota', country: 'US', workplace: 'site', hours: 'h',
    employment: 'FULL_TIME', payFrom: 1, payTo: 2, payUnit: 'HOUR', noPayReason: '',
    managerId: null, firstLook: false, questions: [],
    stages: [
      { id: null, name: 'New', kind: 'new', length: '', blurb: '', criteria: [] },
      { id: null, name: 'Offer', kind: 'offer', length: '1 call', blurb: '', criteria: [] }
    ]
  },
  'job.publish': { jobId: t.jobId },
  'job.closing': { jobId: t.jobId },
  'job.close': { jobId: t.jobId },
  'job.delete': { jobId: t.jobId },
  'board.get': { jobId: t.jobId },
  'board.changed': { jobId: t.jobId, since: 0 },
  'people.move': { items: [{ id: t.applicationId, version: 999 }], stageId: t.nextStageId },
  'people.reveal': { applicationId: t.applicationId },
  'people.search': { q: '' },
  'person.get': { candidateId: t.candidateId },
  'person.line': { candidateId: t.candidateId, line: 'Changed' },
  'note.add': { applicationId: t.applicationId, body: 'A note' },
  'answer.draft': { applicationId: t.applicationId, kind: 'decline' },
  'answer.send': { applicationId: t.applicationId, kind: 'update', body: 'Hi {first name}, we are still reading.' },
  'person.newLink': { candidateId: t.candidateId },
  'person.delete': { candidateId: t.candidateId },
  'person.old': undefined,
  'interview.suggest': { applicationId: t.applicationId, stageId: t.stageId, memberIds: [t.memberId], minutes: 30 },
  'interview.offer': { applicationId: t.applicationId, stageId: t.stageId, memberIds: [t.memberId], minutes: 30, place: '', options: [1] },
  'interview.cancel': { interviewId: t.interviewId },
  'interview.list': undefined,
  'cards.ask': { applicationId: t.applicationId, stageId: t.stageId, memberIds: [t.memberId] },
  'cards.excuse': { applicationId: t.applicationId, stageId: t.stageId, memberId: t.memberId },
  'card.save': { applicationId: t.applicationId, stageId: t.stageId, marks: {}, recommendation: null, summary: '', send: true }
});

/** Ida: 1 shop visit, 3 interviewers, and only Ruth's card is missing. */
export const ida = {
  jobId: 'shop-carpenter',
  stageId: 'shop-carpenter-2',
  nextStageId: 'shop-carpenter-3',
  applicationId: 'ida-kowalski--shop-carpenter',
  candidateId: 'ida-kowalski',
  interviewId: 'interview-ida-kowalski',
  memberId: 'tove',
  otherMemberId: 'calvin'
};

/** What an action gave back, or the error a person would see. */
export async function outcome<K extends OpName>(world: World, who: string, name: K, input: Input<K>) {
  try {
    return { ok: true as const, code: '', text: JSON.stringify(await world.call(who, name, input)) };
  } catch (error) {
    const e = error as Error & { code?: string };
    return { ok: false as const, code: e.code ?? 'crash', text: `${e.message} ${e.stack} ${JSON.stringify(e)}` };
  }
}

export const publicView = async (world: World, token: string) =>
  JSON.stringify(await candidatePage(world.ctx, token));
