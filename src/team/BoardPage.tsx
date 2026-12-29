import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Input, Select } from '~/components/ui/form';
import { Menu, MenuItem, MenuLine } from '~/components/ui/menu';
import { config } from '~/config';
import type { Row } from '~/core/rows';
import type { Output } from '~/core/team';
import { count } from '~/core/text';
import { showDate, showTime } from '~/core/time';
import { cn } from '~/lib/utils';
import { download, TeamLink, useAddress, useClient, useGo, useMe, useOp, usePublicLink, useRun } from './client';
import { matches, shows, sourcesOf } from './filters';
import { NextStep } from './NextStep';
import { Broken, Empty, Loading, Page } from './parts';
import { PeopleTable } from './PeopleTable';
import { typing } from './Shell';
import { slideOf, StripBody, waitingWords } from './Strip';

type Board = Output<'board.get'>;
type Conflict = Output<'people.move'>['conflicts'][number];

/** Asks every few seconds whether something changed, only while it can be seen. */
function useChanges(jobId: string, cursor: number | undefined) {
  const client = useClient();
  const cache = useQueryClient();
  useEffect(() => {
    if (cursor === undefined) return;
    let asking = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible' || asking) return;
      asking = true;
      try {
        const news = await client.call('board.changed', { jobId, since: cursor });
        if (news.cursor !== cursor) {
          await cache.invalidateQueries({ queryKey: [client.scope] });
          if (news.by) toast(`${news.by} changed something here. You’re looking at the newest board.`);
        }
      } catch {
        // The next try is a few seconds away, and saving reports its own errors.
      } finally {
        asking = false;
      }
    };
    const timer = setInterval(() => void ask(), config.limits.boardRefreshSeconds * 1000);
    const seen = () => void ask();
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [client, cache, jobId, cursor]);
}

/** Moves people, and asks what to do when a colleague was faster. */
function useMove(board: Board | undefined) {
  const client = useClient();
  const cache = useQueryClient();
  const { run } = useRun();
  const [clash, setClash] = useState<{ stageId: string; people: Conflict[] } | null>(null);
  const move = useCallback(
    async (items: { id: string; version: number }[], stageId: string) => {
      if (!board || !items.length) return;
      const ids = new Set(items.map((i) => i.id));
      const stage = board.stages.find((s) => s.id === stageId)!;
      const key = [client.scope, 'board.get', { jobId: board.job.id }];
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData<Board>(key, (now) =>
        now && {
          ...now,
          people: now.people.map((p) =>
            ids.has(p.id)
              ? { ...p, stageId, stageName: stage.name, stagePosition: stage.position }
              : p
          )
        }
      );
      const out = await run('people.move', { items, stageId });
      if (!out) return void cache.invalidateQueries({ queryKey: key });
      if (out.moved.length)
        toast(
          `${out.moved.length === 1 ? (board.people.find((p) => p.id === out.moved[0]!.id)?.name ?? '1 person') : count(out.moved.length, 'person', 'people')} moved to ${out.stageName}. They haven’t heard about it yet.`
        );
      if (out.conflicts.length) setClash({ stageId, people: out.conflicts });
    },
    [board, cache, client.scope, run]
  );
  return { move, clash, setClash };
}

function Clash({
  clash,
  stages,
  onClose,
  onMove
}: {
  clash: { stageId: string; people: Conflict[] } | null;
  stages: Board['stages'];
  onClose: () => void;
  onMove: (people: Conflict[]) => void;
}) {
  const { me } = useMe();
  const to = stages.find((s) => s.id === clash?.stageId)?.name;
  const open = clash?.people.filter((p) => !p.ended) ?? [];
  return (
    <Dialog open={Boolean(clash)} onClose={onClose} title='Someone was faster'>
      <ul>
        {clash?.people.map((p) => (
          <li key={p.id} className='border-t border-line py-2.5'>
            {p.ended ? (
              <>
                <b>{p.name}</b> got a final answer from {p.by}
                {p.at ? ` at ${showTime(p.at, me.timezone)}` : ''}.
              </>
            ) : (
              <>
                {p.by} moved <b>{p.name}</b> to <b>{p.stageName}</b>
                {p.at ? ` at ${showTime(p.at, me.timezone)}` : ''}.
              </>
            )}
          </li>
        ))}
      </ul>
      <div className='mt-5 flex flex-wrap gap-3'>
        <Button onClick={onClose}>Leave it that way</Button>
        {open.length ? (
          <Button look='line' onClick={() => onMove(open)}>
            Move to {to} anyway
          </Button>
        ) : null}
      </div>
    </Dialog>
  );
}

