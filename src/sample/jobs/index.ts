import type { SampleJob } from '../types';
import { bookkeeper } from './bookkeeper';
import { customerSupportLead } from './customer-support-lead';
import { shopCarpenter } from './shop-carpenter';
import { varnishFinisher } from './varnish-finisher';
import { webDeveloper } from './web-developer';

/** The order on the careers page. */
export const jobs: SampleJob[] = [
  shopCarpenter,
  customerSupportLead,
  bookkeeper,
  webDeveloper,
  varnishFinisher
];
