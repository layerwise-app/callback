import type { SampleJob } from '../types';

export const shopCarpenter: SampleJob = {
  key: 'shop-carpenter',
  slug: 'shop-carpenter',
  title: 'Shop carpenter',
  manager: 'maren',
  online: 34,
  workplace: 'site',
  hours: 'Monday to Friday, 7:30 to 4, 40 hours',
  employment: 'FULL_TIME',
  pay: { from: 26, to: 34, unit: 'HOUR' },
  summary:
    'You’ll build cedar and canvas canoes from the first rib to the last coat, next to 9 people who have done it for a long time.',
  work: `Most days you’re at 1 of 6 building forms, bending ribs, fitting planks, and driving a few thousand brass tacks. A canoe takes 2 people about 3 weeks. You’ll see each one through, and you’ll sign it under the bow seat.

About 1 day a week, you help the repair shop. Old boats teach you things new boats can’t, mostly about what other people did wrong in 1954.

The shop is loud until 10 and quiet after. We have good dust collection, sharp tools, and a rule that nobody lifts a canoe alone.`,
  firstMonth: `Week 1, you learn where everything is, and you steam and bend practice ribs until 20 of them survive.

Weeks 2 and 3, you plank a 16-foot hull with Maren. She does the left side, you do the right side.

Week 4, you take over a form of your own, with someone at the next one who answers questions. By the end of the month you’ve paddled a boat you worked on.`,
  looking: `You’ve worked with wood for a few years, and you can show us something you made. Furniture, houses, instruments, and stage sets all count. We don’t need boat experience.

You can read a drawing, sharpen a plane, and stand for most of a day. If standing is a problem, tell us, and we’ll look at which jobs in the shop can be done sitting.`,
  stages: [
    {
      name: 'New',
      kind: 'new',
      length: '',
      blurb: 'Maren reads your application herself. That takes her up to 7 days.'
    },
    {
      name: 'Phone call',
      kind: 'interview',
      length: '20 minutes',
      blurb: 'A call with Maren about what you’ve made and what you’d like to make.',
      judge: [
        ['Knows the material', 'Talks about wood from experience: grain, moisture, mistakes.'],
        ['Explains clearly', 'You could follow it without being in the room.'],
        ['Wants this work', 'Knows it’s repetitive, and likes it anyway.']
      ]
    },
    {
      name: 'Shop visit',
      kind: 'interview',
      length: '90 minutes',
      blurb: 'You see the shop, meet 2 or 3 builders, and bend a rib with us.',
      judge: [
        ['Hands', 'Holds and moves tools like they’ve done it before.'],
        ['Safety', 'Looks before reaching. Asks before switching something on.'],
        ['Takes advice', 'Changes something after being shown, without a speech.'],
        ['Good company', 'You’d want them at the next bench at 7:30 in February.']
      ]
    },
    {
      name: 'Paid shop day',
      kind: 'interview',
      length: '6 hours, $200',
      blurb: 'You plank part of a hull with Maren. We pay for the day, whatever comes next.',
      judge: [
        ['Fit of the planks', 'Seams close without force.'],
        ['Pace', 'Steady. Not fast, and not stuck.'],
        ['Care for the wood', 'Reads the board before cutting it.'],
        ['Cleans up', 'Without being asked.']
      ]
    },
    {
      name: 'Offer',
      kind: 'offer',
      length: '1 call',
      blurb: 'Maren calls you with the pay, the start date, and time to think.'
    }
  ],
  questions: [
    {
      ask: 'What’s something you made that you still like? You can describe it or link to a photo.',
      kind: 'long',
      required: true
    },
    { ask: 'When could you start?', kind: 'short' }
  ]
};
