import { DAY, HOUR, MINUTE } from './context';

const formats = new Map<string, Intl.DateTimeFormat>();
function format(timezone: string, options: Intl.DateTimeFormatOptions) {
  const key = timezone + JSON.stringify(options);
  let found = formats.get(key);
  if (!found) {
    found = new Intl.DateTimeFormat('en-US', { ...options, timeZone: timezone });
    formats.set(key, found);
  }
  return found;
}

export function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export type Local = {
  year: number;
  month: number;
  day: number;
  /** Minutes since midnight on that person's clock. */
  minutes: number;
  /** 0 is Sunday. */
  weekday: number;
};

/** What the clock on the wall says in a time zone. */
export function local(at: number, timezone: string): Local {
  const parts: Record<string, number> = {};
  for (const { type, value } of format(timezone, {
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric'
  }).formatToParts(at))
    if (type !== 'literal') parts[type] = Number(value);
  const { year, month, day, hour, minute } = parts as Record<
    'year' | 'month' | 'day' | 'hour' | 'minute',
    number
  >;
  return {
    year,
    month,
    day,
    minutes: hour * 60 + minute,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  };
}

/**
 * The moment a wall clock shows a time. Empty when that time doesn't exist,
 * such as 2:30 AM on the night the clocks go forward.
 */
export function fromLocal(
  year: number,
  month: number,
  day: number,
  minutes: number,
  timezone: string
): number | null {
  const wanted = Date.UTC(year, month - 1, day, 0, minutes);
  const offset = (at: number) => {
    const l = local(at, timezone);
    return (
      Date.UTC(l.year, l.month - 1, l.day, 0, l.minutes) -
      Math.floor(at / MINUTE) * MINUTE
    );
  };
  for (const guess of [
    wanted - offset(wanted - 12 * HOUR),
    wanted - offset(wanted + 12 * HOUR)
  ])
    if (guess + offset(guess) === wanted) return guess;
  return null;
}

export type Busy = { from: number; to: number };
export type Person = {
  id: string;
  timezone: string;
  workFrom: number;
  workTo: number;
  busy: Busy[];
};

export const overlaps = (a: Busy, b: Busy) => a.from < b.to && b.from < a.to;

/** Whether a time is on a weekday, inside working hours, and not taken. */
export function isFree(person: Person, slot: Busy): boolean {
  const start = local(slot.from, person.timezone);
  const length = (slot.to - slot.from) / MINUTE;
  return (
    start.weekday >= 1 &&
    start.weekday <= 5 &&
    start.minutes >= person.workFrom &&
    start.minutes + length <= person.workTo &&
    !person.busy.some((busy) => overlaps(busy, slot))
  );
}

/** Times that suit every interviewer, each on their own clock. */
export function suggestTimes(options: {
  people: Person[];
  minutes: number;
  /** The first day that may be suggested starts after this moment. */
  after: number;
  timezone: string;
  days?: number;
  perDay?: number;
}): number[] {
  const { people, minutes, after, timezone, days = 8, perDay = 4 } = options;
  const found: number[] = [];
  let used = 0;
  const today = local(after, timezone);
  for (let ahead = 1; ahead <= 30 && used < days; ahead++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
    const free: number[] = [];
    for (let at = 6 * 60; at <= 21 * 60; at += 30) {
      const from = fromLocal(
        date.getUTCFullYear(),
        date.getUTCMonth() + 1,
        date.getUTCDate(),
        at,
        timezone
      );
      if (from === null) continue;
      const slot = { from, to: from + minutes * MINUTE };
      if (people.every((person) => isFree(person, slot))) free.push(from);
    }
    if (!free.length) continue;
    used++;
    // Spread the suggestions over the day instead of offering 9:00, 9:30, 10:00.
    const step = Math.max(1, free.length / perDay);
    for (let i = 0; i < Math.min(perDay, free.length); i++)
      found.push(free[Math.floor(i * step)]!);
  }
  return [...new Set(found)];
}

/** Whole days someone has waited. Empty while nobody owes them anything. */
export const daysWaited = (since: number | null, now: number) =>
  since === null || since > now ? null : Math.floor((now - since) / DAY);

export const showDate = (at: number, timezone: string) =>
  format(timezone, { month: 'long', day: 'numeric', year: 'numeric' }).format(at);
export const showDay = (at: number, timezone: string) =>
  format(timezone, { weekday: 'long', month: 'long', day: 'numeric' }).format(at);
export const showTime = (at: number, timezone: string) =>
  format(timezone, { hour: 'numeric', minute: '2-digit' }).format(at);
export const showZone = (at: number, timezone: string) =>
  format(timezone, { hour: 'numeric', timeZoneName: 'long' })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value ?? timezone;
export const showWhen = (at: number, timezone: string) =>
  `${showDay(at, timezone)}, ${showTime(at, timezone)}`;
