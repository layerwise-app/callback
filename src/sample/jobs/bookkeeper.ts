import type { SampleJob } from '../types';

export const bookkeeper: SampleJob = {
  key: 'bookkeeper',
  slug: 'bookkeeper-20-hours',
  title: 'Bookkeeper, 20 hours a week',
  manager: 'ruth',
  online: 21,
  workplace: 'hybrid',
  hours: '20 hours a week, you choose the days with us',
  employment: 'PART_TIME',
  pay: { from: 29, to: 36, unit: 'HOUR' },
  summary:
    'You’ll keep the books of a 34-person workshop, and take over from Joanne, who retires in the spring after 19 years.',
  work: `Payroll every 2 weeks, about 120 supplier bills a month, sales tax in 11 states, and 1 shoebox of receipts from the summer boat shows. The shoebox is a tradition we’d like you to end.

You close each month by the 8th, and you explain it to the owners in words. They know wood better than they know accruals, and they like to be asked good questions.

Most weeks you’ll need 2 mornings in the office. The rest can happen at your own desk.`,
  firstMonth: `The first 2 weeks, you work next to Joanne, and she tells you why everything is where it is.

In week 3, you run payroll, and she watches.

In week 4, she runs nothing, and you close the month. She stays reachable by phone until June, mostly because she wants to.`,
  looking: `You’ve kept the books of a small company from first receipt to year-end. You know sales tax well enough to be annoyed by it.

A certificate is welcome and not needed. Being able to say “I don’t know yet” is needed.`,
  stages: [
    {
      name: 'New',
      kind: 'new',
      length: '',
      blurb: 'Ruth reads your application within 7 days.'
    },
    {
      name: 'Video call',
      kind: 'interview',
      length: '30 minutes',
      blurb: 'Ruth and Joanne tell you about our books and ask about yours.',
      judge: [
        ['Knows small books', 'Has done all of it, not 1 column of it.'],
        ['Speaks plainly', 'Maren would understand the answer.'],
        ['Honest about gaps', 'Says what they’d have to look up.']
      ]
    },
    {
      name: 'Sample month',
      kind: 'review',
      length: '45 minutes at home, $70',
      blurb: 'You look through an invented month of ours and write down what you’d ask. It’s paid.',
      judge: [
        ['Finds the problems', 'There are 6. Nobody finds all of them.'],
        ['Asks before fixing', 'Questions first, corrections second.'],
        ['Tidy notes', 'Someone else could go on from here.']
      ]
    },
    {
      name: 'Meet the owners',
      kind: 'interview',
      length: '45 minutes',
      blurb: 'Coffee with Maren and Ruth. Bring your questions about the numbers.',
      judge: [
        ['Would speak up', 'Tells an owner no, politely.'],
        ['Explains a number', 'Makes a margin sound like something you can touch.'],
        ['Fits 20 hours', 'Has thought about which 20.']
      ]
    },
    {
      name: 'Offer',
      kind: 'offer',
      length: '1 call',
      blurb: 'Ruth calls you with the details and time to think.'
    }
  ],
  questions: [
    {
      ask: 'What’s the messiest set of books you’ve put in order?',
      kind: 'long',
      required: true
    },
    { ask: 'Have you run payroll for more than 20 people?', kind: 'yesno', required: true },
    { ask: 'What hourly pay do you have in mind?', kind: 'short', aboutPay: true }
  ]
};
