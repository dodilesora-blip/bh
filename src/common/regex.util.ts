/**
 * User text used inside a MongoDB regex must be escaped: otherwise "(" crashes the
 * query with a 500, and a pattern like "(a+)+$" can keep the database busy.
 * Also capped, so a huge search string can't be sent either.
 */
export const escapeRegex = (v: unknown, max = 100): string =>
  String(v ?? '').slice(0, max).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ACCENTS: Record<string, string> = { a: 'aàâä', c: 'cç', e: 'eéèêë', i: 'iîï', o: 'oôö', u: 'uùûü' };

/**
 * A city as people type it. Older listings are stored "Yaoundé", newer ones "yaoundé", and many
 * search "Yaounde": all three are the same place.
 */
export function cityRegex(city: string): RegExp {
  const plain = String(city).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return new RegExp(`^\\s*${escapeRegex(plain).replace(/[aceiou]/g, (c) => `[${ACCENTS[c]}]`)}\\s*$`, 'i');
}
