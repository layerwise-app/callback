import { config } from '~/config';
import type { JobInput } from './team/jobs';

const { limits } = config;

type Ready = Omit<JobInput, 'id'>;

/** What still stands between a draft and the careers page, in words. */
export function missing(job: Ready): string[] {
  const out: string[] = [];
  if (!job.summary) out.push('Write 1 or 2 sentences that sum up the job.');
  if (!job.work) out.push('Describe the work.');
  if (!job.firstMonth) out.push('Say what the first month looks like.');
  if (!job.hours) out.push('Say which hours the job has.');
  if (job.workplace !== 'remote' && !job.city) out.push('Say where the work happens.');
  if (job.payFrom === null && !job.noPayReason)
    out.push('Add a pay range, or write why there isn’t one. Candidates will read it.');
  if (job.payFrom !== null && job.payTo !== null && job.payTo < job.payFrom)
    out.push('The pay range ends below where it starts.');
  for (const stage of job.stages)
    if (
      (stage.kind === 'review' || stage.kind === 'interview') &&
      stage.criteria.filter((c) => c.label).length < limits.criteriaMin
    )
      out.push(
        `List ${limits.criteriaMin} to ${limits.criteriaMax} things to judge at “${stage.name}”.`
      );
  for (const stage of job.stages)
    if (stage.kind !== 'new' && !stage.length)
      out.push(`Say how long “${stage.name}” takes.`);
  return out;
}
