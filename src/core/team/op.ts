import { z } from 'zod';
import { AppError, forbidden, type TeamCtx } from '../context';

export type Needs = 'owner' | 'manage' | 'any';

export type Op<I extends z.ZodType, O> = {
  /** owner: only owners. manage: owners and hiring managers. any: everyone. */
  needs: Needs;
  input: I;
  run: (ctx: TeamCtx, input: z.output<I>) => Promise<O>;
};

export const op = <I extends z.ZodType, O>(
  needs: Needs,
  input: I,
  run: (ctx: TeamCtx, input: z.output<I>) => Promise<O>
): Op<I, O> => ({ needs, input, run });

export const none = z.object({}).optional();
export const uid = z.string().min(1).max(64);

/** Runs 1 action after the checks that every action shares. */
export async function runOp<I extends z.ZodType, O>(
  action: Op<I, O>,
  ctx: TeamCtx,
  input: unknown
): Promise<O> {
  if (ctx.me.removedAt !== null || ctx.me.companyId !== ctx.company.id) throw forbidden();
  if (action.needs === 'owner' && ctx.me.role !== 'owner') throw forbidden();
  if (action.needs === 'manage' && ctx.me.role === 'interviewer') throw forbidden();
  const parsed = action.input.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    // Only the messages written here are shown; zod's own would quote input.
    throw new AppError(
      'invalid',
      issue?.code === 'custom' || issue?.message.endsWith('.')
        ? issue.message
        : `Please check this: ${issue?.path.join(', ') || 'the form'}.`
    );
  }
  return action.run(ctx, parsed.data);
}
