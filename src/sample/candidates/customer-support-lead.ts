import type { SampleCandidate } from '../types';

export const supporters: SampleCandidate[] = [
  {
    key: 'nadia-petrov',
    name: 'Nadia Petrov',
    line: 'Ran the help desk of a ferry line',
    stage: 'New',
    applied: 1,
    waited: 1,
    from: 'Careers page',
    note: 'I answered the phone for a ferry company through 3 storms and 1 lost wedding cake. I know what it’s like when people are standing on a dock, and what you say to them matters.',
    answers: ['A family missed the last ferry by 2 minutes. I couldn’t turn the boat around. I found them a cabin and drove them there after my shift.', 'Yes', '$60,000'],
    resume: {
      town: 'Bayfield, WI', phone: '(715) 555-0201',
      about: 'Customer service manager for places with weather.',
      work: [
        { years: '2018 to now', role: 'Help desk manager', at: 'Island Ferry Line', did: 'Team of 5 in summer, 2 in winter. 30,000 passengers a season.' },
        { years: '2015 to 2018', role: 'Ticket agent', at: 'Island Ferry Line', did: 'Dock and phone.' }
      ],
      school: ['BA in communication, 2015'],
      also: 'Russian and English. Marine radio license.'
    }
  },
  {
    key: 'jerome-whitaker',
    name: 'Jerome Whitaker',
    line: '12 years at a tool company’s repair line',
    stage: 'New',
    applied: 5,
    waited: 5,
    from: 'A friend told me',
    note: 'People call me when their drill dies in the middle of a kitchen. Half my job is electrical and the other half is letting them finish the sentence. I’d like to do it for something people love instead of something they throw.',
    answers: ['A man wanted a new saw for free after 9 years. I said no, then walked him through a $6 fix. He sent a picture of the shelf he built.', 'Yes', 'Around $58,000'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0207',
      about: 'Repair line specialist and informal boss of the repair line.',
      work: [
        { years: '2014 to now', role: 'Senior repair advisor', at: 'Hallmark Power Tools', did: '40 calls a day. Trained 16 colleagues.' },
        { years: '2010 to 2014', role: 'Counter clerk', at: 'Miller Hill Hardware', did: 'Keys, paint, and advice.' }
      ],
      school: ['Electronics certificate, 2010'],
      also: 'Coaches youth hockey. Voice carries.'
    }
  },
  {
    key: 'colleen-odowd',
    name: 'Colleen O’Dowd',
    line: 'Hotel front desk, then 8 years a manager',
    stage: 'New',
    applied: 8,
    waited: 8,
    from: 'Newspaper ad',
    note: 'A hotel at 11 at night is where you learn to be kind while being firm. I ran a front desk of 9 and nobody quit in 4 years, which in hotels is unheard of. I paddle, badly.',
    answers: ['A guest wanted a lake view. We’re on the hill side. I gave him a map of the 3 best benches and a thermos.', 'Yes', '$55,000 to $60,000'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0214',
      about: 'Front office manager who still takes the night shift now and then.',
      work: [
        { years: '2016 to now', role: 'Front office manager', at: 'Hillside Grand Hotel', did: '9 people, 140 rooms.' },
        { years: '2011 to 2016', role: 'Front desk agent', at: 'Hillside Grand Hotel', did: 'Nights, then days.' }
      ],
      school: ['Hospitality diploma, 2011'],
      also: 'First aid. Conflict mediation course, 2020.'
    }
  },
  {
    key: 'andre-baptiste',
    name: 'Andre Baptiste',
    line: 'Bike shop service manager',
    stage: 'Phone call',
    applied: 11,
    from: 'Careers page',
    note: 'I explain worn chains to people who think I’m making it up. 7 years, and most of them come back with cookies. A canoe has fewer moving parts, so I expect fewer cookies.',
    answers: ['A customer wanted her bike by Saturday, and the part was on a ship. I lent her mine.', 'Yes', '$57,000'],
    resume: {
      town: 'Superior, WI', phone: '(715) 555-0219',
      about: 'Service manager. I translate between mechanics and people.',
      work: [
        { years: '2019 to now', role: 'Service manager', at: 'Spokes & Co.', did: '3 mechanics, 2,400 repairs a year.' },
        { years: '2016 to 2019', role: 'Mechanic', at: 'Spokes & Co.', did: 'Everything with wheels.' }
      ],
      school: ['Bicycle mechanic certificate, 2016'],
      also: 'Haitian Creole, French, and English.'
    },
    interview: { stage: 'Phone call', day: 1, hour: 13, with: ['calvin'] }
  },
  {
    key: 'mei-ling-zhao',
    name: 'Mei-Ling Zhao',
    line: 'Support lead at a piano maker',
    stage: 'Phone call',
    applied: 15,
    from: 'Careers page',
    note: 'Pianos and canoes have the same enemy, and it’s the weather. I’ve led support at a small piano maker for 5 years. I write short letters. This is one.',
    answers: ['Someone put a piano next to a stove. The warranty said no. I said no too, then I found a tuner who’d look at it for free.', 'Yes', '$62,000'],
    resume: {
      town: 'St. Paul, MN', phone: '(651) 555-0126',
      about: 'Leads a support team of 4. Writes clearly and briefly.',
      work: [
        { years: '2021 to now', role: 'Support lead', at: 'Aldrich Pianos', did: '4 people, 60 letters a day, 1 shared style guide.' },
        { years: '2017 to 2021', role: 'Support specialist', at: 'Aldrich Pianos', did: 'Letters, calls, and home visits.' }
      ],
      school: ['BMus in piano, 2016'],
      also: 'Mandarin. Moves to Duluth with a partner who already found work there.'
    },
    interview: { stage: 'Phone call', day: -2, hour: 11, with: ['calvin', 'ruth'] },
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[4, 'Waited until I was done, every time.'], [4, 'The stove piano. Names, dates, and what it cost.'], [2, 'When I asked about a hard talk with someone on the team, the answer was about a policy.']],
        recommend: [3, 'Yes to the letters. I want to hear more about leading.']
      },
      {
        by: 'ruth', stage: 'Phone call',
        marks: [[4, 'Heard the question behind my question.'], [4, 'Real ones.'], [4, 'Told me about a colleague who drank, and how they handled it. I was moved.']],
        recommend: [4, 'Yes.']
      }
    ]
  },
  {
    key: 'teresa-quintanilla',
    name: 'Teresa Quintanilla',
    line: 'Answered letters for a seed catalog',
    stage: '3 letters',
    applied: 19,
    waited: 3,
    from: 'Job center',
    note: 'For 10 years I’ve answered gardeners. They write long letters, and they’re always sure it’s not their fault. It’s usually the water. I love them, and I’d like a change of subject.',
    answers: ['A grower wanted money back for 2,000 seedlings that he’d watered with salt. I didn’t pay. I called him every week until the next batch came up.', 'Yes', 'I’m at $56,000 now'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0226',
      about: 'Letters, calls, and calm.',
      work: [
        { years: '2016 to now', role: 'Customer correspondent, then team lead', at: 'Northern Seed Catalog', did: 'Leads 3 people. Wrote the 80 most used answers.' },
        { years: '2012 to 2016', role: 'Greenhouse worker', at: 'Northern Seed Catalog', did: 'Grew what I later wrote about.' }
      ],
      school: ['AA in horticulture, 2012'],
      also: 'Spanish and English, equally.'
    },
    asked: [{ stage: '3 letters', people: ['ruth', 'tove'] }],
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[4, 'Yes.'], [4, 'Salt water. I’ll never forget it.'], [3, 'Good, a little careful.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'ruth', stage: 'Phone call',
        marks: [[4, 'Let me ramble, then summed me up in 1 sentence.'], [4, 'Plenty.'], [3, 'Has let 1 person go, and still writes to them.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'calvin', stage: '3 letters',
        marks: [[4, 'The varnish letter made me smile, and it was about a refund.'], [3, '2 of 3 right. The rib advice would have made it worse.'], [4, '110 words, 90 words, 140 words.']],
        recommend: [4, 'Tove can teach the ribs in a week.']
      }
    ]
  },
  {
    key: 'folasade-adeyemi',
    name: 'Folasade Adeyemi',
    line: 'Emergency dispatcher, 9 years',
    stage: '3 letters',
    applied: 23,
    waited: 4,
    from: 'Careers page',
    note: 'I’ve taken 911 calls for 9 years. I’m good at it, and I’d like to stop while that’s true. I’m looking for problems that can wait until tomorrow and still deserve a good answer today.',
    answers: ['In my job you can’t say no. You can say what happens next, and in which order. That turns out to be what most people wanted.', 'Yes', 'Open, inside your range'],
    resume: {
      town: 'Hermantown, MN', phone: '(218) 555-0232',
      about: 'Dispatcher and shift supervisor. Clear under pressure.',
      work: [
        { years: '2017 to now', role: 'Emergency dispatcher, shift supervisor since 2022', at: 'North Shore Emergency Center', did: 'Supervises 6 per shift. Reviews calls with the team every Friday.' },
        { years: '2013 to 2017', role: 'Call center agent', at: 'Great Lakes Insurance', did: 'Storm claims.' }
      ],
      school: ['BA in sociology, 2013'],
      also: 'Yoruba and English. Certified trainer.'
    },
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[4, 'I’ve never been listened to like that.'], [4, 'Of course.'], [4, 'Friday reviews. I want them here.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'ruth', stage: 'Phone call',
        marks: [[4, 'Yes.'], [4, 'Yes, and kept private what should be private.'], [4, 'The team would be safe.']],
        recommend: [4, 'Strong yes.']
      },
      {
        by: 'calvin', stage: '3 letters',
        marks: [[3, 'Warm, a little formal.'], [4, 'All 3 right. Looked things up.'], [2, 'The second letter is a page and a half.']],
        recommend: [3, 'Yes. The length is a habit we can talk about.']
      },
      {
        by: 'tove', stage: '3 letters',
        marks: [[2, 'Reads like a report in places.'], [4, 'Better on ribs than our own page.'], [2, 'Long.']],
        recommend: [2, 'Good person. I’m not sure letters are where she shines.']
      },
      {
        by: 'ruth', stage: '3 letters',
        marks: [[4, 'I’d have felt taken care of.'], [4, 'Yes.'], [3, 'The long one was for an angry man. He needed the page.']],
        recommend: [4, 'Yes.']
      }
    ]
  },
  {
    key: 'hollis-grady',
    name: 'Hollis Grady',
    line: 'Led support at a tent company',
    stage: 'Team interview',
    applied: 25,
    from: 'A friend told me',
    note: 'I led 6 people who answered questions about tents, mostly from people standing in the rain next to one. The company was sold in the fall, and the new owners prefer a chatbot. I prefer people.',
    answers: ['A scout leader wanted 12 tents overnight. We had 7. I told her 7, and which 2 kids could share.', 'Yes', '$63,000'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0239',
      about: 'Support manager for things people use outdoors.',
      work: [
        { years: '2018 to 2026', role: 'Support manager', at: 'Pinecrest Tents', did: '6 people. Cut the answer time from 3 days to 6 hours.' },
        { years: '2014 to 2018', role: 'Repair coordinator', at: 'Pinecrest Tents', did: '5,000 zippers a year.' }
      ],
      school: ['BS in outdoor recreation, 2014'],
      also: 'Wilderness first responder.'
    },
    interview: { stage: 'Team interview', day: -3, hour: 10, with: ['calvin', 'tove', 'ruth'] },
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[3, 'Good. Jumped ahead once.'], [4, 'Tents in the rain.'], [4, 'Told me about a layoff he had to announce. He did it in person.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'ruth', stage: 'Phone call',
        marks: [[3, 'Yes.'], [4, 'Many.'], [3, 'Kind. I’d like to see it with the team.']],
        recommend: [3, 'Yes.']
      },
      {
        by: 'calvin', stage: '3 letters',
        marks: [[4, 'I’d have signed all 3.'], [3, 'Asked for a photo before guessing. Right move.'], [4, 'Yes.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'tove', stage: '3 letters',
        marks: [[4, 'Sounds like a person.'], [4, 'Asked for a photo. Thank you.'], [3, 'Good.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'calvin', stage: 'Team interview',
        marks: [[4, 'Asked Pat and Lena what they’d change before he said anything.'], [4, 'Read the July letter, breathed, and asked what happened next.'], [3, 'Asked about the ribs.'], [4, 'Would have refunded $180 of the $500. So would I.']],
        recommend: [4, 'I’d like to call him tomorrow.']
      },
      {
        by: 'tove', stage: 'Team interview',
        marks: [[3, 'Yes.'], [3, 'Calm.'], [1, 'Never touched a single thing in my shop. An hour, and not 1 thing.'], [3, 'Sensible.']],
        recommend: [2, 'Nice man. I don’t think he cares about boats.']
      },
      {
        by: 'ruth', stage: 'Team interview',
        marks: [[4, 'Lena said afterward: him, please.'], [4, 'Yes.'], [3, 'He told me at the door that he didn’t dare to touch anything.'], [3, 'Yes.']],
        recommend: [4, 'Yes.']
      }
    ],
    notes: [{ by: 'ruth', daysAgo: 1, text: 'Tove, he was scared of breaking something. Shall we ask him back for an hour in the repair shop?' }]
  },
  {
    key: 'marisol-vega',
    name: 'Marisol Vega',
    line: 'Runs the front desk of a museum',
    stage: 'Team interview',
    applied: 20,
    from: 'School newsletter',
    note: 'I explain to 200 people a day why they can’t touch the boat. It’s a 1902 fishing boat, and they always want to. I’d like to work somewhere where the answer is: yes, please, here’s a paddle.',
    answers: ['A school class came on the wrong day. We were closed. I opened the garden, and they drew the boat through the window.', 'Yes', '$54,000 is fine'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0244',
      about: 'Visitor services lead at a small maritime museum.',
      work: [
        { years: '2019 to now', role: 'Visitor services lead', at: 'Harbor Fishing Museum', did: '14 volunteers and 2 employees.' },
        { years: '2015 to 2019', role: 'Teacher’s aide', at: 'Lincoln Park Elementary', did: 'Second grade.' }
      ],
      school: ['BA in history, 2015'],
      also: 'Spanish. Can calm 30 children in a gift shop.'
    },
    interview: { stage: 'Team interview', day: 3, hour: 11, with: ['calvin', 'tove'] },
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[4, 'Yes.'], [4, 'The drawing class.'], [3, '14 volunteers is harder than 14 employees.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'calvin', stage: '3 letters',
        marks: [[4, 'Warm without sugar.'], [2, 'Guessed on the varnish, and guessed wrong.'], [4, 'Short.']],
        recommend: [3, 'Yes, with more product time.']
      },
      {
        by: 'ruth', stage: '3 letters',
        marks: [[4, 'I read 1 of them out loud at lunch.'], [3, 'I couldn’t tell. Tove should look.'], [4, 'Yes.']],
        recommend: [4, 'Yes.']
      }
    ]
  },
  {
    key: 'brent-ackerman',
    name: 'Brent Ackerman',
    line: 'Sold phone contracts for 6 years',
    stage: 'Phone call',
    status: 'declined',
    applied: 24,
    from: 'Job center',
    note: 'Top seller in my region 3 years in a row. I believe every complaint is a sales opportunity, and I can bring that mindset to your team.',
    answers: ['There’s always something you can offer them instead. I sold a tablet to a man who came in to cancel.', 'Yes', '$63,000 plus bonus'],
    resume: {
      town: 'Superior, WI', phone: '(715) 555-0250',
      about: 'Results-driven sales professional.',
      work: [
        { years: '2020 to now', role: 'Store manager', at: 'Lakes Wireless', did: '5 people. 118% of target.' },
        { years: '2018 to 2020', role: 'Sales associate', at: 'Lakes Wireless', did: 'Contracts and devices.' }
      ],
      school: ['AA in business, 2018'],
      also: 'Golf.'
    },
    cards: [
      {
        by: 'calvin', stage: 'Phone call',
        marks: [[2, 'Answered with a pitch.'], [2, 'All of them ended in a sale.'], [2, 'Talked about targets when I asked about people.']],
        recommend: [1, 'Someone should hire Brent. We shouldn’t.']
      },
      {
        by: 'ruth', stage: 'Phone call',
        marks: [[2, 'Energetic.'], [3, 'Real, just not our kind.'], [2, 'I didn’t hear 1 name.']],
        recommend: [2, 'No, kindly.']
      }
    ]
  },
  {
    key: 'yusuf-demir',
    name: 'Yusuf Demir',
    line: 'Pharmacy manager looking for quiet',
    stage: 'New',
    status: 'withdrawn',
    applied: 17,
    from: 'Careers page',
    note: 'I run a pharmacy counter, where every question matters and every line is long. Your page made me want to slow down. I’m not sure I can afford to, but I wanted to write.',
    answers: ['Every day. The rules say no, and I explain them, and then I call the doctor myself.', 'Yes', 'Honestly, more than your range'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0258',
      about: 'Pharmacy manager and patient explainer.',
      work: [
        { years: '2016 to now', role: 'Pharmacy manager', at: 'Lakeside Pharmacy', did: '7 people, 300 prescriptions a day.' },
        { years: '2013 to 2016', role: 'Pharmacist', at: 'Lakeside Pharmacy', did: 'Counter and compounding.' }
      ],
      school: ['Doctor of Pharmacy, 2013'],
      also: 'Turkish and English.'
    }
  }
];
