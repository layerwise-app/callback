import type { SampleCandidate } from '../types';
import { bookkeepers } from './bookkeeper';
import { supporters } from './customer-support-lead';
import { carpenters } from './shop-carpenter';
import { finishers } from './varnish-finisher';
import { developers } from './web-developer';

/** Candidates by the key of the job they applied for. */
export const candidates: Record<string, SampleCandidate[]> = {
  'shop-carpenter': carpenters,
  'customer-support-lead': supporters,
  bookkeeper: bookkeepers,
  'web-developer': developers,
  'varnish-finisher': finishers
};
