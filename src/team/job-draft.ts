import type { JobInput } from '~/core/team/jobs';

const judge = (...items: [string, string][]) =>
  items.map(([label, hint]) => ({ id: crypto.randomUUID(), label, hint }));

/** A new job starts with 4 steps that suit most work, so it takes 10 minutes. */
export const newJob = (managerId: string, city: string, region: string, country: string): JobInput => ({
  id: null,
  title: '',
  summary: '',
  work: '',
  firstMonth: '',
  looking: '',
  city,
  region,
  country,
  workplace: 'site',
  hours: '',
  employment: 'FULL_TIME',
  payFrom: null,
  payTo: null,
  payUnit: 'HOUR',
  noPayReason: '',
  managerId,
  firstLook: false,
  stages: [
    { id: null, name: 'Applied', kind: 'new', length: '', blurb: 'A person reads every application.', criteria: [] },
    {
      id: null,
      name: 'Phone call',
      kind: 'interview',
      length: '20 minutes',
      blurb: 'We tell you about the work, and you ask what you want to know.',
      criteria: judge(
        ['Understands the work', 'Can they say what a normal day here looks like?'],
        ['Reasons for applying', 'What do they want that we have?'],
        ['Clear and kind', 'Would a customer enjoy this call?']
      )
    },
    {
      id: null,
      name: 'Half a day with us',
      kind: 'interview',
      length: '3 hours, paid',
      blurb: 'You do a small piece of the real work with the people you’d work with.',
      criteria: judge(
        ['The work itself', 'Is the result something we could use?'],
        ['Asks before guessing', 'What do they do when something is unclear?'],
        ['With the others', 'How was it to work next to them?']
      )
    },
    { id: null, name: 'Offer', kind: 'offer', length: '1 call', blurb: 'We call you with the offer and send it in writing.', criteria: [] }
  ],
  questions: [{ id: null, label: 'What would you like to do more of than you do now?', kind: 'long', required: true, aboutPay: false }]
});
