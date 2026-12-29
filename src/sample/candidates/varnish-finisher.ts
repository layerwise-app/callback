import type { SampleCandidate } from '../types';

export const finishers: SampleCandidate[] = [
  {
    key: 'agnes-tikkanen',
    name: 'Agnes Tikkanen',
    line: 'Violin varnisher, new to boats',
    stage: 'Offer',
    status: 'hired',
    applied: 62,
    from: 'Wooden boat forum',
    note: 'I varnished violins for 13 years in a room with no windows. Yours has 4. I counted them in the photo.',
    answers: ['A cello from 1910. I matched the brown under a lamp, and then under the sky, and it held.'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0501',
      about: 'Varnisher and retoucher of string instruments.',
      work: [
        { years: '2012 to 2026', role: 'Varnisher', at: 'Haarala Violins', did: 'About 30 instruments a year.' },
        { years: '2009 to 2012', role: 'Furniture restorer', at: 'Attic & Sons', did: 'French polish and touch-up.' }
      ],
      school: ['Restoration diploma, 2009'],
      also: 'Finnish. Very quiet radio.'
    },
    cards: [
      {
        by: 'tove', stage: 'Shop visit',
        marks: [[4, 'Not 1 sag. On a paddle, upside down.'], [4, 'Spent 40 minutes sanding and 5 brushing.'], [4, 'Hummed. It was nice.']],
        recommend: [4, 'Please.']
      }
    ]
  },
  {
    key: 'roy-pellman',
    name: 'Roy Pellman',
    line: 'Paints cars, 18 years',
    stage: 'Shop visit',
    status: 'declined',
    applied: 58,
    from: 'Job center',
    note: 'I’ve painted cars for 18 years. I can lay down a clear coat you can read a newspaper in. My lungs would like a brush instead of a spray gun.',
    answers: ['A 1967 convertible, dark green. The owner cried, and I pretended to look for a rag.'],
    resume: {
      town: 'Superior, WI', phone: '(715) 555-0508',
      about: 'Automotive painter.',
      work: [
        { years: '2008 to now', role: 'Painter', at: 'Belknap Auto Body', did: 'Color matching, base, and clear. 6 cars a week.' }
      ],
      school: ['Auto body certificate, 2008'],
      also: 'Sprayer and respirator certified.'
    }
  },
  {
    key: 'fiona-drummond',
    name: 'Fiona Drummond',
    line: 'Sign painter with a steady hand',
    stage: 'Shop visit',
    status: 'declined',
    applied: 55,
    from: 'Careers page',
    note: 'I paint signs by hand: shop windows, trucks, and once a very long boat name. You told me no for the varnish job, and it was the kindest no I’ve had. So here I am again, for the shop.',
    answers: ['The gold leaf on a bank door. 11 letters, 4 days.'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0515',
      about: 'Sign painter and gilder.',
      work: [
        { years: '2015 to now', role: 'Sign painter', at: 'Drummond Signs', did: 'About 70 signs a year, all by hand.' },
        { years: '2012 to 2015', role: 'Set painter', at: 'Millrace Repertory Theater', did: 'Backdrops and wood grain that wasn’t.' }
      ],
      school: ['Sign arts diploma, 2012'],
      also: 'Own brushes, some older than me.'
    },
    also: {
      job: 'shop-carpenter',
      stage: 'New',
      applied: 5,
      waited: 5,
      answers: ['A sandwich board that has stood outside a bakery for 9 winters.', '2 weeks']
    }
  },
  {
    key: 'luis-navarro',
    name: 'Luis Navarro',
    line: 'Floor finisher who likes talking to people',
    stage: 'Phone call',
    status: 'declined',
    applied: 52,
    from: 'A friend told me',
    note: 'I sand and finish gym floors, and I’m the one the schools call when they have a question. I found out that I like the calls more than the floors. That’s why I’m writing again, for the support job this time.',
    answers: ['The stage of a school theater. The kids slid across it in socks before it was dry, so I did it twice.'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0522',
      about: 'Floor finisher and the friendly voice of a 3-person company.',
      work: [
        { years: '2017 to now', role: 'Finisher and customer contact', at: 'Level Best Floors', did: '80 schools. Answers every call.' },
        { years: '2013 to 2017', role: 'Painter', at: 'Navarro Painting', did: 'Houses, inside and out.' }
      ],
      school: ['Duluth public schools, 2013'],
      also: 'Spanish and English.'
    },
    also: {
      job: 'customer-support-lead',
      stage: 'New',
      applied: 3,
      waited: 3,
      answers: ['A school wanted the gym back on Friday. The finish needed until Sunday. I brought the principal a sample, and he stuck his thumb in it.', 'Yes', '$54,000']
    }
  }
];
