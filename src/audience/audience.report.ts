import { Action, Channel, Device, placeKey, Service } from './audience.rules';

/** One thing a person did. `who` is the account, or the visitor when signed out. */
export interface Act {
  who: string; at: number; action: Action;
  property?: string; services: Service[]; place?: string;
  device?: Device; country?: string; city?: string;
  /** Bookings only: not cancelled, refused or missed */
  kept?: boolean;
}
export interface Person {
  signedIn: boolean; kind?: string; lang?: string; channel?: Channel; campaign?: string;
  device?: Device; country?: string; city?: string; area?: string; lat?: number; lng?: number;
  /** The country is only that of their phone number */
  byPhone?: boolean;
}
export interface Filters {
  from: number; to: number;
  /** When visitors without an account began to be counted */
  started?: number;
  country?: string; city?: string; device?: Device; service?: Service;
}
export interface Count { key: string; n: number }

export const DAY = 86_400_000;
/** Cameroon is one hour ahead of UTC all year */
const ZONE = 3_600_000;
export const dayOf = (at: number) => new Date(at + ZONE).toISOString().slice(0, 10);
/** Midnight in Cameroon that starts this day */
export const startOf = (day: string) => Date.parse(`${day}T00:00:00Z`) - ZONE;

/** Below this many people a percentage says nothing */
export const ENOUGH = 10;

/** The same listing opened again within half an hour is one visit; also the same act saved twice */
export function tidy(acts: Act[]): Act[] {
  const last = new Map<string, number>();
  return [...acts].sort((a, b) => a.at - b.at).filter((a) => {
    if (a.action !== 'view' && a.action !== 'search') return true;
    const key = `${a.who}|${a.action}|${a.property ?? ''}`;
    const before = last.get(key);
    if (before !== undefined && a.at - before < (a.action === 'view' ? 30 * 60_000 : 60_000)) return false;
    last.set(key, a.at);
    return true;
  });
}

