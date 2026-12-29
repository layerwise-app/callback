import type { SampleCandidate } from '../types';

export const developers: SampleCandidate[] = [
  {
    key: 'linh-tran',
    name: 'Linh Tran',
    line: 'Keeps a hospital booking site running',
    stage: 'New',
    applied: 2,
    waited: 2,
    from: 'Careers page',
    note: 'I look after a booking site that 40 clinics use. It isn’t pretty, and it hasn’t been down in 3 years. I studied at Northfield College and learned the useful half at work. I’d like to work on something I can show my parents.',
    answers: ['A bus timetable for my hometown, from 2014. It’s 1 HTML page. I’d change the font.', 'linh.example.com/bus', '$98,000'],
    resume: {
      town: 'Rochester, MN', phone: '(507) 555-0102',
      about: 'Web developer. Boring technology, on purpose.',
      work: [
        { years: '2018 to now', role: 'Web developer', at: 'Clinic Scheduling Group', did: 'Booking for 40 clinics. 99.99% uptime over 3 years.' },
        { years: '2015 to 2018', role: 'Junior developer', at: 'Zumbro Web', did: 'Sites for shops and schools.' }
      ],
      school: ['BA in computer science, Northfield College, 2015'],
      also: 'Vietnamese and English.'
    }
  },
  {
    key: 'rafael-costa',
    name: 'Rafael Costa',
    line: 'Built the site of a national park shop',
    stage: 'New',
    applied: 4,
    waited: 4,
    from: 'Wooden boat forum',
    note: 'My last project was an online shop for a park, where the visitors order firewood from a tent with almost no signal. I got the page down to 60 kilobytes and was happier than I should have been.',
    answers: ['A recipe site for my aunt, 2011. She still emails me the changes. I’d give her an edit button.', 'costa.example.com', '$102,000'],
    resume: {
      town: 'Missoula, MT', phone: '(406) 555-0117',
      about: 'Freelance developer for small shops with bad reception.',
      work: [
        { years: '2016 to now', role: 'Freelance web developer', at: 'Costa Web', did: '19 shops. Looks after 12 of them.' },
        { years: '2012 to 2016', role: 'Developer', at: 'Bitterroot Outfitters', did: 'Online shop and warehouse screens.' }
      ],
      school: ['BS in physics, 2011'],
      also: 'Portuguese. Volunteer trail crew.'
    }
  },
  {
    key: 'beatrix-novak',
    name: 'Beatrix Novak',
    line: 'Former librarian who writes fast HTML',
    stage: 'New',
    applied: 6,
    waited: 6,
    from: 'A friend told me',
    note: 'I was a librarian until the catalog broke and I was the only one who dared to open it. That was 9 years ago. I like old systems, clear words, and deleting things nobody uses.',
    answers: ['The library catalog of a town of 3,000. I’d change nothing. It takes 0.3 seconds and it finds the book.', 'novak.example.com', '$90,000'],
    resume: {
      town: 'Decorah, IA', phone: '(563) 555-0128',
      about: 'Developer with a library degree. Finds things.',
      work: [
        { years: '2017 to now', role: 'Web developer', at: 'Upper Iowa Libraries', did: 'Catalog and sites for 22 libraries.' },
        { years: '2010 to 2017', role: 'Librarian', at: 'Decorah town library', did: 'Reference desk, then everything with a plug.' }
      ],
      school: ['Master of Library Science, 2010'],
      also: 'Czech grandmother, Czech cookies.'
    }
  },
  {
    key: 'owen-achterberg',
    name: 'Owen Achterberg',
    line: 'Bootcamp graduate, former line cook',
    stage: 'New',
    applied: 11,
    waited: 11,
    from: 'Job center',
    note: 'I cooked for 8 years and finished a coding course in June. I know I’m early for this job. But I read your repair page on my phone, saw that the button sits under the menu, and wrote down how I’d fix it. It’s attached to my answer.',
    answers: ['An order page for the taco truck I used to work at. It’s 7 months old, so that’s my oldest. I’d make the buttons bigger.', 'owen.example.com/repair-button', 'Whatever you think is fair for a beginner'],
    resume: {
      town: 'Duluth, MN', phone: '(218) 555-0411',
      about: 'New developer, old hand at busy evenings.',
      work: [
        { years: '2025 to now', role: 'Freelance web developer', at: 'Self-employed', did: 'Order pages for 3 food trucks.' },
        { years: '2017 to 2025', role: 'Line cook', at: 'Superior Street Diner', did: '200 covers on a Saturday.' }
      ],
      school: ['Web development course, 24 weeks, 2025'],
      also: 'Shows up early.'
    }
  },
  {
    key: 'kavya-raman',
    name: 'Kavya Raman',
    line: 'Kept a weather site up for 7 years',
    stage: 'First call',
    applied: 10,
    from: 'Careers page',
    note: 'I run the website of a weather station network. It’s quiet until there’s a storm, and then 2 million people come at once. I like the quiet months best, because that’s when you make it better.',
    answers: ['The storm map, from 2018. I’d throw out the animation. People want the arrow, and they want it now.', 'raman.example.com/map', '$105,000'],
    resume: {
      town: 'Madison, WI', phone: '(608) 555-0136',
      about: 'Developer and only on-call person for a very busy site.',
      work: [
        { years: '2018 to now', role: 'Lead web developer', at: 'Midwest Weather Network', did: '2 million visitors on storm days.' },
        { years: '2014 to 2018', role: 'Software developer', at: 'Capitol Software', did: 'Government forms that people finish.' }
      ],
      school: ['BS in computer engineering, 2014'],
      also: 'Tamil. Sails a very small boat.'
    },
    interview: { stage: 'First call', day: 1, hour: 11, with: ['samir'] }
  },
  {
    key: 'simon-adler',
    name: 'Simon Adler',
    line: 'Agency developer, 40 launches',
    stage: 'First call',
    applied: 15,
    waited: 7,
    from: 'Careers page',
    note: 'I’ve launched 40 sites in 6 years and I couldn’t tell you how any of them are doing. I’d like to know how 1 site is doing.',
    answers: ['A site for a chair maker, 2019. I looked for this application, and half the links are dead. That bothered me for a week.', 'adler.example.com', '$108,000'],
    resume: {
      town: 'Chicago, IL', phone: '(312) 555-0144',
      about: 'Front-end developer with an eye for pictures.',
      work: [
        { years: '2020 to now', role: 'Senior developer', at: 'Studio Blockhaus', did: '40 launches for shops, museums, and 1 circus.' },
        { years: '2017 to 2020', role: 'Developer', at: 'Paper Route Media', did: 'News sites.' }
      ],
      school: ['BFA in graphic design, 2017'],
      also: 'Letterpress on weekends.'
    },
    cards: [
      {
        by: 'samir', stage: 'First call',
        marks: [[2, 'Honest that he hasn’t. He wants to.'], [4, 'Beautifully.'], [3, 'Dropped a video from a client’s site and saved it.']],
        recommend: [3, 'Yes. The wish counts for something.']
      },
      {
        by: 'calvin', stage: 'First call',
        marks: [[1, '40 launches, 0 second years.'], [4, 'I followed all of it.'], [3, 'Fine.']],
        recommend: [2, 'I need someone who’s still here when it breaks.']
      }
    ]
  },
  {
    key: 'delphine-moreau',
    name: 'Delphine Moreau',
    line: '9 years with 1 seed shop’s website',
    stage: 'Read code together',
    applied: 15,
    from: 'A friend told me',
    note: 'I’ve looked after the same online shop for 9 years: seeds, bulbs, and a very opinionated owner. I know every line, including the ones I’m sorry about. She’s retiring, and the shop is too.',
    answers: ['That shop, 2017. I’d remove the carousel. I’ve been trying to remove the carousel since 2018.', 'moreau.example.com', '$96,000'],
    resume: {
      town: 'Burlington, VT', phone: '(802) 555-0149',
      about: 'The only developer at a small shop, which is the job I like.',
      work: [
        { years: '2017 to now', role: 'Web developer', at: 'Seeds of Champlain', did: 'Shop, warehouse, and newsletter. 60,000 orders a year.' },
        { years: '2013 to 2017', role: 'Developer', at: 'Green Dot Web', did: 'Sites for nonprofits.' }
      ],
      school: ['BA in linguistics, 2012'],
      also: 'French and English. Grows 11 kinds of beans.'
    },
    interview: { stage: 'Read code together', day: -2, hour: 14, with: ['samir', 'calvin'] },
    cards: [
      {
        by: 'samir', stage: 'First call',
        marks: [[4, '9 years. Same shop.'], [4, 'Yes.'], [4, 'The carousel war.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'calvin', stage: 'First call',
        marks: [[4, 'This is what I meant.'], [3, 'Mostly.'], [4, 'Yes.']],
        recommend: [4, 'Yes.']
      },
      {
        by: 'samir', stage: 'Read code together',
        marks: [[4, 'Asked “what was happening that week?” about my worst function.'], [4, 'Went straight to the photo upload.'], [2, 'I had to bring up the dock myself.'], [4, 'We disagreed about caching for 10 minutes, and I changed my mind.']],
        recommend: [4, 'I’d like to stop looking.']
      },
      {
        by: 'calvin', stage: 'Read code together',
        marks: [[4, 'Kind to Samir’s code. Kinder than I am.'], [3, 'I think so.'], [4, 'Asked me what customers see when it rains.'], [4, 'Yes.']],
        recommend: [4, 'Yes.']
      }
    ]
  },
  {
    key: 'jonah-reyes',
    name: 'Jonah Reyes',
    line: 'Built repair tracking for elevators',
    stage: 'Meet the shop',
    applied: 15,
    waited: 3,
    from: 'Careers page',
    note: 'I built the app that tells elevator mechanics what’s broken before they arrive. A canoe is slower than an elevator, but the question is the same: where is it, and when do I get it back?',
    answers: ['The first elevator tracker, 2016. I’d write down why we did things. I didn’t, and then I forgot.', 'reyes.example.com', '$106,000'],
    resume: {
      town: 'Milwaukee, WI', phone: '(414) 555-0156',
      about: 'Full-stack developer for people who work with their hands.',
      work: [
        { years: '2016 to now', role: 'Software developer', at: 'Vertical Service Co.', did: 'Repair tracker used by 220 mechanics.' },
        { years: '2012 to 2016', role: 'Elevator mechanic', at: 'Vertical Service Co.', did: 'Learned to code in the van.' }
      ],
      school: ['Elevator mechanic apprenticeship, 2012'],
      also: 'Spanish. Not afraid of heights.'
    },
    cards: [
      {
        by: 'samir', stage: 'First call',
        marks: [[4, '10 years on 1 tool.'], [4, 'Used to be a mechanic, and it shows.'], [3, 'Good instincts.']],
        recommend: [4, 'Yes.']
      }
    ]
  },
  {
    key: 'theo-marsh',
    name: 'Theo Marsh',
    line: 'Wants to rebuild everything in week 1',
    stage: 'New',
    status: 'declined',
    applied: 14,
    from: 'Careers page',
    note: 'I had a look at your site, and it needs a full rebuild on a modern stack. I can have a new architecture ready in 2 weeks. I’ve attached a diagram with 14 services.',
    answers: ['Nothing older than 2 years. I rebuild often.', 'marsh.example.com', '$140,000'],
    resume: {
      town: 'Austin, TX', phone: '(512) 555-0160',
      about: 'Cloud architect and full-stack engineer.',
      work: [
        { years: '2024 to now', role: 'Staff engineer', at: 'Orbitly', did: 'Split 1 app into 14 services.' },
        { years: '2022 to 2024', role: 'Senior engineer', at: 'Stackwell', did: 'Platform rebuild.' },
        { years: '2020 to 2022', role: 'Engineer', at: 'Fernwire', did: 'Platform rebuild.' }
      ],
      school: ['BS in computer science, 2020'],
      also: 'Speaks at conferences.'
    }
  }
];
