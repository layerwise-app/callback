import type { SampleCandidate } from '../types';

export const bookkeepers: SampleCandidate[] = [
  {
    key: 'paulette-simms',
    name: 'Paulette Simms',
    line: 'Books for a bakery and 2 churches',
    stage: 'New',
    applied: 1,
    waited: 1,
    from: 'Newspaper ad',
    note: 'I keep the books of a bakery and 2 churches. The bakery pays on time. I have 20 hours free since my youngest left for college, and I’d like to spend them somewhere with a coffee pot.',
    answers: ['A church where the treasurer had passed away and the receipts were in a hymn book, by date, between the songs. It was a good system once you knew it.', 'No', '$31'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0301',
      about: 'Independent bookkeeper for small and very small organizations.',
      work: [
        { years: '2011 to now', role: 'Bookkeeper', at: 'Self-employed', did: '3 regular clients. Month-end by the 5th.' },
        { years: '2003 to 2011', role: 'Accounts payable', at: 'Port City Paper', did: '600 bills a month.' }
      ],
      school: ['Bookkeeping certificate, 2003'],
      also: 'Alto. Good with shoeboxes.'
    }
  },
  {
    key: 'ivan-horvat',
    name: 'Ivan Horvat',
    line: 'Controller who wants fewer meetings',
    stage: 'New',
    applied: 3,
    waited: 3,
    from: 'Careers page',
    note: 'I’m a controller at a company with 400 people and, I think, 400 meetings. I miss closing a month myself. I can work 20 hours, and I’ve talked about it with my wife and my bank.',
    answers: ['A company we bought kept 2 sets of books. Neither was right. It took 5 months and I enjoyed 4 of them.', 'Yes', '$36'],
    resume: {
      town: 'Hermantown, MN', phone: '(218) 555-0309',
      about: 'Controller, CPA. Small-company heart.',
      work: [
        { years: '2017 to now', role: 'Controller', at: 'Mesabi Equipment', did: '400 people, 3 states, team of 6.' },
        { years: '2010 to 2017', role: 'Accountant', at: 'Mesabi Equipment', did: 'Month-end, payroll, sales tax.' }
      ],
      school: ['BS in accounting, 2009', 'CPA, 2012'],
      also: 'Croatian. Builds model ships, not well.'
    }
  },
  {
    key: 'greta-lindholm',
    name: 'Greta Lindholm',
    line: 'Did the books of a dairy for 14 years',
    stage: 'New',
    applied: 7,
    waited: 7,
    from: 'Job center',
    note: 'The dairy closed, and I closed its books, down to the last can of milk. I know payroll, I know sales tax, and I know how to tell an owner that there isn’t any money. I hope I won’t need that last one here.',
    answers: ['The last year of the dairy. We had 90 creditors, and I called every one of them myself.', 'Yes', '$33'],
    resume: {
      town: 'Carlton, MN', phone: '(218) 555-0316',
      about: 'Full-charge bookkeeper.',
      work: [
        { years: '2012 to 2026', role: 'Bookkeeper', at: 'Carlton County Dairy', did: 'Payroll for 41, bills, tax, and year-end.' },
        { years: '2006 to 2012', role: 'Teller', at: 'Farmers Savings Bank', did: 'Counter and vault.' }
      ],
      school: ['Accounting diploma, 2012'],
      also: 'Swedish songs. Snow tires all year.'
    }
  },
  {
    key: 'desmond-clarke',
    name: 'Desmond Clarke',
    line: 'Keeps books for 5 restaurants',
    stage: 'Video call',
    applied: 12,
    from: 'Careers page',
    note: 'If you can reconcile a restaurant on a Sunday night, you can reconcile anything. I’m dropping 2 of my 5 clients because they pay in promises. That leaves 20 hours, and you’d get my mornings.',
    answers: ['A diner that paid its suppliers from the till for 3 years. I rebuilt it from bank statements and a waiter’s memory.', 'Yes', '$34'],
    resume: {
      town: 'Superior, WI', phone: '(715) 555-0322',
      about: 'Bookkeeper for places that close late.',
      work: [
        { years: '2016 to now', role: 'Bookkeeper', at: 'Clarke Books', did: '5 restaurants, 110 people on payroll.' },
        { years: '2009 to 2016', role: 'Restaurant manager', at: 'Harbor Grill', did: 'Floor, ordering, and wages.' }
      ],
      school: ['Certified bookkeeper, 2016'],
      also: 'Cooks for 20 without a recipe.'
    },
    interview: { stage: 'Video call', day: 2, hour: 13, with: ['ruth', 'joanne'] }
  },
  {
    key: 'anneke-de-vries',
    name: 'Anneke de Vries',
    line: 'Payroll clerk, school district',
    stage: 'Video call',
    applied: 13,
    waited: 2,
    from: 'School newsletter',
    note: 'I run payroll for 700 teachers, and I haven’t been late in 6 years. I’ve never done a year-end alone. I’d like to learn it from Joanne before she goes.',
    answers: ['Ours, after we changed software in the middle of a school year. I printed everything and used colored pencils.', 'Yes', '$29'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0330',
      about: 'Payroll specialist who wants to know the rest.',
      work: [
        { years: '2020 to now', role: 'Payroll clerk', at: 'North Shore School District', did: '700 people, every 2 weeks, on time.' },
        { years: '2017 to 2020', role: 'Office assistant', at: 'North Shore School District', did: 'Front office.' }
      ],
      school: ['AA in accounting, 2020'],
      also: 'Dutch. Curling team, second.'
    }
  },
  {
    key: 'loretta-yazzie',
    name: 'Loretta Yazzie',
    line: 'Bookkeeper at a wool cooperative',
    stage: 'Sample month',
    applied: 17,
    waited: 5,
    from: 'A friend told me',
    note: 'I kept the books for a cooperative of 60 weavers. Everybody is an owner there, so everybody asks. I got good at drawing the numbers instead of saying them. I moved to Duluth to be near my daughter.',
    answers: ['The cooperative before me. 60 owners had 60 notebooks. We made 1 out of them, at a very long table.', 'Yes', '$32'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0338',
      about: 'Cooperative bookkeeper. I explain numbers to the people they belong to.',
      work: [
        { years: '2010 to 2025', role: 'Bookkeeper', at: 'Red Mesa Wool Cooperative', did: '60 member-owners. Books, payroll, and the yearly meeting.' },
        { years: '2004 to 2010', role: 'Tax preparer', at: 'Community tax clinic', did: '300 returns a season.' }
      ],
      school: ['AS in accounting, 2004'],
      also: 'Diné and English. Weaves.'
    },
    cards: [
      {
        by: 'ruth', stage: 'Video call',
        marks: [[4, 'Has done all of it, for 15 years.'], [4, 'Drew me a cash flow during the call. I kept it.'], [3, 'Said sales tax in 11 states would mean a week of reading.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'joanne', stage: 'Video call',
        marks: [[3, 'Everything but multi-state tax.'], [4, 'Plain as day.'], [4, 'Told me what she didn’t know before I found it.']],
        recommend: [4, 'I could retire with this.']
      },
      {
        by: 'ruth', stage: 'Sample month',
        marks: [[3, 'Found 4 of 6.'], [4, 'All questions, no corrections.'], [4, 'I could go on from here myself.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'joanne', stage: 'Sample month',
        marks: [[2, 'Missed the double-paid lumber bill. That one matters.'], [4, 'Beautiful questions.'], [4, 'Better than mine.']],
        recommend: [3, 'Yes. I’d want to talk about the lumber bill.']
      }
    ]
  },
  {
    key: 'marcus-oyelaran',
    name: 'Marcus Oyelaran',
    line: 'Lumberyard accountant, 8 years',
    stage: 'Meet the owners',
    applied: 20,
    from: 'Careers page',
    note: 'I do the books at a lumberyard, so I probably know what you pay for cedar, and I probably know you pay too much. I have a second small job and a toddler. 20 hours is exactly right.',
    answers: ['Inventory at the yard. On paper we had 40,000 board feet that had been a deck in Hermantown since 2019.', 'Yes', '$35'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0345',
      about: 'Accountant for people who sell things by the foot.',
      work: [
        { years: '2018 to now', role: 'Accountant', at: 'Arrowhead Lumber', did: 'Books, inventory, and payroll for 28.' },
        { years: '2015 to 2018', role: 'Junior accountant', at: 'Bell & Frost, CPAs', did: 'Small business clients.' }
      ],
      school: ['BA in accounting, 2015'],
      also: 'Teaches a free budgeting class at the library.'
    },
    interview: { stage: 'Meet the owners', day: -1, hour: 14, with: ['maren', 'ruth'] },
    cards: [
      {
        by: 'ruth', stage: 'Video call',
        marks: [[4, 'Yes, and in our trade.'], [4, 'Made Joanne laugh about depreciation.'], [3, 'Fine.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'joanne', stage: 'Video call',
        marks: [[4, 'Knows what a board foot costs in March.'], [3, 'Quick. Slows down when asked.'], [4, 'Yes.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'joanne', stage: 'Sample month',
        marks: [[4, 'Found 5 of 6, the lumber bill in the first minute.'], [2, 'Corrected 2 things before asking about them.'], [3, 'Good.']],
        recommend: [4, 'Best one so far.']
      },
      {
        by: 'maren', stage: 'Meet the owners',
        marks: [[4, 'Told me we overpay for cedar, with a printout.'], [4, 'First time I liked talking about margin.'], [3, 'Mondays are difficult. We can move payroll.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'ruth', stage: 'Meet the owners',
        marks: [[4, 'Told Maren no within 10 minutes, and she thanked him.'], [3, 'Yes.'], [2, '2 jobs and a toddler. I want to be sure 20 hours stays 20 hours for him.']],
        recommend: [3, 'Yes, after 1 honest talk about hours.']
      }
    ],
    notes: [{ by: 'joanne', daysAgo: 3, text: 'He asked me what I’d do differently. In 19 years, nobody has asked me that.' }]
  },
  {
    key: 'shirley-kwan',
    name: 'Shirley Kwan',
    line: 'Audit associate, wants full time',
    stage: 'New',
    status: 'declined',
    applied: 18,
    from: 'Careers page',
    note: 'I’m an audit associate at a large firm. I’d prefer full time if possible, but I’m open to a conversation about how the job could grow over time.',
    answers: ['A client whose ledger had 11,000 lines called “other.”', 'No', '$36, full time'],
    resume: {
      town: 'Minneapolis, MN', phone: '(612) 555-0151',
      about: 'Audit associate, 3 busy seasons.',
      work: [
        { years: '2023 to now', role: 'Audit associate', at: 'Whitcomb Audit', did: 'Mid-size companies across the Midwest.' },
        { years: '2022', role: 'Intern', at: 'Whitcomb Audit', did: 'Confirmations and counts.' }
      ],
      school: ['BS in accounting, 2023'],
      also: 'Cantonese. 2 of 4 CPA sections passed.'
    }
  }
];
