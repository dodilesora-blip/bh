/**
 * Who counts as active, and how what people do is sorted. No database here: see
 * audience.service.ts for where the records come from, audience.report.ts for the sums.
 */
export const ACTIONS = ['search', 'view', 'message', 'contact', 'booking'] as const;
/** Opening the app or the site is not in this list on purpose: it doesn't make someone active */
export type Action = (typeof ACTIONS)[number];

export const SERVICES = ['stay', 'hotel', 'rent', 'buy', 'student', 'hall'] as const;
export type Service = (typeof SERVICES)[number];

export const DEVICES = ['android', 'iphone', 'web'] as const;
export type Device = (typeof DEVICES)[number];

export const CHANNELS = ['whatsapp', 'facebook', 'instagram', 'tiktok', 'google', 'friend', 'email', 'other', 'direct'] as const;
export type Channel = (typeof CHANNELS)[number];

export const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  list.includes(v as T) ? (v as T) : undefined;

const HOTELS = ['hotel', 'motel', 'resort', 'hostel'];
/** A student home is also a rental or a stay: it counts in both */
export function servicesOf(p?: { type?: string; listingType?: string; isStudentFriendly?: boolean } | null): Service[] {
  if (!p) return [];
  const out: Service[] = [];
  if (p.listingType === 'event_hall' || p.type === 'event_hall') out.push('hall');
  else if (HOTELS.includes(p.type ?? '') && p.listingType !== 'rent' && p.listingType !== 'sale') out.push('hotel');
  else if (p.listingType === 'short_term') out.push('stay');
  else if (p.listingType === 'sale') out.push('buy');
  else if (p.listingType === 'rent') out.push('rent');
  if (p.isStudentFriendly) out.push('student');
  return out;
}

/** The device of a sign-in, from its browser line. Old app versions send okhttp or CFNetwork. */
export function deviceOf(userAgent?: string): Device | undefined {
  const ua = userAgent ?? '';
  if (/okhttp/i.test(ua)) return 'android';
  if (/CFNetwork|Darwin/i.test(ua)) return 'iphone';
  if (/Mozilla/i.test(ua)) return 'web';
  return undefined;
}

export const isBot = (userAgent?: string): boolean =>
  !userAgent || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|axios\/|node-fetch|monitor/i.test(userAgent);

/**
 * Every opening of the home page used to be saved as a search, with only its tab in it. Those
 * don't count; a search does when the person asked for something.
 */
export function wasRealSearch(query?: string, filters?: Record<string, unknown> | null): boolean {
  const q = (query ?? '').trim();
  if (q.startsWith('nearby:')) return false;
  if (q && !q.startsWith('{')) return true;
  const f = filters ?? {};
  return ['minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'checkIn', 'minArea', 'maxArea', 'guests'].some((k) => f[k] !== undefined && f[k] !== null && f[k] !== '')
    || (Array.isArray(f.amenities) && f.amenities.length > 0);
}

/** Plain short text, whatever was sent */
export const word = (v: unknown, max = 60): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  return s || undefined;
};

/** "Yaounde", "yaoundé" and "Yaoundé " are one place */
export const placeKey = (s?: string | null): string =>
  (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Accounts that aren't the public: the owner, the team and the demo accounts */
export const isInside = (u: { role?: string; staffPermissions?: string[]; email?: string }): boolean =>
  u.role === 'admin' || !!u.staffPermissions?.length || /@example\.(com|org)$/i.test(u.email ?? '');
