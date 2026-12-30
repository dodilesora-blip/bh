import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { cleanIp, cleanPage, onePerPerson } from './audience.live';
import { AudienceHereDto, AudienceReportDto, AudienceTrackDto } from './audience.dto';
import { AudienceService } from './audience.service';
import { AudienceEventSchema, AudienceLeftOutSchema, AudienceVisitorSchema } from './audience.schemas';
import { Act, buildReport, DAY, Person, startOf, tidy } from './audience.report';
import { countryCode, phoneCountry, signInPlace, deviceOf, isBot, isInside, servicesOf, wasRealSearch, word } from './audience.rules';

const D = (day: string, h = 12) => startOf(day) + h * 3_600_000;
const act = (who: string, day: string, action: Act['action'] = 'view', more: Partial<Act> & { h?: number } = {}): Act => ({ who, at: D(day, more.h), action, services: ['stay'], ...more });
const range = { from: startOf('2026-12-08'), to: startOf('2026-12-15') }; // a Tuesday to the next Monday

describe('who counts as active', () => {
  it('opening the home page is not a search', () => {
    expect(wasRealSearch('{"listingType":"rent"}', { listingType: 'rent' })).toBe(false);
    expect(wasRealSearch('{}', {})).toBe(false);
    expect(wasRealSearch('nearby:3.8,11.5,15km', undefined)).toBe(false);
    expect(wasRealSearch('studio bastos')).toBe(true);
    expect(wasRealSearch('{"maxPrice":50000}', { listingType: 'rent', maxPrice: 50000 })).toBe(true);
    expect(wasRealSearch('{"amenities":[]}', { amenities: [] })).toBe(false);
  });
  it('sorts listings by service, a student home in two', () => {
    expect(servicesOf({ type: 'hotel', listingType: 'short_term' })).toEqual(['hotel']);
    expect(servicesOf({ type: 'studio', listingType: 'rent', isStudentFriendly: true })).toEqual(['rent', 'student']);
    expect(servicesOf({ type: 'house', listingType: 'sale' })).toEqual(['buy']);
    expect(servicesOf({ type: 'event_hall', listingType: 'event_hall' })).toEqual(['hall']);
    expect(servicesOf(null)).toEqual([]);
  });
  it('knows devices, robots and inside accounts', () => {
    expect([deviceOf('okhttp/4.12'), deviceOf('HoroHouse/16 CFNetwork/1568 Darwin/24'), deviceOf('Mozilla/5.0 (iPhone)'), deviceOf('curl/8')]).toEqual(['android', 'iphone', 'web', undefined]);
    expect([isBot('Googlebot/2.1'), isBot(undefined), isBot('Mozilla/5.0 (Linux; Android 14) Chrome/140')]).toEqual([true, true, false]);
    expect([isInside({ role: 'admin' }), isInside({ staffPermissions: ['users'] }), isInside({ email: 'a@example.com' }), isInside({ role: 'host', email: 'a@gmail.com' })]).toEqual([true, true, true, false]);
    expect(word('  <b>Bastos</b> ')).toBe('b Bastos /b');
  });
  it('reads the place of a sign-in and the country of a phone', () => {
    expect([signInPlace('Yaoundé, Cameroon'), signInPlace('Amsterdam, The Netherlands'), signInPlace('Dallas, United States'), signInPlace('Unknown Location'), signInPlace('Local Network')])
      .toEqual([{ city: 'Yaoundé', country: 'CM' }, { city: 'Amsterdam', country: 'NL' }, { city: 'Dallas', country: 'US' }, {}, {}]);
    expect(['Cameroun', 'France', 'Germany', 'United Kingdom', 'Côte d’Ivoire', 'Ivory Coast', 'Nowhere'].map(countryCode)).toEqual(['CM', 'FR', 'DE', 'GB', 'CI', 'CI', undefined]);
    expect(['+237 690 00 00 00', '690000000', '+33612345678', '+22370000000', '+12345678901', 'google_1234567890', 'temp_1', undefined].map(phoneCountry)).toEqual(['CM', 'CM', 'FR', 'ML', undefined, undefined, undefined, undefined]);
  });
  it('the same listing within half an hour is one visit', () => {
    const at = D('2026-12-08'); const v = (m: number, property = 'x'): Act => ({ who: 'a', at: at + m * 60_000, action: 'view', property, services: [] });
    expect(tidy([v(0), v(5), v(5, 'y'), v(45)]).length).toBe(3);
    expect(tidy([act('a', '2026-12-08', 'message'), act('a', '2026-12-08', 'message')]).length).toBe(2);
  });
});