const people = (acts: Act[]) => new Set(acts.map((a) => a.who));
const top = (m: Map<string, Set<string>>): Count[] => [...m].map(([key, s]) => ({ key, n: s.size })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
const add = (m: Map<string, Set<string>>, key: string, who: string) => { const s = m.get(key); if (s) s.add(who); else m.set(key, new Set([who])); };

/** The step that keeps the chart readable */
export const stepOf = (days: number): 'day' | 'week' | 'month' => (days <= 31 ? 'day' : days <= 190 ? 'week' : 'month');
function bucketOf(day: string, step: 'day' | 'week' | 'month') {
  if (step === 'day') return day;
  if (step === 'month') return `${day.slice(0, 7)}-01`;
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // Monday
  return d.toISOString().slice(0, 10);
}

/**
 * `all` holds the period, the one before it, and at least the 60 days before `to` (for the
 * day/week/month figures). `first` is when each person was first active, ever.
 */
export function buildReport(all: Act[], who: Map<string, Person>, first: Map<string, number>, f: Filters) {
  const of = (w: string) => who.get(w);
  const where = (a: Act) => ({ country: a.country ?? of(a.who)?.country, city: a.city ?? of(a.who)?.city, device: a.device ?? of(a.who)?.device });
  const wantCity = placeKey(f.city);
  const fits = (a: Act) => {
    const w = where(a);
    return (!f.country || (f.country === 'abroad' ? !!w.country && w.country !== 'CM' : w.country === f.country))
      && (!wantCity || placeKey(w.city) === wantCity) && (!f.device || w.device === f.device) && (!f.service || a.services.includes(f.service));
  };
  const acts = tidy(all).filter(fits);
  const span = f.to - f.from;
  const now = acts.filter((a) => a.at >= f.from && a.at < f.to);
  const before = acts.filter((a) => a.at >= f.from - span && a.at < f.from);

  const sums = (list: Act[], from: number, to: number) => {
    const active = people(list);
    const isNew = (w: string) => { const t = first.get(w); return t !== undefined && t >= from && t < to; };
    const fresh = [...active].filter(isNew).length;
    const books = list.filter((a) => a.action === 'booking');
    return {
      active: active.size, fresh, returning: active.size - fresh,
      searched: people(list.filter((a) => a.action === 'search')).size, viewed: people(list.filter((a) => a.action === 'view')).size,
      messaged: people(list.filter((a) => a.action === 'message')).size, contacted: people(list.filter((a) => a.action === 'contact')).size,
      booked: people(books).size, bookings: books.length, bookingsKept: books.filter((a) => a.kept).length,
    };
  };

  // Visitors without an account weren't counted before `started`. A comparison that reaches back
  // past it looks only at accounts, or their arrival would pass for growth.
  const members = acts.filter((a) => of(a.who)?.signedIn);
  const fair = f.started === undefined || f.started <= f.from - span;
  const inside = (list: Act[]) => (fair ? list : list.filter((a) => of(a.who)?.signedIn));

  // Active per day, week and month, at the end of the period and one step earlier
  const lately = (days: number) => {
    const n = (to: number, list = acts) => people(list.filter((a) => a.at >= to - days * DAY && a.at < to)).size;
    // Compared like with like, as below
    const fair = f.started === undefined || f.started <= f.to - 2 * days * DAY;
    return { now: n(f.to), like: fair ? n(f.to) : n(f.to, members), before: fair ? n(f.to - days * DAY) : n(f.to - days * DAY, members) };
  };

  const step = stepOf(Math.round(span / DAY));
  const buckets = new Map<string, Act[]>();
  for (let t = f.from; t < f.to; t += DAY) { const k = bucketOf(dayOf(t), step); if (!buckets.has(k)) buckets.set(k, []); }
  now.forEach((a) => buckets.get(bucketOf(dayOf(a.at), step))?.push(a));
  const series = [...buckets].map(([day, list]) => {
    const on = people(list);
    const fresh = [...on].filter((w) => { const t = first.get(w); return t !== undefined && bucketOf(dayOf(t), step) === day; }).length;
    return { day, active: on.size, fresh, returning: on.size - fresh };
  });

  const countries = new Map<string, Set<string>>(); const cities = new Map<string, Set<string>>(); const areas = new Map<string, Set<string>>();
  const devices = new Map<string, Set<string>>(); const services = new Map<string, Set<string>>(); const places = new Map<string, Set<string>>(); const placeName = new Map<string, string>();
  const spot = new Map<string, { name: string; country?: string; city?: string; lat: number; lng: number; k: number }>();
  const listings = new Map<string, { n: number; who: Set<string> }>();
  const hours = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => new Set<string>())); // Monday first
  for (const a of now) {
    const w = where(a); const p = of(a.who);
    if (w.country) add(countries, w.country, a.who);
    const pin = (key: string, name: string, extra: object) => {
      const s = spot.get(key) ?? { name, lat: 0, lng: 0, k: 0, ...extra };
      if (p?.lat !== undefined && p?.lng !== undefined) { s.lat += p.lat; s.lng += p.lng; s.k += 1; }
      spot.set(key, s);
    };
    // The position is the person's latest: only used for the city they are in now
    if (w.city) { const k = `${w.country ?? ''}|${placeKey(w.city)}`; add(cities, k, a.who); if (placeKey(p?.city) === placeKey(w.city)) pin(`c${k}`, w.city, { country: w.country }); else if (!spot.has(`c${k}`)) spot.set(`c${k}`, { name: w.city, country: w.country, lat: 0, lng: 0, k: 0 }); }
    if (p?.area) { const k = `${placeKey(p.city)}|${placeKey(p.area)}`; add(areas, k, a.who); pin(`a${k}`, p.area, { city: p.city, country: p.country }); }
    if (w.device) add(devices, w.device, a.who);
    a.services.forEach((s) => add(services, s, a.who));
    if (a.action === 'search' && a.place) { const k = placeKey(a.place); add(places, k, a.who); if (!placeName.has(k)) placeName.set(k, a.place); }
    if (a.action === 'view' && a.property) { const l = listings.get(a.property) ?? { n: 0, who: new Set<string>() }; l.n += 1; l.who.add(a.who); listings.set(a.property, l); }
    const at = new Date(a.at + ZONE);
    hours[(at.getUTCDay() + 6) % 7][at.getUTCHours()].add(`${a.who}|${dayOf(a.at)}`);
  }
  const placed = (m: Map<string, Set<string>>, mark: string) => top(m).map(({ key, n }) => {
    const s = spot.get(mark + key);
    return { name: s?.name ?? key, country: s?.country, city: s?.city, n, ...(s?.k ? { lat: s.lat / s.k, lng: s.lng / s.k } : {}) };
  });

  const active = people(now); const total = active.size;
  const kinds = new Map<string, Set<string>>(); const langs = new Map<string, Set<string>>(); const from = new Map<string, Set<string>>(); const campaigns = new Map<string, Set<string>>();
  active.forEach((w) => {
    const p = of(w);
    if (p?.kind) add(kinds, p.kind, w);
    if (p?.lang) add(langs, p.lang, w);
    if (p?.channel) add(from, p.channel, w);
    if (p?.campaign) add(campaigns, p.campaign, w);
  });
  const contacted = people(now.filter((a) => a.action === 'contact')); const booked = people(now.filter((a) => a.action === 'booking'));
  const both = (s: Set<string>, t: Set<string>) => [...s].filter((x) => t.has(x)).length;
  const results = (m: Map<string, Set<string>>) => top(m).map(({ key, n }) => ({ key, n, contacted: both(m.get(key)!, contacted), booked: both(m.get(key)!, booked) }));
  const known = (m: Map<string, Set<string>>) => new Set([...m.values()].flatMap((s) => [...s])).size;
  const inCameroon = countries.get('CM')?.size ?? 0;
  const abroad = new Set([...countries].filter(([k]) => k !== 'CM').flatMap(([, s]) => [...s])).size;

  return {
    enough: ENOUGH, step,
    now: sums(now, f.from, f.to),
    /** For the comparison: `like` against `before`, on accounts only when `fair` is false */
    fair, like: sums(inside(now), f.from, f.to), before: sums(inside(before), f.from - span, f.from),
    lately: { day: lately(1), week: lately(7), month: lately(30) },
    series,
    /** How many of the active people each question can be answered for */
    known: { total, country: known(countries), city: known(cities), area: known(areas), device: known(devices), lang: known(langs), channel: known(from), service: known(services) },
    /** People whose country is only that of their phone number */
    byPhone: [...active].filter((w) => of(w)?.byPhone).length,
    inCameroon, abroad, countries: top(countries), cities: placed(cities, 'c').slice(0, 60), areas: placed(areas, 'a').slice(0, 60),
    kinds: top(kinds), devices: top(devices), langs: top(langs), services: top(services),
    channels: results(from), campaigns: results(campaigns).slice(0, 12),
    places: top(places).slice(0, 10).map((x) => ({ key: placeName.get(x.key) ?? x.key, n: x.n })),
    listings: [...listings].map(([id, l]) => ({ id, views: l.n, people: l.who.size })).sort((a, b) => b.views - a.views || b.people - a.people).slice(0, 10),
    hours: hours.map((d) => d.map((s) => s.size)),
  };
}
export type AudienceReport = ReturnType<typeof buildReport>;
