import type { SampleJob } from '../types';

export const webDeveloper: SampleJob = {
  key: 'web-developer',
  slug: 'web-developer',
  title: 'Web developer',
  manager: 'samir',
  firstLook: true,
  online: 16,
  workplace: 'remote',
  hours: 'Full time, 40 hours, with 4 hours a day that overlap with Duluth',
  employment: 'FULL_TIME',
  pay: { from: 88000, to: 108000, unit: 'YEAR' },
  summary:
    'You’ll run the site where people order canoes, follow their repairs, and read how to varnish a gunwale.',
  work: `There are 3 parts: the shop, the repair tracker, and 140 how-to pages that bring most people to us. Samir built all of it, and it shows its age in places he’ll happily point out.

You’ll be the only developer, with Samir next to you for the pictures and the words. That means you choose the tools, and you live with what you chose.

Customers open the repair tracker on a dock with 1 bar of signal. Small and fast matters more here than new.`,
  firstMonth: `Week 1, you order a part, follow a repair, and write down everything that annoyed you.

Week 2, you fix 3 things on that list and put them online.

Weeks 3 and 4, you and Samir plan the next version of the repair tracker. You also come to Duluth for 3 days. We pay for the trip, and you’ll be asked to paddle.`,
  looking: `You’ve built and looked after a site that people depended on, for longer than a launch. You know HTML well enough to leave things out.

Which languages you’ve used matters less than whether you can read someone else’s code without getting angry.`,
  stages: [
    {
      name: 'New',
      kind: 'new',
      length: '',
      blurb: 'Samir reads your application without seeing your name. You’ll hear within 7 days.'
    },
    {
      name: 'First call',
      kind: 'interview',
      length: '30 minutes',
      blurb: 'A video call with Samir about something you’ve kept running for years.',
      judge: [
        ['Has kept something running', 'Talks about year 3, not only about launch day.'],
        ['Explains without jargon', 'Ruth would understand it.'],
        ['Chooses small', 'Has removed something and was proud of it.']
      ]
    },
    {
      name: 'Read code together',
      kind: 'interview',
      length: '1 hour',
      blurb: 'You and Samir read part of our repair tracker and talk about it. No homework, no puzzle.',
      judge: [
        ['Reads before judging', 'Asks why it’s like this.'],
        ['Finds what matters', 'Sees the slow part and the risky part.'],
        ['Would work on a dock', 'Thinks about 1 bar of signal unprompted.'],
        ['Good to disagree with', 'Holds an opinion, and lets go of it when it’s wrong.']
      ]
    },
    {
      name: 'Meet the shop',
      kind: 'interview',
      length: '45 minutes',
      blurb: 'A video call with Calvin and Tove, who use the site every day.',
      judge: [
        ['Listens to users', 'Asked what slows them down.'],
        ['Says no well', 'Explains what it would cost.'],
        ['Curious about the work', 'Wanted to see the shop.']
      ]
    },
    {
      name: 'Offer',
      kind: 'offer',
      length: '1 call',
      blurb: 'Samir calls you with the details and time to think.'
    }
  ],
  questions: [
    {
      ask: 'What’s the oldest thing you built that is still online, and what would you change?',
      kind: 'long',
      required: true
    },
    { ask: 'A link to something you made, if you like.', kind: 'short' },
    { ask: 'What pay do you have in mind?', kind: 'short', aboutPay: true }
  ]
};