describe('the report', () => {
  const people = new Map<string, Person>([
    ['a', { signedIn: true, kind: 'member', lang: 'fr', country: 'CM', city: 'Douala', area: 'Akwa', lat: 4, lng: 9.7, device: 'android', channel: 'whatsapp' }],
    ['b', { signedIn: true, kind: 'host', lang: 'en', country: 'FR', city: 'Paris', device: 'web', channel: 'google' }],
    ['c', { signedIn: false, kind: 'visitor' }],
  ]);
  const acts = [
    act('a', '2026-12-02'), act('a', '2026-12-08', 'view', { property: 'p1' }), act('a', '2026-12-08', 'contact'), act('a', '2026-12-10', 'booking', { kept: false }),
    act('b', '2026-12-09', 'view', { property: 'p1', services: ['rent', 'student'] }), act('b', '2026-12-09', 'search', { place: 'Yaoundé', services: ['rent'] }),
    act('c', '2026-12-14', 'search', { place: 'yaounde', services: [], h: 23 }), act('z', '2026-12-15'),
  ];
  const first = new Map([['a', D('2026-12-02')], ['b', D('2026-12-09')], ['c', D('2026-12-14', 23)]]);
  const r = buildReport(acts, people, first, range);

  it('counts people, new and returning, against the period before', () => {
    expect(r.now).toMatchObject({ active: 3, fresh: 2, returning: 1, contacted: 1, booked: 1, bookings: 1, bookingsKept: 0, viewed: 2, searched: 2 });
    expect(r.before).toMatchObject({ active: 1, fresh: 1, returning: 0 });
    expect(r.lately).toEqual({ day: { now: 1, like: 1, before: 0 }, week: { now: 3, like: 3, before: 1 }, month: { now: 3, like: 3, before: 0 } });
  });
  it('one column per day, also the empty ones, in Cameroon time', () => {
    expect(r.series.map((s) => s.active)).toEqual([1, 1, 1, 0, 0, 0, 1]);
    expect(r.series[0]).toEqual({ day: '2026-12-08', active: 1, fresh: 0, returning: 1 });
    expect(r.hours[0][23]).toBe(1); // Monday 14 December, 11 pm
    expect(r.hours[1][12]).toBe(1);
  });
  it('says what is not known instead of guessing', () => {
    expect(r.known).toMatchObject({ total: 3, country: 2, lang: 2, channel: 2 });
    expect([r.inCameroon, r.abroad]).toEqual([1, 1]);
  });
  it('places, listings and channels', () => {
    expect(r.places).toEqual([{ key: 'Yaoundé', n: 2 }]);
    expect(r.listings).toEqual([{ id: 'p1', views: 2, people: 2 }]);
    expect(r.channels.find((c) => c.key === 'whatsapp')).toEqual({ key: 'whatsapp', n: 1, contacted: 1, booked: 1 });
    expect(r.areas).toEqual([{ name: 'Akwa', city: 'Douala', country: 'CM', n: 1, lat: 4, lng: 9.7 }]);
    expect(r.cities.find((c) => c.name === 'Paris')?.lat).toBeUndefined();
  });
  it('visitors without an account don’t pass for growth when they begin to be counted', () => {
    const x = buildReport(acts, people, first, { ...range, started: D('2026-12-13') });
    expect([x.fair, x.now.active, x.like.active, x.before.active]).toEqual([false, 3, 2, 1]);
    expect(x.lately.week).toEqual({ now: 3, like: 2, before: 1 });
    expect(buildReport(acts, people, first, { ...range, started: D('2026-11-01') }).fair).toBe(true);
  });
  it('filters', () => {
    const n = (f: object) => buildReport(acts, people, first, { ...range, ...f }).now.active;
    expect([n({ country: 'CM' }), n({ country: 'abroad' }), n({ city: 'douala' }), n({ device: 'web' }), n({ service: 'student' }), n({ service: 'hall' })]).toEqual([1, 1, 1, 1, 1, 0]);
  });
  it('an empty period is all zeros, not an error', () => {
    const e = buildReport([], people, first, range);
    expect(e.now.active).toBe(0); expect(e.series).toHaveLength(7); expect(e.listings).toEqual([]);
  });
  it('longer periods are drawn by week, then by month', () => {
    expect(buildReport([], people, first, { from: range.to - 90 * DAY, to: range.to }).step).toBe('week');
    expect(buildReport([], people, first, { from: range.to - 365 * DAY, to: range.to }).step).toBe('month');
  });
});

