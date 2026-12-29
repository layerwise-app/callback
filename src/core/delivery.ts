import { config } from '~/config';
import type { Delivery } from './mail';

/** What the page says after something was saved and an email was tried. */
export const deliveryNote: Record<Delivery, string> = {
  sent: 'The email is on its way.',
  failed: 'Saved. The email didn’t go out, but it is on their private page.',
  limit: `Saved. Today’s ${config.limits.emailsPerDay} emails are used up, but it is on their private page.`,
  demo: 'Saved. The demo never sends email.'
};
