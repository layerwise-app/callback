import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Criterion, Step } from '~/db/schema';
import { byDisagreement } from '~/core/compare';
import type { Card } from '~/core/rounds';
import { cn } from '~/lib/utils';

export const stepNames: Record<Step, string> = {
  1: 'Strong no',
  2: 'No',
  3: 'Yes',
  4: 'Strong yes'
};

/** 4 ticks with 1 filled. The words say it; the ticks let you compare at a glance. */
export function StepMark({ step }: { step: Step | null | undefined }) {
  if (!step) return <span className='text-pencil'>No answer</span>;
  return (
    <span className='flex items-center gap-2 font-bold'>
      <span className='flex gap-[3px]' aria-hidden='true'>
        {([1, 2, 3, 4] as const).map((n) => (
          <span
            key={n}
            className={cn(
              'h-3.5 w-2 border border-ink',
              n === step && (step <= 2 ? 'border-red bg-red' : 'border-green bg-green')
            )}
          />
        ))}
      </span>
      {stepNames[step]}
    </span>
  );
}

const calm = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Cards side by side. While `open` is false, only the names are known. When it
 * turns true, all flaps lift together, and then the lines where people
 * disagree rise to the top.
 */
export function Compare({
  criteria,
  cards,
  open,
  sealedNote,
  own
}: {
  criteria: Criterion[];
  cards: (Card & { sealed?: boolean })[];
  open: boolean;
  sealedNote: string;
  /** memberId of the reader's own card, which is never sealed for them. */
  own?: string;
}) {
  const [sorted, setSorted] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setSorted(false);
  }
  useLayoutEffect(() => {
    if (!open || sorted) return;
    const timer = setTimeout(() => setSorted(true), calm() ? 0 : 1150);
    return () => clearTimeout(timer);
  }, [open, sorted]);

  const order = useMemo(
    () =>
      sorted
        ? byDisagreement(criteria, cards)
        : criteria.map((criterion, index) => ({ criterion, index, spread: 0 })),
    [sorted, criteria, cards]
  );

  // Rows glide from where they were to where they belong.
  const rows = useRef(new Map<string, HTMLElement>());
  const before = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    for (const [id, row] of rows.current) {
      const top = row.offsetTop;
      const old = before.current.get(id);
      if (old !== undefined && old !== top && !calm())
        row.animate(
          [{ transform: `translateY(${old - top}px)` }, { transform: 'none' }],
          { duration: 520, easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)' }
        );
      before.current.set(id, top);
    }
  }, [order]);

  const columns = { gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` };
  const allAgree = sorted && order.every((o) => o.spread === 0);
  return (
    <div>
      <div className='hidden gap-3 border-b-[1.5px] border-ink pb-2 sm:grid' style={columns}>
        {cards.map((c) => (
          <div key={c.memberId}>
            <p className='poster text-2xl'>{c.name}</p>
            {c.title ? <p className='text-[0.875rem] text-pencil'>{c.title}</p> : null}
          </div>
        ))}
      </div>
      <div className='relative'>
        {order.map(({ criterion, spread: apart }, at) => (
          <section
            key={criterion.id}
            ref={(el) => {
              if (el) rows.current.set(criterion.id, el);
              else rows.current.delete(criterion.id);
            }}
            className='bg-wall pt-4'
          >
            <div className='flex flex-wrap items-baseline justify-between gap-x-4'>
              <h3 className='text-2xl'>{criterion.label}</h3>
              {sorted ? (
                <p className={cn('text-[0.9375rem]', apart > 1 ? 'font-bold text-red' : 'text-pencil')}>
                  {apart > 1 ? 'You disagree. Talk about this.' : apart === 1 ? 'You nearly agree' : 'You agree'}
                </p>
              ) : null}
            </div>
            <div
              className='mt-2 grid gap-3 max-sm:grid-cols-1!'
              style={columns}
            >
              {cards.map((c, n) => {
                const mark = c.marks[criterion.id];
                const covered = c.memberId !== own;
                return (
                  <div
                    key={c.memberId}
                    className='fold min-h-24 bg-paper p-3 shadow-[0_0_0_1px_rgb(21_22_19/0.12)]'
                    data-open={open}
                    style={{ '--n': n } as React.CSSProperties}
                  >
                    <p className='mb-1 text-[0.875rem] text-pencil sm:hidden'>{c.name}</p>
                    {open || !covered ? (
                      <>
                        <StepMark step={mark?.step} />
                        <p className='mt-1.5 text-[0.9375rem] leading-snug'>{mark?.reason}</p>
                      </>
                    ) : null}
                    {covered ? (
                      <div className='fold-flap' aria-hidden={open}>
                        <span className='text-[0.9375rem] leading-snug'>
                          {at === 0 && !open ? sealedNote : ''}
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {allAgree ? (
        <p className='mt-4 text-pencil'>Nobody disagrees on anything here.</p>
      ) : null}
    </div>
  );
}

