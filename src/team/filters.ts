import type { Row } from '~/core/rows';

export const shows: [string, string][] = [
  ['', 'Everyone'],
  ['over', 'Waiting too long'],
  ['waiting', 'Waiting for us'],
  ['choosing', 'Choosing a time'],
  ['booked', 'Interview booked'],
  ['card', 'Needs my scorecard'],
  ['done', 'Has a final answer']
];

export type Filter = { q: string; show: string; from: string; job?: string };

export function matches(p: Row, f: Filter): boolean {
  const q = f.q.trim().toLowerCase();
  if (q && !`${p.name} ${p.line} ${p.jobTitle}`.toLowerCase().includes(q)) return false;
  if (f.from && p.source !== f.from) return false;
  if (f.job && p.jobId !== f.job) return false;
  switch (f.show) {
    case 'over':
      return p.over;
    case 'waiting':
      return p.status === 'active' && p.state === 'waiting';
    case 'choosing':
      return p.state === 'choosing';
    case 'booked':
      return p.state === 'booked';
    case 'card':
      return p.myCard;
    case 'done':
      return p.status !== 'active';
    default:
      return true;
  }
}

export const sourcesOf = (people: Row[]) =>
  [...new Set(people.map((p) => p.source).filter(Boolean))].sort();

export const statusWords = {
  active: 'In progress',
  hired: 'Hired',
  declined: 'Said no',
  withdrawn: 'Withdrew'
} as const;
