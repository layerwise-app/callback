import { useState } from 'react';
import { Button } from '~/components/ui/button';
import type { Row } from '~/core/rows';
import { showDate } from '~/core/time';
import { cn } from '~/lib/utils';
import { TeamLink, useMe } from './client';
import { statusWords } from './filters';
import { waitingWords } from './Strip';

type Key = 'name' | 'stage' | 'days' | 'job' | 'source' | 'applied';
const value: Record<Key, (p: Row) => string | number> = {
  name: (p) => p.name,
  stage: (p) => p.stagePosition,
  days: (p) => -(p.days ?? -1),
  job: (p) => p.jobTitle,
  source: (p) => p.source,
  applied: (p) => p.appliedAt
};

export function PeopleTable({
  people,
  withJob = false,
  picked,
  onPick,
  onAnswer
}: {
  people: Row[];
  withJob?: boolean;
  picked?: Set<string>;
  onPick?: (ids: string[], on: boolean) => void;
  onAnswer: (p: Row) => void;
}) {
  const { me } = useMe();
  const [by, setBy] = useState<{ key: Key; down: boolean }>({ key: 'days', down: false });
  const sorted = [...people].sort((a, b) => {
    const [x, y] = [value[by.key](a), value[by.key](b)];
    const n = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return by.down ? -n : n;
  });
  const movable = sorted.filter((p) => p.status === 'active');
  const all = movable.length > 0 && movable.every((p) => picked?.has(p.id));
  const head = (key: Key, label: string) => (
    <th
      scope='col'
      aria-sort={by.key === key ? (by.down ? 'descending' : 'ascending') : undefined}
      className='py-1 pr-4 font-bold'
    >
      <button
        className='min-h-10 whitespace-nowrap underline-offset-4 hover:underline'
        onClick={() => setBy({ key, down: by.key === key && !by.down })}
      >
        {label}
        {by.key === key ? <span aria-hidden='true'>{by.down ? ' ↑' : ' ↓'}</span> : null}
      </button>
    </th>
  );
  return (
    <div className='relative'>
      <table className='w-full text-left max-md:block'>
        <thead className='border-b-[1.5px] border-ink max-md:sr-only'>
          <tr>
            {onPick ? (
              <th scope='col' className='w-9'>
                <input
                  type='checkbox'
                  aria-label='Select everyone in this list'
                  checked={all}
                  onChange={(e) => onPick(movable.map((p) => p.id), e.target.checked)}
                />
              </th>
            ) : null}
            {head('name', 'Name')}
            {withJob ? head('job', 'Job') : null}
            {head('stage', 'Step')}
            {head('days', 'Waiting')}
            {head('source', 'Came from')}
            {head('applied', 'Applied')}
            <th scope='col'>
              <span className='sr-only'>Next step</span>
            </th>
          </tr>
        </thead>
        <tbody className='max-md:block'>
          {sorted.map((p) => (
            <tr
              key={p.id}
              className={cn(
                'border-b border-line align-baseline max-md:relative max-md:block max-md:py-3',
                onPick && 'max-md:pl-9',
                picked?.has(p.id) && 'bg-board'
              )}
            >
              {onPick ? (
                <td className='max-md:absolute max-md:top-4 max-md:left-1'>
                  {p.status === 'active' ? (
                    <input
                      type='checkbox'
                      aria-label={`Select ${p.name}`}
                      checked={picked?.has(p.id) ?? false}
                      onChange={(e) => onPick([p.id], e.target.checked)}
                    />
                  ) : null}
                </td>
              ) : null}
              <th scope='row' className='max-w-80 py-2 pr-4 font-normal max-md:block max-md:max-w-none max-md:py-0'>
                <TeamLink
                  to={`/people/${p.candidateId}`}
                  className='poster text-[1.6rem] no-underline [overflow-wrap:anywhere] hover:underline'
                >
                  {p.name}
                </TeamLink>
                {p.line ? (
                  <span className='block text-[0.9375rem] leading-snug text-pencil'>{p.line}</span>
                ) : null}
              </th>
              {withJob ? <td className='py-2 pr-4 max-md:block max-md:py-0 max-md:pt-1'>{p.jobTitle}</td> : null}
              <td className='py-2 pr-4 max-md:inline max-md:py-0 max-md:pr-3'>
                {p.stageName}
                {p.cardsAsked ? (
                  <span className='block text-[0.9375rem] text-pencil max-md:hidden'>
                    {p.cardsIn} of {p.cardsAsked} cards in
                  </span>
                ) : null}
              </td>
              <td className={cn('py-2 pr-4 max-md:inline max-md:py-0', p.over && 'font-bold text-red')}>
                {p.status === 'active'
                  ? waitingWords(p, p.interviewAt ? showDate(p.interviewAt, me.timezone) : undefined)
                  : statusWords[p.status]}
              </td>
              <td className='py-2 pr-4 max-md:hidden'>{p.source || 'Unknown'}</td>
              <td className='py-2 pr-4 whitespace-nowrap max-md:hidden'>
                {showDate(p.appliedAt, me.timezone)}
              </td>
              <td className='py-1.5 text-right max-md:mt-2 max-md:block max-md:text-left'>
                {p.runs && p.status === 'active' ? (
                  <Button size='sm' look={p.over ? 'red' : 'line'} onClick={() => onAnswer(p)}>
                    Next step<span className='sr-only'> for {p.name}</span>
                  </Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
