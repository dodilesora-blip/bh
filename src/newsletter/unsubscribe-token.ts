// The unsubscribe link in newsletter emails carries a token signed for that email address,
// so nobody can unsubscribe someone else by typing their address.
import * as crypto from 'crypto';

function secret(): string {
  return process.env.NEWSLETTER_SECRET || process.env.JWT_SECRET || '';
}

type Purpose = 'unsubscribe' | 'confirm';

function sign(purpose: Purpose, email: string): string {
  return crypto
    .createHmac('sha256', secret())
    .update(`${purpose}:${String(email).trim().toLowerCase()}`)
    .digest('hex');
}

function isValid(purpose: Purpose, email: unknown, token: unknown): boolean {
  if (!secret() || typeof email !== 'string' || typeof token !== 'string')
    return false;
  const a = Buffer.from(sign(purpose, email));
  const b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const unsubscribeToken = (email: string) => sign('unsubscribe', email);
export const isValidUnsubscribeToken = (email: string, token: string) =>
  isValid('unsubscribe', email, token);

/** Proves that whoever subscribes can read that inbox */
export const confirmToken = (email: string) => sign('confirm', email);
export const isValidConfirmToken = (email: string, token: string) =>
  isValid('confirm', email, token);