type Drag = { id: string; ids: string[]; over: string | null; width: number };

/**
 * The wall. Mouse: drag. Touch: hold, then drag. Keyboard: Space picks up,
 * arrows carry, Space pins. All 3 end in the same move.
 */
function Wall({
  board,
  people,
  picked,
  choosing,
  onPick,
  onMove,
  onAnswer,
  onAskMove
}: {
  board: Board;
  people: Row[];
  picked: Set<string>;
  choosing: boolean;
  onPick: (ids: string[], on: boolean) => void;
  onMove: (ids: string[], stageId: string) => void;
  onAnswer: (p: Row) => void;
  onAskMove: (ids: string[]) => void;
}) {
  const { me } = useMe();
  const go = useGo();
  const wall = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const landing = useRef<{ id: string; box: DOMRect } | null>(null);
  const dragged = useRef(false);
  const [settling, setSettling] = useState(true);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [lift, setLift] = useState<{ id: string; stageId: string } | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [said, setSaid] = useState('');

  // Strips start pinned straight and then slide to where their days put them.
  useEffect(() => {
    const timer = setTimeout(() => setSettling(false), 120);
    return () => clearTimeout(timer);
  }, []);

  const columns = board.stages.map((stage) => ({
    ...stage,
    people: people.filter((p) => (lift?.id === p.id ? lift.stageId : p.stageId) === stage.id)
  }));
  const tabStop = people.some((p) => p.id === current)
    ? current
    : (columns.find((c) => c.people.length)?.people[0]?.id ?? null);
  const stripOf = (id: string) =>
    wall.current?.querySelector<HTMLElement>(`[data-strip="${CSS.escape(id)}"]`);
  const focus = (id: string | undefined) => {
    if (!id) return;
    setCurrent(id);
    requestAnimationFrame(() => stripOf(id)?.focus());
  };

  // A dropped strip glides from the pointer to its new place.
  useLayoutEffect(() => {
    const from = landing.current;
    if (!from || drag) return;
    landing.current = null;
    const strip = stripOf(from.id);
    if (!strip || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const end = getComputedStyle(strip).transform;
    const box = strip.getBoundingClientRect();
    strip.animate(
      [
        {
          transform: `translate(${from.box.left - box.left}px, ${from.box.top - box.top}px) ${end === 'none' ? '' : end} rotate(-2deg)`,
          zIndex: 5
        },
        { transform: end === 'none' ? 'translate(0)' : end, zIndex: 5 }
      ],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }
    );
  });

  const start = (e: ReactPointerEvent<HTMLElement>, p: Row) => {
    if (e.button !== 0 || lift || p.status !== 'active') return;
    const strip = e.currentTarget;
    const box = strip.getBoundingClientRect();
    const grab = { x: e.clientX - box.left, y: e.clientY - box.top };
    const first = { x: e.clientX, y: e.clientY };
    const touch = e.pointerType !== 'mouse';
    const ids = picked.has(p.id) ? [...picked] : [p.id];
    let now = first;
    let active = false;
    let over: string | null = null;
    let frame = 0;
    dragged.current = false;

    const place = () => {
      if (ghost.current) {
        ghost.current.style.left = `${now.x - grab.x}px`;
        ghost.current.style.top = `${now.y - grab.y}px`;
      }
      const column = [...(wall.current?.querySelectorAll<HTMLElement>('[data-stage]') ?? [])].find(
        (c) => {
          const r = c.getBoundingClientRect();
          return now.x >= r.left && now.x < r.right;
        }
      );
      const next = column?.dataset['stage'] ?? null;
      if (next !== over) {
        over = next;
        setDrag((d) => d && { ...d, over });
      }
    };
    const tick = () => {
      const area = wall.current?.getBoundingClientRect();
      if (area) {
        const edge = 56;
        const speed = (n: number) => Math.min(14, n / 4);
        const left = Math.max(area.left, 0) + edge - now.x;
        const right = now.x - (Math.min(area.right, innerWidth) - edge);
        if (left > 0) wall.current!.scrollLeft -= speed(left);
        else if (right > 0) wall.current!.scrollLeft += speed(right);
        if (now.y < edge) scrollBy(0, -speed(edge - now.y));
        else if (now.y > innerHeight - edge) scrollBy(0, speed(now.y - innerHeight + edge));
      }
      place();
      frame = requestAnimationFrame(tick);
    };
    const begin = () => {
      active = true;
      dragged.current = true;
      setDrag({ id: p.id, ids, over: p.stageId, width: box.width });
      frame = requestAnimationFrame(tick);
      if (touch) navigator.vibrate?.(10);
    };
    const hold = touch ? setTimeout(begin, 320) : undefined;
    const moved = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      now = { x: ev.clientX, y: ev.clientY };
      const far = Math.hypot(now.x - first.x, now.y - first.y);
      if (!active && !touch && far > 6) begin();
      // A finger that moves before the hold is over wants to scroll.
      if (!active && touch && far > 10) end();
    };
    const still = (ev: TouchEvent) => active && ev.preventDefault();
    const end = (drop = false) => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', moved);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('touchmove', still);
      removeEventListener('keydown', escape, true);
      if (!active) return;
      if (ghost.current) landing.current = { id: p.id, box: ghost.current.getBoundingClientRect() };
      setDrag(null);
      if (drop && over && (over !== p.stageId || ids.length > 1)) onMove(ids, over);
      setTimeout(() => (dragged.current = false), 0);
    };
    const up = (ev: PointerEvent) => ev.pointerId === e.pointerId && end(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === e.pointerId && end();
    const escape = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== 'Escape' || !active) return;
      ev.preventDefault();
      end();
      dragged.current = true;
    };
    addEventListener('pointermove', moved);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('touchmove', still, { passive: false });
    addEventListener('keydown', escape, true);
  };

  const keys = (e: KeyboardEvent, p: Row) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = { h: 'ArrowLeft', j: 'ArrowDown', k: 'ArrowUp', l: 'ArrowRight' }[e.key] ?? e.key;
    const at = columns.findIndex((c) => c.people.some((x) => x.id === p.id));
    const row = columns[at]?.people.findIndex((x) => x.id === p.id) ?? 0;
    const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
    if (lift) {
      if (step) {
        e.preventDefault();
        const next = columns[at + step];
        if (!next) return;
        setLift({ id: p.id, stageId: next.id });
        setSaid(`${p.name} over ${next.name}.`);
        focus(p.id);
      } else if (key === ' ' || key === 'Enter') {
        e.preventDefault();
        const to = lift.stageId;
        setLift(null);
        if (to !== p.stageId) onMove([p.id], to);
        setSaid(`${p.name} pinned to ${columns[at]!.name}.`);
        focus(p.id);
      } else if (key === 'Escape' || key === 'Tab') {
        if (key === 'Escape') e.preventDefault();
        setLift(null);
        setSaid(`${p.name} is back where they were.`);
        if (key === 'Escape') focus(p.id);
      }
      return;
    }
    if (step) {
      e.preventDefault();
      let to = at + step;
      while (columns[to] && !columns[to].people.length) to += step;
      const next = columns[to]?.people;
      focus(next?.[Math.min(row, next.length - 1)]?.id);
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      focus(columns[at]?.people[row + (key === 'ArrowDown' ? 1 : -1)]?.id);
    } else if (key === ' ') {
      e.preventDefault();
      setLift({ id: p.id, stageId: p.stageId });
      setSaid(`Picked up ${p.name}. Use the arrow keys, Space to pin, Escape to put back.`);
    } else if (key === 'a') {
      e.preventDefault();
      onAnswer(p);
    } else if (key === 'm') {
      e.preventDefault();
      onAskMove(picked.size ? [...picked] : [p.id]);
    } else if (key === 'x') {
      e.preventDefault();
      onPick([p.id], !picked.has(p.id));
    } else if (key === 'Enter' && choosing) {
      e.preventDefault();
      go(`/people/${p.candidateId}`);
    }
  };

  const held = drag ? people.find((p) => p.id === drag.id) : undefined;
  return (
    <>
      <p role='status' className='sr-only'>
        {said}
      </p>
      <div
        ref={wall}
        className='wall'
        data-settling={settling}
        style={{ '--stages': board.stages.length } as React.CSSProperties}
      >
        {columns.map((stage) => (
          <section key={stage.id} data-stage={stage.id} className='wall-column' aria-label={stage.name}>
            <h2 className='flex w-2/3 items-baseline justify-between gap-2 px-1.5 pb-2 text-2xl'>
              <span>{stage.name}</span>
              <span className='text-pencil tabular-nums'>{stage.people.length}</span>
            </h2>
            <ul className='wall-board' data-over={drag ? drag.over === stage.id : lift?.stageId === stage.id}>
              {stage.people.map((p) => (
                <li
                  key={p.id}
                  className='strip-slot'
                  style={drag?.ids.includes(p.id) ? { opacity: 0.35 } : undefined}
                >
                  {p.over && !lift ? (
                    <button
                      className='strip-answer'
                      tabIndex={p.id === tabStop ? 0 : -1}
                      onClick={() => onAnswer(p)}
                    >
                      Answer<span className='sr-only'> {p.name}</span>
                    </button>
                  ) : null}
                  <TeamLink
                    to={`/people/${p.candidateId}`}
                    className='strip touch-manipulation select-none [-webkit-touch-callout:none]'
                    draggable={false}
                    data-strip={p.id}
                    data-over={p.over}
                    data-picked={picked.has(p.id) || lift?.id === p.id}
                    tabIndex={p.id === tabStop ? 0 : -1}
                    aria-label={`${p.name}. ${waitingWords(p, p.interviewAt ? showDate(p.interviewAt, me.timezone) : undefined)}.${picked.has(p.id) ? ' Selected.' : ''}`}
                    style={{ '--slide': slideOf(p.days, board.answerDays) } as React.CSSProperties}
                    onPointerDown={(e: ReactPointerEvent<HTMLElement>) => start(e, p)}
                    onContextMenu={(e) => dragged.current && e.preventDefault()}
                    onFocus={() => setCurrent(p.id)}
                    onKeyDown={(e: KeyboardEvent) => keys(e, p)}
                    onClick={(e) => {
                      if (dragged.current) return e.preventDefault();
                      if (choosing) {
                        e.preventDefault();
                        onPick([p.id], !picked.has(p.id));
                      }
                    }}
                  >
                    <StripBody person={p} timezone={me.timezone} />
                  </TeamLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {drag && held ? (
        <div ref={ghost} className='strip strip-ghost m-0!' style={{ width: drag.width }}>
          <StripBody person={held} timezone={me.timezone} />
          {drag.ids.length > 1 ? (
            <span className='absolute -top-3 -right-3 bg-green px-2 py-0.5 font-bold text-wall'>
              {drag.ids.length}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function BoardPage({ jobId }: { jobId: string }) {
  const publicLink = usePublicLink();
  const go = useGo();
  const board = useOp('board.get', { jobId });
  const { get, set } = useAddress();
  const [picked, setPicked] = useState(() => new Set<string>());
  const [choosing, setChoosing] = useState(false);
  const [answering, setAnswering] = useState<Row | null>(null);
  const [asking, setAsking] = useState<string[] | null>(null);
  const data = board.data?.job.id === jobId ? board.data : undefined;
  useChanges(jobId, data?.cursor);
  const { move, clash, setClash } = useMove(data);
  const { run } = useRun();
  const filter = { q: get('q'), show: get('show'), from: get('from') };
  const ended = data?.job.status === 'filled' || data?.job.status === 'closed';
  const table = ended || get('view') === 'table' || filter.show === 'done';

  useEffect(() => {
    const press = (e: globalThis.KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[role=dialog]')) return;
      if (e.key === 't') set({ view: table ? undefined : 'table', show: filter.show === 'done' ? undefined : filter.show });
      if (e.key === 'Escape' && picked.size) setPicked(new Set());
      // From anywhere on the page, the arrows walk onto the board.
      if (/^Arrow|^[hjkl]$/.test(e.key) && document.activeElement === document.body) {
        const strip = document.querySelector<HTMLElement>('[data-strip][tabindex="0"]');
        if (strip) {
          e.preventDefault();
          strip.focus();
        }
      }
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  });

  const shown = useMemo(
    () => (data?.people ?? []).filter((p) => (filter.show === 'done' || table || p.status === 'active') && matches(p, filter)),
    [data, filter.q, filter.show, filter.from, table]
  );

  if (!data)
    return (
      <Page>
        {board.error ? <Broken error={board.error} retry={() => void board.refetch()} /> : <Loading />}
      </Page>
    );
  const { job, stages, people } = data;
  const active = people.filter((p) => p.status === 'active');
  const over = active.filter((p) => p.over).length;
  const link = publicLink(job);
  const filtered = Boolean(filter.q || filter.show || filter.from);
  const pick = (ids: string[], on: boolean) =>
    setPicked((now) => {
      const next = new Set(now);
      for (const id of ids) if (on) next.add(id);
        else next.delete(id);
      return next;
    });
  const moveIds = (ids: string[], stageId: string) => {
    const items = people
      .filter((p) => ids.includes(p.id) && p.status === 'active')
      .map(({ id, version }) => ({ id, version }));
    setPicked(new Set());
    setChoosing(false);
    void move(items, stageId);
  };
  const copy = async () => {
    const url = `${location.origin}${link}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('The link to this job is copied.');
    } catch {
      toast(url);
    }
  };

  return (
    <Page>
      <div className='flex flex-wrap items-end justify-between gap-x-10 gap-y-3'>
        <div>
          <h1 className='text-[clamp(3rem,5.4vw,5rem)]'>{job.title}</h1>
          <p className='mt-1 text-pencil'>
            {job.status === 'open' ? (
              <>
                {count(active.length, 'person', 'people')} on the board
                {over ? <>, <b className='text-red'>{over} waiting too long</b></> : null}
              </>
            ) : job.status === 'draft' ? (
              'Draft. Nobody outside your team can see this job.'
            ) : (
              `This job is ${job.status}. Everyone who applied has an answer.`
            )}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          {job.status === 'open' && link ? (
            <Button look='line' onClick={() => void copy()}>
              Copy the job’s link
            </Button>
          ) : null}
          <Menu
            label='This job'
            trigger={
              <Button look='line'>
                This job
                <svg width='10' height='7' aria-hidden='true'>
                  <path d='M1 1l4 4 4-4' fill='none' stroke='currentColor' strokeWidth='1.6' />
                </svg>
              </Button>
            }
          >
            <MenuItem onSelect={() => go(`/jobs/${job.id}/edit`)}>Change the job</MenuItem>
            {job.status !== 'draft' && link ? (
              <MenuItem asChild>
                <a href={link}>See the job page</a>
              </MenuItem>
            ) : null}
            {config.parts.csvExport ? (
              <MenuItem
                onSelect={async () => {
                  const out = await run('export.csv', { jobId: job.id });
                  if (out) download(out.name, 'text/csv;charset=utf-8', out.csv);
                }}
              >
                Export as CSV
              </MenuItem>
            ) : null}
            {job.status === 'open' ? (
              <>
                <MenuLine />
                <MenuItem onSelect={() => go(`/jobs/${job.id}/close`)}>Close this job</MenuItem>
              </>
            ) : null}
          </Menu>
        </div>
      </div>

      <div className='mt-6 mb-5 flex flex-wrap items-center gap-3'>
        <Input
          data-search
          type='search'
          aria-label='Search this board'
          placeholder='Name or words'
          value={filter.q}
          onChange={(e) => set({ q: e.target.value })}
          className='w-full py-2! sm:w-56'
        />
        <Select
          aria-label='Show'
          value={filter.show}
          onChange={(e) => set({ show: e.target.value })}
          className='w-auto min-w-0 grow basis-[42%] py-2! sm:grow-0 sm:basis-auto'
        >
          {shows.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          aria-label='Came from'
          value={filter.from}
          onChange={(e) => set({ from: e.target.value })}
          className='w-auto min-w-0 grow basis-[42%] py-2! sm:grow-0 sm:basis-auto'
        >
          <option value=''>From anywhere</option>
          {sourcesOf(people).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        {filtered ? (
          <Button look='text' onClick={() => set({ q: undefined, show: undefined, from: undefined })}>
            Clear
          </Button>
        ) : null}
        <div className='flex items-center gap-5 sm:ml-auto'>
          {!table && active.length ? (
            <Button
              look='text'
              aria-pressed={choosing}
              onClick={() => {
                setChoosing(!choosing);
                if (choosing) setPicked(new Set());
              }}
            >
              {choosing ? 'Stop selecting' : 'Select several'}
            </Button>
          ) : null}
          {ended ? null : <div role='group' aria-label='View' className='flex'>
            {(['Board', 'Table'] as const).map((v) => {
              const on = (v === 'Table') === table;
              return (
                <button
                  key={v}
                  aria-pressed={on}
                  onClick={() =>
                    set({ view: v === 'Table' ? 'table' : undefined, show: filter.show === 'done' ? undefined : filter.show })
                  }
                  className={cn(
                    'min-h-11 border-[1.5px] border-ink px-3.5 font-bold not-first:border-l-0',
                    on ? 'bg-ink text-wall' : 'hover:bg-board'
                  )}
                >
                  {v}
                </button>
              );
            })}
          </div>}
        </div>
      </div>

      {!people.length ? (
        <div className='mb-6 border-l-[6px] border-green py-1 pl-5'>
          <h2 className='text-4xl'>Nobody has applied yet.</h2>
          <p className='mt-1 text-pencil'>
            {job.status === 'open' ? (
              link ? (
                <>
                  Share <a href={link} className='text-ink'>the job’s page</a> where the right people
                  look. Every application lands here.
                </>
              ) : (
                'This job was written in the demo, so it has no public page. A real one would have it now.'
              )
            ) : (
              'Put the job online first. Every application lands here.'
            )}
          </p>
          {job.status === 'draft' ? (
            <Button asChild className='mt-4'>
              <TeamLink to={`/jobs/${job.id}/edit`}>Finish the job</TeamLink>
            </Button>
          ) : null}
        </div>
      ) : filtered && !shown.length ? (
        <Empty title='Nobody matches this.'>
          <p>Try fewer words, or clear the filters.</p>
        </Empty>
      ) : null}

      {table ? (
        shown.length ? (
          <PeopleTable people={shown} picked={picked} onPick={ended ? undefined : pick} onAnswer={setAnswering} />
        ) : null
      ) : filtered && !shown.length ? null : (
        <Wall
          key={job.id}
          board={data}
          people={shown}
          picked={picked}
          choosing={choosing}
          onPick={pick}
          onMove={moveIds}
          onAnswer={setAnswering}
          onAskMove={setAsking}
        />
      )}
      {!table && people.length > active.length ? (
        <p className='mt-2'>
          <button className='min-h-11 underline' onClick={() => set({ show: 'done' })}>
            {count(people.length - active.length, 'person has', 'people have')} a final answer
          </button>
        </p>
      ) : null}

      {picked.size ? (
        <div className='rise sticky bottom-4 z-30 mx-auto mt-6 flex w-fit max-w-full flex-wrap items-center gap-x-5 gap-y-2 bg-ink px-5 py-3 text-wall shadow-[0_8px_24px_rgb(21_22_19/0.3)]'>
          <b>{count(picked.size, 'person', 'people')} selected</b>
          <button className='min-h-9 font-bold underline focus-visible:outline-wall' onClick={() => setAsking([...picked])}>
            Move
          </button>
          <button className='min-h-9 underline focus-visible:outline-wall' onClick={() => setPicked(new Set())}>
            Clear
          </button>
        </div>
      ) : null}

      <Dialog
        open={Boolean(asking)}
        onClose={() => setAsking(null)}
        title={asking?.length === 1 ? `Move ${people.find((p) => p.id === asking[0])?.name ?? ''}` : `Move ${asking?.length ?? 0} people`}
        about='Only your team sees this. Nobody gets an email, and their days keep counting.'
      >
        <ul>
          {stages.map((s) => (
            <li key={s.id} className='border-t border-line'>
              <button
                className='poster min-h-12 w-full px-3 text-left text-2xl hover:bg-green hover:text-wall'
                onClick={() => {
                  const ids = asking!;
                  setAsking(null);
                  moveIds(ids, s.id);
                }}
              >
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
      <Clash
        clash={clash}
        stages={stages}
        onClose={() => setClash(null)}
        onMove={(list) => {
          const to = clash!.stageId;
          setClash(null);
          void move(list.map(({ id, version }) => ({ id, version })), to);
        }}
      />
      <NextStep person={answering} onClose={() => setAnswering(null)} />
      
    </Page>
  );
}
