import { expect, it } from 'vitest';
import type { PublicJob } from '~/core/public';
import { jobPosting } from '~/lib/job-posting';
import { site } from '~/lib/site';
import { seo } from '~/utils/seo';

site.url = 'https://callback.test';

const job = {
  title: '</script><script>alert(1)</script>',
  summary: '<img src=x onerror=alert(2)>',
  work: 'Real work & <b>bold</b> claims',
  firstMonth: 'You learn.',
  looking: '',
  hours: '9 to 5',
  city: 'Duluth',
  region: 'Minnesota',
  country: 'US',
  workplace: 'site',
  employment: 'FULL_TIME',
  payFrom: 26,
  payTo: 34,
  payUnit: 'HOUR',
  publishedAt: Date.UTC(2026, 4, 12),
  companyName: 'Osgood & Pine',
  companySlug: 'osgood-and-pine'
} as unknown as PublicJob;

it('job data can’t close its script tag or carry markup into the page', () => {
  const [script] = seo({ title: 'A job', jsonLd: jobPosting(job, '/careers/a/b') as never }).scripts;
  expect(script!.children).not.toContain('<');
  const data = JSON.parse(script!.children) as { description: string; baseSalary: object };
  expect(data.description).not.toMatch(/<(img|b|script)\b/);
  expect(data.baseSalary).toMatchObject({ value: { minValue: 26, maxValue: 34, unitText: 'HOUR' } });
});

it('leaves pay out when there is none, instead of making something up', () => {
  expect(jobPosting({ ...job, payFrom: null }, '/x')).not.toHaveProperty('baseSalary');
});
