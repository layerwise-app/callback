import type { z } from 'zod';
import type { TeamCtx } from '../context';
import { AppError } from '../context';
import { companyOps } from './company';
import { interviewOps } from './interviews';
import { jobOps } from './jobs';
import { runOp, type Op } from './op';
import { peopleOps } from './people';

/** Every action of the team side. The server and /demo run the same ones. */
export const teamOps = { ...companyOps, ...jobOps, ...peopleOps, ...interviewOps };

export type TeamOps = typeof teamOps;
export type OpName = keyof TeamOps;
export type Input<K extends OpName> = z.input<TeamOps[K]['input']>;
export type Output<K extends OpName> = Awaited<ReturnType<TeamOps[K]['run']>>;

export function runTeamOp<K extends OpName>(
  ctx: TeamCtx,
  name: K,
  input: unknown
): Promise<Output<K>> {
  if (!Object.hasOwn(teamOps, name)) throw new AppError('not_found', 'Unknown action.');
  return runOp(teamOps[name] as unknown as Op<z.ZodType, Output<K>>, ctx, input);
}
