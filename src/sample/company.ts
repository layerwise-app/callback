import type { SampleMember } from './types';

/** The fictional company in /demo and at /careers/osgood-and-pine. */
export const company = {
  slug: 'osgood-and-pine',
  name: 'Osgood & Pine',
  headline: 'We build wooden canoes, and we fix old ones.',
  intro: `34 people work in a brick boathouse on the Duluth harbor. In a good year, 61 new canoes leave through the big door, and about 200 old ones come in through the same one.

Some of them were built by our grandparents’ generation and forgotten in a barn. We take off the canvas, replace the ribs that gave up, and send them back to the lake they came from.

Nobody here is in a hurry, and nobody here is idle. We start at 7:30, we eat lunch at the long table, and we go home at 4. The lights are off at 4:30, and that includes the owners.

We pay for overtime, we don’t ask for it. When you make a mistake with a plank of cedar that took 90 years to grow, you say so, and someone shows you how to save it.`,
  city: 'Duluth',
  region: 'Minnesota',
  country: 'US',
  timezone: 'America/Chicago',
  answerDays: 7,
  keepMonths: 12
};

/** The first person is who a visitor of /demo starts as. */
export const team: SampleMember[] = [
  {
    key: 'ruth',
    name: 'Ruth Halvorsen',
    title: 'Office manager',
    email: 'ruth@example.com',
    role: 'owner',
    timezone: 'America/Chicago',
    from: 8,
    to: 16
  },
  {
    key: 'maren',
    name: 'Maren Osgood',
    title: 'Master builder and co-owner',
    email: 'maren@example.com',
    role: 'manager',
    timezone: 'America/Chicago',
    from: 7,
    to: 16
  },
  {
    key: 'calvin',
    name: 'Calvin Pine',
    title: 'Customers and orders',
    email: 'calvin@example.com',
    role: 'manager',
    timezone: 'America/Chicago',
    from: 8,
    to: 17
  },
  {
    key: 'samir',
    name: 'Samir Haddad',
    title: 'Website and photos, from Denver',
    email: 'samir@example.com',
    role: 'manager',
    timezone: 'America/Denver',
    from: 8,
    to: 16
  },
  {
    key: 'tove',
    name: 'Tove Lindqvist',
    title: 'Head of the repair shop',
    email: 'tove@example.com',
    role: 'interviewer',
    timezone: 'America/Chicago',
    from: 7,
    to: 15
  },
  {
    key: 'joanne',
    name: 'Joanne Beaulieu',
    title: 'Bookkeeper, from Burlington',
    email: 'joanne@example.com',
    role: 'interviewer',
    timezone: 'America/New_York',
    from: 9,
    to: 15
  }
];
