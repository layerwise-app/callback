import { config } from '~/config';
import type { Ctx } from './context';
import { mayEmail } from './limits';
import { cleanLine, escapeHtml } from './text';

export type Letter = {
  to: string;
  subject: string;
  /** Paragraphs, separated by empty lines. */
  body: string;
  button?: { label: string; url: string };
  /** 1 line at the bottom that says why this email came. */
  why: string;
  from: string;
};

export type Delivery = 'sent' | 'failed' | 'limit' | 'demo';

export const deliveryNote: Record<Delivery, string> = {
  sent: 'Emailed',
  failed: 'Saved. The email didn’t go out, but it is on their private page.',
  limit: `Saved. Today’s ${config.limits.emailsPerDay} emails are used up, but it is on their private page.`,
  demo: 'Saved. The demo never sends email.'
};

export function renderLetter(letter: Letter) {
  const { colors } = config;
  const paragraphs = letter.body.split(/\n{2,}/);
  const text = [
    letter.body,
    letter.button ? `${letter.button.label}:\n${letter.button.url}` : '',
    `--\n${letter.why}`
  ]
    .filter(Boolean)
    .join('\n\n');
  const p = `margin:0 0 16px;font-size:17px;line-height:1.55;color:${colors.ink}`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:${colors.wall};font-family:'Helvetica Neue',Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="border-top:6px solid ${colors.green};padding:20px 0 24px;font-family:Impact,'Arial Narrow',sans-serif;font-size:26px;line-height:1.1;color:${colors.green}">${escapeHtml(letter.from)}</td></tr><tr><td>${paragraphs
    .map((part) => `<p style="${p}">${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
    .join('')}${
    letter.button
      ? `<p style="margin:28px 0"><a href="${escapeHtml(letter.button.url)}" style="display:inline-block;background:${colors.green};color:${colors.wall};padding:14px 22px;font-size:17px;font-weight:bold;text-decoration:none">${escapeHtml(letter.button.label)}</a></p>`
      : ''
  }<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid ${colors.line};font-size:14px;line-height:1.5;color:${colors.pencil}">${escapeHtml(letter.why)}</p></td></tr></table></td></tr></table></body></html>`;
  return { text, html };
}

/** Never throws: the action that caused the email is already saved. */
export async function send(ctx: Ctx, letter: Letter): Promise<Delivery> {
  if (ctx.demo) return 'demo';
  try {
    if (!(await mayEmail(ctx))) return 'limit';
    const ok = await ctx.post({
      to: letter.to,
      subject: cleanLine(letter.subject, 200),
      ...renderLetter(letter)
    });
    return ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
