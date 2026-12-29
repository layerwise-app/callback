import { createServerFn } from '@tanstack/react-start';
import { setResponseHeaders, setResponseStatus } from '@tanstack/react-start/server';
import { candidatePage } from '~/core/public';
import { reply, serverCtx, statusOf, type Reply } from '~/server/context';
import { loadCompany, loadJob, runCandidateAction } from '~/server/public';

const text = (value: unknown, max = 100) =>
  typeof value === 'string' ? value.slice(0, max) : '';

const withStatus = <T>(result: Reply<T>) => {
  if (!result.ok) setResponseStatus(statusOf(result.code));
  return result;
};

export const getCareers = createServerFn({ method: 'GET' })
  .validator((data: { company: string }) => ({ company: text(data?.company) }))
  .handler(async ({ data }) => withStatus(await reply(() => loadCompany(data.company))));

export const getJobPage = createServerFn({ method: 'GET' })
  .validator((data: { company: string; job: string }) => ({
    company: text(data?.company),
    job: text(data?.job)
  }))
  .handler(async ({ data }) => withStatus(await reply(() => loadJob(data.company, data.job))));

const privately = () =>
  setResponseHeaders(
    new Headers({
      'cache-control': 'private, no-store',
      'referrer-policy': 'no-referrer',
      'x-robots-tag': 'noindex, nofollow'
    })
  );

export const getCandidatePage = createServerFn({ method: 'GET' })
  .validator((data: { token: string }) => ({ token: text(data?.token, 64) }))
  .handler(async ({ data }) => {
    privately();
    return withStatus(await reply(() => candidatePage(serverCtx(), data.token)));
  });

export type CandidateAction =
  | { do: 'choose'; interviewId: string; startsAt: number }
  | { do: 'other'; interviewId: string }
  | { do: 'withdraw'; applicationId: string };

export const candidateAction = createServerFn({ method: 'POST' })
  .validator((data: { token: string; action: CandidateAction }) => ({
    token: text(data?.token, 64),
    action: data?.action
  }))
  .handler(async ({ data }) => {
    privately();
    return reply(() => runCandidateAction(data.token, data.action));
  });