it('the collections can be created', () => {
  expect(Object.keys(AudienceVisitorSchema.paths)).toEqual(expect.arrayContaining(['visitorId', 'device', 'heard', 'lat']));
  expect(Object.keys(AudienceEventSchema.paths)).toEqual(expect.arrayContaining(['action', 'service', 'at']));
  expect(AudienceLeftOutSchema.path('userId')).toBeDefined();
});

describe('what the website and the app send is accepted', () => {
  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  const read = (metatype: any, v: object, type: 'body' | 'query' = 'body') => pipe.transform(JSON.parse(JSON.stringify(v)), { type, metatype });
  it('a visit from the website, from the app, and an answer alone', async () => {
    const act = { action: 'view', propertyId: '6a5dd2ff5ce02761a4c13e77', ago: 1500 };
    await expect(read(AudienceTrackDto, { visitorId: '0b9c3f6e-8f43-4a5e-9c11-3c1a2b4d5e6f', device: 'web', lang: 'fr', country: 'CM', city: 'Yaoundé', lat: 3.9, lng: 11.5, channel: 'whatsapp', campaign: 'christmas', acts: [act] })).resolves.toBeDefined();
    await expect(read(AudienceTrackDto, { visitorId: '19b5a1c2d3e-0123456789abcdef0123', device: 'iphone', lang: 'en', area: 'Bastos', acts: [act, { action: 'search', service: 'hall', place: 'Douala', ago: 0 }] })).resolves.toBeDefined();
    await expect(read(AudienceTrackDto, { visitorId: '19b5a1c2d3e-0123456789abcdef0123', device: 'android', lang: 'fr', heard: 'tiktok', acts: [] })).resolves.toBeDefined();
  });
  it('made-up actions, devices and fields are refused', async () => {
    const ok = { visitorId: '0b9c3f6e-8f43-4a5e-9c11-3c1a2b4d5e6f', device: 'web', acts: [] };
    await expect(read(AudienceTrackDto, { ...ok, device: 'fridge' })).rejects.toBeDefined();
    await expect(read(AudienceTrackDto, { ...ok, userId: 'x' })).rejects.toBeDefined();
    await expect(read(AudienceTrackDto, { ...ok, acts: [{ action: 'booking' }] })).rejects.toBeDefined();
  });
  it('the page’s filters', async () => {
    await expect(read(AudienceReportDto, { from: '2026-11-27', to: '2026-12-26', country: 'abroad', city: 'Paris', device: 'web', service: 'student' }, 'query')).resolves.toBeDefined();
    await expect(read(AudienceReportDto, { from: '2026-11-27', to: '2026-12-26', country: 'CM' }, 'query')).resolves.toBeDefined();
  });
});

