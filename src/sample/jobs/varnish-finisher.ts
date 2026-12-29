import type { SampleJob } from '../types';

export const varnishFinisher: SampleJob = {
  key: 'varnish-finisher',
  slug: 'varnish-finisher',
  title: 'Varnish finisher',
  manager: 'maren',
  online: 71,
  filled: 12,
  workplace: 'site',
  hours: 'Monday to Thursday, 7 to 3, 32 hours',
  employment: 'FULL_TIME',
  pay: { from: 25, to: 31, unit: 'HOUR' },
  summary: 'You’ll put 7 coats of varnish on every hull and sand off 6 of them.',
  work: `The finishing room is the warmest and cleanest room in the building. You sand, you wipe, you brush, you wait, and you do it again. A canoe spends 9 days with you.

You also say no. A hull that isn’t ready goes back, and nobody argues.`,
  firstMonth: `The first 2 weeks, you finish paddles and seats with Tove.

After that, you take your first hull through all 7 coats.`,
  looking:
    'Patience, a steady hand, and some years of painting or finishing something people look at closely.',
  stages: [
    { name: 'New', kind: 'new', length: '', blurb: 'Maren reads your application within 7 days.' },
    {
      name: 'Phone call',
      kind: 'interview',
      length: '20 minutes',
      blurb: 'A call with Maren about surfaces you’re proud of.',
      judge: [
        ['Knows finishes', 'Has made the usual mistakes already.'],
        ['Patience', 'Talks about waiting without complaining.'],
        ['Explains clearly', 'You could repeat it.']
      ]
    },
    {
      name: 'Shop visit',
      kind: 'interview',
      length: '90 minutes',
      blurb: 'You sand and varnish a paddle with Tove. It’s yours to keep.',
      judge: [
        ['Steady hand', 'No sags, no holidays.'],
        ['Prepares well', 'Most of the work happens before the brush.'],
        ['Good company', 'The room is small.']
      ]
    },
    { name: 'Offer', kind: 'offer', length: '1 call', blurb: 'Maren calls you with the details.' }
  ],
  questions: [
    { ask: 'What’s the best surface you ever finished?', kind: 'long', required: true }
  ]
};
