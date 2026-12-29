import type { Ctx } from './context';

const base = (ctx: Ctx) => (ctx.demo ? '/demo' : '/dashboard');

/** Where things are, for emails and for copying. */
export const links = {
  candidate: (ctx: Ctx, token: string) =>
    `${ctx.origin}${ctx.demo ? '/demo' : ''}/candidate/${token}`,
  calendar: (ctx: Ctx, token: string, interviewId: string) =>
    `${ctx.origin}/candidate/${token}/calendar/${interviewId}`,
  teamCalendar: (ctx: Ctx, interviewId: string) =>
    `${ctx.origin}/dashboard/calendar/${interviewId}`,
  person: (ctx: Ctx, candidateId: string) =>
    `${ctx.origin}${base(ctx)}/people/${candidateId}`,
  invitation: (ctx: Ctx, token: string) => `${ctx.origin}/join/${token}`
};
