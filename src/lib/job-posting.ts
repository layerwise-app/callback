import type { PublicJob } from '~/core/public';
import { DAY } from '~/core/context';
import { escapeHtml } from '~/core/text';
import { siteUrl } from './site';

const html = (text: string) =>
  text
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** schema.org data that says exactly what the page says, and nothing more. */
export function jobPosting(job: PublicJob, path: string) {
  const address = {
    '@type': 'PostalAddress',
    ...(job.city ? { addressLocality: job.city } : {}),
    ...(job.region ? { addressRegion: job.region } : {}),
    addressCountry: job.country
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: `${html(job.summary)}<h3>The work</h3>${html(job.work)}<h3>Your first month</h3>${html(job.firstMonth)}${job.looking ? `<h3>Who we’re looking for</h3>${html(job.looking)}` : ''}<p>${escapeHtml(job.hours)}</p>`,
    datePosted: new Date(Math.floor(job.publishedAt / DAY) * DAY).toISOString().slice(0, 10),
    employmentType: job.employment,
    directApply: true,
    url: siteUrl(path),
    hiringOrganization: {
      '@type': 'Organization',
      name: job.companyName,
      sameAs: siteUrl(`/careers/${job.companySlug}`)
    },
    ...(job.workplace === 'remote'
      ? {
          jobLocationType: 'TELECOMMUTE',
          applicantLocationRequirements: { '@type': 'Country', name: job.country === 'US' ? 'USA' : job.country }
        }
      : { jobLocation: { '@type': 'Place', address } }),
    ...(job.payFrom !== null
      ? {
          baseSalary: {
            '@type': 'MonetaryAmount',
            currency: 'USD',
            value: {
              '@type': 'QuantitativeValue',
              minValue: job.payFrom,
              maxValue: job.payTo ?? job.payFrom,
              unitText: job.payUnit
            }
          }
        }
      : {})
  };
}
