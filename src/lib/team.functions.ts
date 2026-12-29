import { createServerFn } from '@tanstack/react-start';
import { runTeamOp, type OpName } from '~/core/team';
import { acceptInvitation, createCompany, readInvitation } from '~/core/public';
import { AppError } from '~/core/context';
import { isTimezone } from '~/core/time';
import { config } from '~/config';
import { company as sample } from '~/sample/company';
import { reply, serverCtx, signedIn, teamCtx } from '~/server/context';

/**
 * The 1 door to the team side. Every call looks up the person, the company,
 * and the role again, and then runs an action from src/core/team.
 */
export const callTeam = createServerFn({ method: 'POST' })
  .validator((data: { op: string; input?: string }) => {
    if (typeof data?.op !== 'string' || (data.input !== undefined && typeof data.input !== 'string'))
      throw new Error('Bad request');
    return data;
  })
  .handler(({ data }) =>
    reply(async () => {
      const ctx = await teamCtx();
      const input = data.input === undefined ? undefined : JSON.parse(data.input);
      return JSON.stringify(await runTeamOp(ctx, data.op as OpName, input));
    })
  );

export const teamStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await signedIn();
  if (!user) return { state: 'signed_out' as const };
  const found = await reply(teamCtx);
  return { state: found.ok ? ('ready' as const) : ('no_company' as const) };
});

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : '';

export const startCompany = createServerFn({ method: 'POST' })
  .validator((data: { name: string; timezone: string }) => ({
    name: text(data?.name, 200),
    timezone: text(data?.timezone, 64)
  }))
  .handler(({ data }) =>
    reply(async () => {
      const user = await signedIn();
      if (!user) throw new AppError('signed_out', 'Please sign in first.');
      return createCompany(
        serverCtx(),
        user,
        {
          name: data.name,
          timezone: isTimezone(data.timezone) ? data.timezone : config.defaults.timezone
        },
        [sample.slug]
      );
    })
  );

const token = (data: { token: string }) => ({ token: text(data?.token, 64) });

export const lookAtInvitation = createServerFn({ method: 'GET' })
  .validator(token)
  .handler(async ({ data }) => ({
    invitation: await reply(() => readInvitation(serverCtx(), data.token)),
    user: await signedIn().then((u) => (u ? { email: u.email } : null))
  }));

export const joinTeam = createServerFn({ method: 'POST' })
  .validator(token)
  .handler(({ data }) =>
    reply(async () => {
      const user = await signedIn();
      if (!user) throw new AppError('signed_out', 'Please sign in first.');
      return acceptInvitation(serverCtx(), data.token, user);
    })
  );
