import 'reflect-metadata';
import { AudienceEventSchema, AudienceLeftOutSchema, AudienceVisitorSchema } from './audience.schemas';
import { Act, buildReport, DAY, Person, startOf, tidy } from './audience.report';
import { deviceOf, isBot, isInside, servicesOf, wasRealSearch, word } from './audience.rules';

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
