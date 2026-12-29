import type { SampleJob } from '../types';

export const customerSupportLead: SampleJob = {
  key: 'customer-support-lead',
  slug: 'customer-support-lead',
  title: 'Customer support lead',
  manager: 'calvin',
  online: 27,
  workplace: 'hybrid',
  hours: 'Monday to Friday, 8 to 4:30, 40 hours',
  employment: 'FULL_TIME',
  pay: { from: 54000, to: 63000, unit: 'YEAR' },
  summary:
    'You’ll answer the people who own our canoes, and lead the 2 people who answer with you.',
  work: `People write to us with a cracked rib, a question about varnish, or a photo of a canoe their grandfather left them. There are about 45 letters and calls a day in summer and 12 in winter. You’ll answer your share, and you’ll make sure the other 2 have what they need.

You decide what we refund, up to $500, without asking anyone. Above that, you ask Calvin, and he mostly says yes.

3 days a week you’re in the boathouse, because half the answers are in the repair shop. The other 2 days are yours to place.`,
  firstMonth: `Week 1, you spend in the repair shop with Tove. You can’t explain a cracked rib before you’ve held one.

Weeks 2 and 3, you answer letters next to Calvin and read last summer’s 100 hardest ones.

Week 4, you take over the inbox and have your first real talk with each person on your team.`,
  looking: `You’ve helped customers for a few years, and you write the way you talk. You’ve led people, or you’ve been the one that everyone asks.

You don’t need to know canoes. You need to want to know why something broke.`,
  stages: [
    {
      name: 'New',
      kind: 'new',
      length: '',
      blurb: 'Calvin reads everything you send. You’ll have an answer within 7 days.'
    },
    {
      name: 'Phone call',
      kind: 'interview',
      length: '25 minutes',
      blurb: 'A call with Calvin about people you’ve helped and people you’ve led.',
      judge: [
        ['Listens', 'Answers the question that was asked.'],
        ['Real examples', 'Names a person and a problem, not a method.'],
        ['Leads kindly', 'Has said something difficult to someone, and well.']
      ]
    },
    {
      name: '3 letters',
      kind: 'review',
      length: '40 minutes at home, $60',
      blurb: 'You answer 3 real letters from last summer, names removed. We pay for your time.',
      judge: [
        ['Sounds human', 'No phrases from a manual.'],
        ['Gets it right', 'The advice would help this customer.'],
        ['Knows when to stop', 'Short enough to be read on a dock.']
      ]
    },
    {
      name: 'Team interview',
      kind: 'interview',
      length: '1 hour',
      blurb: 'You meet the 2 people you’d lead, and Tove from the repair shop.',
      judge: [
        ['The team would follow', 'Asked them something before telling them something.'],
        ['Stays calm', 'We’ll bring up the worst letter of last July.'],
        ['Curious about boats', 'Picks something up and asks what it is.'],
        ['Judgment', 'Knows which problems are worth $500.']
      ]
    },
    {
      name: 'Offer',
      kind: 'offer',
      length: '1 call',
      blurb: 'Calvin calls you with the details and time to think.'
    }
  ],
  questions: [
    {
      ask: 'Tell us about a time you couldn’t give a customer what they wanted.',
      kind: 'long',
      required: true
    },
    { ask: 'Can you be in Duluth 3 days a week?', kind: 'yesno', required: true },
    { ask: 'What pay do you have in mind?', kind: 'short', aboutPay: true }
  ]
};
