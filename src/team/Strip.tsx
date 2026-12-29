import type { ReactNode } from 'react';
import type { Row } from '~/core/rows';
import { cn } from '~/lib/utils';

export type StripData = Pick<Row, 'name' | 'line' | 'days' | 'over' | 'state' | 'interviewAt'>;

/** How far a strip has slid, as a part of the board's width. */
export const slideOf = (days: number | null, limit: number) =>
  days === null ? 0 : days >= limit ? 0.5 : (days / limit) * 0.28;

const month = (at: number, timezone: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: timezone }).format(at);
const day = (at: number, timezone: string) =>
  new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: timezone }).format(at);

export function waitingWords(p: Pick<Row, 'days' | 'state' | 'over'>, date?: string) {
  if (p.state === 'booked') return date ? `Interview on ${date}` : 'Interview booked';
  if (p.state === 'choosing') return 'Choosing a time';
  if (p.state === 'done') return 'Has an answer';
  if (p.days === null) return 'Heard from you';
  return p.days === 0
    ? 'Waiting since today'
    : `Waiting ${p.days} ${p.days === 1 ? 'day' : 'days'}${p.over ? ', too long' : ''}`;
}

/** The torn-off end of a strip: days waited, or what happens instead. */
export function Stub({ person, timezone }: { person: StripData; timezone: string }) {
  const { state, days, interviewAt } = person;
  const [big, small] =
    state === 'booked' && interviewAt !== null
      ? [day(interviewAt, timezone), month(interviewAt, timezone)]
      : state === 'choosing'
        ? ['?', 'time']
        : days !== null
          ? [String(days), days === 1 ? 'day' : 'days']
          : ['0', 'days'];
  return (
    <span className='strip-stub' aria-hidden='true'>
      <span className='poster text-[1.75rem] leading-none tabular-nums'>{big}</span>
      <span className='text-xs leading-tight'>{small}</span>
    </span>
  );
}

export function StripBody({
  person,
  timezone,
  extra
}: {
  person: StripData;
  timezone: string;
  extra?: ReactNode;
}) {
  return (
    <>
      <span className='flex min-w-0 flex-1 flex-col justify-center py-2 pr-1.5 pl-4'>
        <span
          className={cn(
            'poster [overflow-wrap:anywhere]',
            /\S{15}/.test(person.name)
              ? 'text-[1.2rem]'
              : person.name.length > 28
                ? 'text-[1.35rem]'
                : 'text-[1.6rem]'
          )}
        >
          {person.name}
        </span>
        {person.line ? (
          <span className='mt-0.5 line-clamp-2 text-[0.8125rem] leading-[1.25] text-pencil'>
            {person.line}
          </span>
        ) : null}
        {extra}
      </span>
      <Stub person={person} timezone={timezone} />
    </>
  );
}
