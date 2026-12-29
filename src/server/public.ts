import {
  askForOtherTimes,
  careersPage,
  chooseTime,
  jobPage,
  showCompany,
  showJob,
  withdraw
} from '~/core/public';
import { notFound } from '~/core/context';
import type { CandidateAction } from '~/lib/public.functions';
import { buildJobs } from '~/sample/build';
import { company as sample } from '~/sample/company';
import { serverCtx } from './context';

const text = (value: unknown, max = 100) =>
  typeof value === 'string' ? value.slice(0, max) : '';

/** The sample company is read from its files, never from the database. */
export function samplePage(jobSlug?: string) {
  const { company, jobs, stages, questions } = buildJobs(Date.now());
  if (jobSlug === undefined) return { company: showCompany(company, jobs), job: null };
  const job = jobs.find((j) => j.slug === jobSlug);
  if (!job) throw notFound('job');
  return {
    company: showCompany(company, jobs),
    job: showJob(
      company,
      job,
      stages.filter((s) => s.jobId === job.id),
      questions.filter((q) => q.jobId === job.id)
    )
  };
}

export const loadCompany = (slug: string) =>
  slug === sample.slug
    ? Promise.resolve(samplePage().company)
    : careersPage(serverCtx(), slug);

export const loadJob = async (slug: string, jobSlug: string) =>
  slug === sample.slug ? samplePage(jobSlug).job! : jobPage(serverCtx(), slug, jobSlug);

export const runCandidateAction = async (token: string, action: CandidateAction) => {
  const ctx = serverCtx();
  if (action.do === 'choose')
    await chooseTime(ctx, token, text(action.interviewId), Number(action.startsAt));
  else if (action.do === 'other') await askForOtherTimes(ctx, token, text(action.interviewId));
  else if (action.do === 'withdraw') await withdraw(ctx, token, text(action.applicationId));
  return { done: true };
};
