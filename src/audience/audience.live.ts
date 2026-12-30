/**
 * Who is on HoroHouse right now, and what each person did lately. No database here: see
 * audience.service.ts. Movements and internet addresses are kept 30 days, then removed.
 */
import { word } from './audience.rules';

export const KEEP_DAYS = 30;
/** Phones and browsers say "still here" every minute */
export const HERE_MS = 150_000;

/**
 * A page without anything private in it: no question mark part, no ids, no invitation or reset
 * codes. "/fr/trips/66f0…" → "/trips/:id", "(tabs)/index" → "/"
 */
export function cleanPage(v: unknown): string {
  const path = (word(v, 200) ?? '').split(/[?#]/)[0].replace(/^\/?(en|fr|ar)(?=\/|$)/, '');
  const parts = path.split('/').filter((p) => p && p !== 'index' && !/^\(.*\)$/.test(p)).slice(0, 5).map((p, i, all) =>
    /^\[.*\]$/.test(p) || p === ':id' || (p.length >= 8 && /\d/.test(p)) || p.length > 40 || !/^[\w-]+$/.test(p) || /^(shared|reset-password|invite|verify)$/.test(all[i - 1] ?? '') ? ':id' : p.toLowerCase());
  return `/${parts.join('/')}`;
}

/** The address as people write it, or nothing for one that only exists inside a network */
export function cleanIp(v: unknown): string | undefined {
  const ip = String(v ?? '').trim().replace(/^::ffff:/i, '');
  if (!/^[0-9a-f.:]{3,45}$/i.test(ip) || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip) || /^(::1$|f[cd]|fe80)/i.test(ip)) return undefined;
  return ip;
}

export interface Seen {
  visitorId: string; userId?: unknown; device?: string; lang?: string; country?: string; city?: string; area?: string;
  lat?: number; lng?: number; precise?: boolean; page?: string; propertyId?: unknown; ip?: string; since?: Date; at: Date;
}

/**
 * One line per person: a signed-in account on a phone and a computer is one person, shown where
 * they were last. Visitors counted by an older app have no page or address, but still appear.
 */
export function onePerPerson(live: Seen[], counted: Seen[], out: Set<string>): Seen[] {
  const known = new Set(live.map((x) => x.visitorId));
  const by = new Map<string, Seen>();
  for (const x of [...live, ...counted.filter((c) => !known.has(c.visitorId))].sort((a, b) => +b.at - +a.at)) {
    const who = x.userId ? String(x.userId) : x.visitorId;
    if (!out.has(who) && !by.has(who)) by.set(who, x);
  }
  return [...by.values()];
}