describe('the live view', () => {
  it('keeps nothing private from the address of a page', () => {
    expect(['/fr/trips/66f0a1b2c3d4e5f6a7b8c9d0', '/en', '/fr/auth/reset-password/abcdefgh?token=x', '/en/wishlists/shared/abc', '(tabs)/index', 'property/[id]', '/fr/rent/yaounde/bastos', '/en/reserve/x?phone=690000000'].map(cleanPage))
      .toEqual(['/trips/:id', '/', '/auth/reset-password/:id', '/wishlists/shared/:id', '/', '/property/:id', '/rent/yaounde/bastos', '/reserve/x']);
  });
  it('reads real internet addresses only', () => {
    expect(['::ffff:41.202.1.2', '2a01:cb00::1', '127.0.0.1', '10.0.0.4', '::1', 'x', undefined].map(cleanIp)).toEqual(['41.202.1.2', '2a01:cb00::1', undefined, undefined, undefined, undefined, undefined]);
  });
  it('shows a person once, where they were last, and never those left out', () => {
    const at = (m: number) => new Date(Date.UTC(2026, 11, 29, 12, m));
    const got = onePerPerson(
      [{ visitorId: 'phone', userId: 'u1', at: at(1), page: '/' }, { visitorId: 'pc', userId: 'u1', at: at(5), page: '/rent' }, { visitorId: 'team', userId: 'u2', at: at(6) }],
      [{ visitorId: 'pc', at: at(9) }, { visitorId: 'old', at: at(3) }], new Set(['u2']));
    expect(got.map((x) => x.visitorId)).toEqual(['pc', 'old']);
  });
  it('accepts the page a visitor is on and nothing else', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } });
    const ok = { visitorId: 'a'.repeat(20), device: 'web', page: '/fr' };
    const try_ = (v: object) => pipe.transform(v, { type: 'body', metatype: AudienceHereDto }).then(() => true, () => false);
    expect(await Promise.all([try_(ok), try_({ ...ok, ip: '1.1.1.1' }), try_({ ...ok, page: undefined }), try_({ ...ok, lat: 200 })])).toEqual([true, false, false, false]);
  });
});

describe('recording the page someone is on', () => {
  const setup = () => {
    let row: any = null; const steps: any[] = []; const made: any[] = []; const writes: any[] = [];
    const collection = { createIndex: async (k: any, o: any) => { made.push([k, o]); } };
    const now = {
      collection,
      findOneAndUpdate: (_: any, u: any) => ({ lean: async () => { writes.push(u); const had = row; row = { ...u.$setOnInsert, ...had, ...u.$set }; Object.keys(u.$unset ?? {}).forEach((k) => delete row[k]); return had; } }),
      updateOne: async (_: any, u: any) => { Object.assign(row, u.$set); },
    };
    const svc = new AudienceService({} as any, {} as any, {} as any, now as any, { collection, create: async (x: any) => { steps.push(x); } } as any, {} as any);
    return { svc, steps, made, writes, row: () => row };
  };
  const ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/140';
  const on = (page: string, more = {}) => ({ visitorId: 'a'.repeat(20), device: 'web' as const, page, city: 'Douala', ...more });
  it('adds a step when the page changes, not every minute', async () => {
    const t = setup();
    await t.svc.here(on('/fr'), null, ua, '41.202.1.2');
    await t.svc.here(on('/fr'), null, ua, '41.202.1.2');
    await t.svc.here(on('/fr/rent/douala'), null, ua, '41.202.1.3');
    expect(t.steps.map((x) => x.page)).toEqual(['/', '/rent/douala']);
    expect(t.row()).toMatchObject({ page: '/rent/douala', ip: '41.202.1.3', city: 'Douala' });
    // A field in two parts of one update is refused by the database
    t.writes.forEach((u) => { const k = [u.$set, u.$unset, u.$setOnInsert].flatMap((x) => Object.keys(x ?? {})); expect(new Set(k).size).toBe(k.length); });
  });
  it('forgets the account after signing out, and sets the 30 day removal', async () => {
    const t = setup();
    await t.svc.here(on('/fr'), { _id: '66f0a1b2c3d4e5f6a7b8c9d0', role: 'member' }, ua, '41.202.1.2');
    expect(String(t.row().userId)).toBe('66f0a1b2c3d4e5f6a7b8c9d0');
    await t.svc.here(on('/fr'), null, ua, '41.202.1.2');
    expect(t.row().userId).toBeUndefined();
    expect(t.made.filter(([, o]) => o?.expireAfterSeconds === 30 * 86_400).length).toBe(2);
  });
  it('never records the team or robots', async () => {
    const t = setup();
    await t.svc.here(on('/fr'), { _id: '66f0a1b2c3d4e5f6a7b8c9d0', role: 'admin' }, ua, '41.202.1.2');
    await t.svc.here(on('/fr'), null, 'Googlebot/2.1', '41.202.1.2');
    expect([t.row(), t.steps.length]).toEqual([null, 0]);
  });
});
