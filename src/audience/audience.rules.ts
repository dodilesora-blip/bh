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

/** "France", "The Netherlands", "Cameroun" → its two letters */
const CODES = new Map<string, string>();
export function countryCode(name?: string | null): string | undefined {
  if (!name) return undefined;
  if (!CODES.size) {
    for (const lang of ['fr', 'en']) {
      const names = new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' });
      for (let i = 0; i < 676; i++) {
        const code = String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
        const n = names.of(code);
        // Old codes (DD, FX, UK…) share a name with the one in use
        if (n && new Intl.Locale(`und-${code}`).region === Intl.getCanonicalLocales(`und-${code}`)[0].slice(4)) CODES.set(placeKey(n), Intl.getCanonicalLocales(`und-${code}`)[0].slice(4));
      }
    }
    CODES.set('ivory coast', 'CI'); CODES.set('usa', 'US');
  }
  return CODES.get(placeKey(name).replace(/^the /, ''));
}

/** The place kept with a sign-in, "Yaoundé, Cameroon", found from the connection */
export function signInPlace(text?: string | null): { city?: string; country?: string } {
  if (!text || /unknown|local network/i.test(text)) return {};
  const parts = text.split(',').map((x) => x.trim()).filter(Boolean);
  const country = countryCode(parts[parts.length - 1]);
  return country ? { country, city: parts.length > 1 ? word(parts[0]) : undefined } : {};
}

/** Country of a phone number. +1 (United States or Canada) and +7 can't be told apart, so they stay unknown */
const DIAL: Record<string, string> = {
  237: 'CM', 235: 'TD', 236: 'CF', 240: 'GQ', 241: 'GA', 242: 'CG', 243: 'CD', 234: 'NG', 221: 'SN', 222: 'MR', 223: 'ML', 224: 'GN', 225: 'CI', 226: 'BF', 227: 'NE', 228: 'TG', 229: 'BJ', 233: 'GH',
  250: 'RW', 254: 'KE', 27: 'ZA', 20: 'EG', 212: 'MA', 213: 'DZ', 216: 'TN', 33: 'FR', 32: 'BE', 41: 'CH', 49: 'DE', 44: 'GB', 39: 'IT', 34: 'ES', 31: 'NL', 351: 'PT', 352: 'LU', 353: 'IE', 43: 'AT', 45: 'DK', 46: 'SE', 47: 'NO',
  48: 'PL', 30: 'GR', 90: 'TR', 971: 'AE', 974: 'QA', 966: 'SA', 961: 'LB', 86: 'CN', 91: 'IN', 81: 'JP', 55: 'BR', 61: 'AU',
};
export function phoneCountry(phone?: string | null): string | undefined {
  const p = (phone ?? '').replace(/[\s().-]/g, '');
  if (/^(00237|\+?237)?6\d{8}$/.test(p) || /^(00237|\+237)2\d{8}$/.test(p)) return 'CM';
  const d = /^(?:\+|00)(\d{9,15})$/.exec(p)?.[1];
  if (!d || d.startsWith('237')) return undefined;
  return DIAL[d.slice(0, 3)] ?? DIAL[d.slice(0, 2)];
}
