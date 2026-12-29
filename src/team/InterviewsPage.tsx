import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import type { Output } from '~/core/team';
import { count, list } from '~/core/text';
import { showDay, showTime, showZone } from '~/core/time';
import { cn } from '~/lib/utils';
import { TeamLink, useAddress, useClient, useMe, useOp } from './client';
import { Broken, Empty, Loading, Page, Section } from './parts';

type Item = Output<'interview.list'>['interviews'][number];

export function InterviewsPage() {
  const { me } = useMe();
  const client = useClient();
  const { get, set } = useAddress();
  const found = useOp('interview.list', undefined);
  if (!found.data)
    return (
      <Page>
        {found.error ? <Broken error={found.error} retry={() => void found.refetch()} /> : <Loading what='interviews' />}
      </Page>
    );
  const now = Date.now();
  const mine = get('who') !== 'all';
  const all = found.data.interviews.filter((i) => !mine || i.mine);
  const next = all.filter((i) => i.endsAt !== null && i.endsAt > now);
  const offered = all.filter((i) => i.status === 'offered');
  const past = all.filter((i) => i.endsAt !== null && i.endsAt <= now).reverse();
  const days = new Map<string, Item[]>();
  for (const i of next) {
    const day = showDay(i.startsAt!, me.timezone);
    days.set(day, [...(days.get(day) ?? []), i]);
  }
  const who = (i: Item) => list(i.people.map((p) => (p.memberId === me.id ? 'you' : p.name)));
  return (
    <Page>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='text-[clamp(3rem,5.4vw,5rem)]'>Interviews</h1>
          <p className='mt-1 text-pencil'>On your clock, {showZone(now, me.timezone)}.</p>
        </div>
        {found.data.interviews.some((i) => !i.mine) ? (
          <div role='group' aria-label='Whose' className='flex'>
            {(['Mine', 'Everyone’s'] as const).map((label, n) => (
              <button
                key={label}
                aria-pressed={mine === (n === 0)}
                onClick={() => set({ who: n ? 'all' : undefined })}
                className={cn(
                  'min-h-11 border-[1.5px] border-ink px-3.5 font-bold not-first:border-l-0',
                  mine === (n === 0) ? 'bg-ink text-wall' : 'hover:bg-board'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className='mt-8'>
        {!all.length ? (
          <Empty title={mine ? 'No interviews for you.' : 'No interviews yet.'}>
            <p>Offer someone a few times from their page. They choose 1, and it shows up here.</p>
          </Empty>
        ) : null}
        {[...days].map(([day, items]) => (
          <Section key={day} title={day}>
            <ul>
              {items.map((i) => (
                <li key={i.id} className='grid items-baseline gap-x-6 border-t border-line py-3 first:border-t-0 sm:grid-cols-[11rem_minmax(0,1fr)_auto]'>
                  <span className='text-lg font-bold tabular-nums'>
                    {showTime(i.startsAt!, me.timezone)}
                  </span>
                  <span>
                    <TeamLink to={`/people/${i.candidateId}`} className='poster text-3xl no-underline hover:underline'>
                      {i.name}
                    </TeamLink>
                    <span className='block text-pencil'>
                      {i.stageName}, {i.jobTitle}, with {who(i)}
                      {i.place ? `. ${i.place}` : ''}
                    </span>
                  </span>
                  <Button look='text' size='sm' onClick={() => void client.calendar(i.id).catch((e: Error) => toast(e.message))}>
                    Calendar file<span className='sr-only'> for {i.name}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        ))}
        {offered.length ? (
          <Section title='Waiting for them to choose'>
            <ul>
              {offered.map((i) => (
                <li key={i.id} className='border-t border-line py-3 first:border-t-0'>
                  <TeamLink to={`/people/${i.candidateId}`} className='poster text-3xl no-underline hover:underline'>
                    {i.name}
                  </TeamLink>
                  <span className='block text-pencil'>
                    {i.stageName}, {count(i.options, 'time')} offered, with {who(i)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
        {past.length ? (
          <Section title='The last 3 weeks'>
            <ul>
              {past.map((i) => {
                const open = i.people.filter((p) => !p.sent);
                return (
                  <li key={i.id} className='flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-3 first:border-t-0'>
                    <span>
                      <TeamLink to={`/people/${i.candidateId}`} className='font-bold no-underline hover:underline'>
                        {i.name}
                      </TeamLink>
                      , {i.stageName}
                      <span className='block text-[0.9375rem] text-pencil'>
                        {showDay(i.startsAt!, me.timezone)}.{' '}
                        {open.length ? `No card yet from ${who({ ...i, people: open })}.` : 'All cards are in.'}
                      </span>
                    </span>
                    {i.myCard ? (
                      <Button asChild size='sm'>
                        <TeamLink to={`/people/${i.candidateId}/cards/${i.applicationId}/${i.stageId}`}>Write my card</TeamLink>
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Section>
        ) : null}
      </div>
    </Page>
  );
}
