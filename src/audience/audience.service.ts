import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AudienceHereDto, AudienceReportDto, AudienceTrackDto } from './audience.dto';
import { cleanIp, cleanPage, HERE_MS, KEEP_DAYS, onePerPerson, Seen } from './audience.live';
import { Act, buildReport, DAY, Person, startOf } from './audience.report';
import { countryCode, Device, deviceOf, isBot, isInside, phoneCountry, placeKey, Service, servicesOf, signInPlace, wasRealSearch, word } from './audience.rules';
import {
  AudienceEvent, AudienceEventDocument, AudienceLeftOut, AudienceLeftOutDocument, AudienceLive, AudienceLiveDocument, AudienceStep, AudienceStepDocument, AudienceVisitor, AudienceVisitorDocument,
} from './audience.schemas';

/** More than this many records in one report and the oldest are left out (and the page says so) */
const MAX = 250_000;
const KEEP_MS = 60_000;
/** Saved searches that can be real ones (wasRealSearch has the last word) */
const ASKED = {
  activityType: 'search',
  $or: [{ searchQuery: { $exists: true, $not: /^(\{|nearby:)/ } }, ...['minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'checkIn', 'minArea', 'maxArea', 'guests', 'amenities.0'].map((k) => ({ [`searchFilters.${k}`]: { $exists: true } }))],
};
const DEAD = ['cancelled', 'rejected', 'declined', 'no_show', 'expired'];

/**
 * Two kinds of records make the numbers:
 * - what HoroHouse already keeps: listings opened while signed in, messages, inquiries, visits
 *   asked for, bookings. Read where they are, so they are always true;
 * - what the website and the app send from now on (audience_events): visitors without an account,
 *   real searches, and each visitor's device, language, country and the link they came by.
 */
@Injectable()
export class AudienceService {
  private readonly logger = new Logger(AudienceService.name);
  private readonly kept = new Map<string, { at: number; value: Promise<unknown> }>();

  constructor(
    @InjectConnection() private readonly db: Connection,
    @InjectModel(AudienceVisitor.name) private readonly visitors: Model<AudienceVisitorDocument>,
    @InjectModel(AudienceEvent.name) private readonly events: Model<AudienceEventDocument>,
    @InjectModel(AudienceLive.name) private readonly now: Model<AudienceLiveDocument>,
    @InjectModel(AudienceStep.name) private readonly steps: Model<AudienceStepDocument>,
    @InjectModel(AudienceLeftOut.name) private readonly leftOut: Model<AudienceLeftOutDocument>,
  ) {}

  // ── Recording ──────────────────────────────────────────────────────────────

  async track(dto: AudienceTrackDto, user: { _id?: unknown; role?: string; staffPermissions?: string[]; email?: string } | null, userAgent?: string): Promise<void> {
    if (dto.device === 'web' && isBot(userAgent)) return;
    if (user && isInside(user)) return; // the team's own clicks
    const now = Date.now();
    const userId = user?._id ? new Types.ObjectId(String(user._id)) : undefined;
    const round = (n?: number) => (n === undefined ? undefined : Math.round(n * 100) / 100);
    const about = {
      device: dto.device, lang: dto.lang, country: dto.country, city: word(dto.city), area: word(dto.area),
      ...(dto.lat !== undefined && dto.lng !== undefined ? { lat: round(dto.lat), lng: round(dto.lng) } : {}),
      heard: dto.heard, userId,
    };
    const set = Object.fromEntries(Object.entries(about).filter(([, v]) => v !== undefined));
    const acts = dto.acts.map((a) => ({
      visitorId: dto.visitorId, userId, action: a.action, at: new Date(now - (a.ago ?? 0)),
      propertyId: a.propertyId ? new Types.ObjectId(a.propertyId) : undefined, service: a.service, place: word(a.place),
      device: dto.device, country: dto.country, city: about.city,
    }));
    await this.visitors.updateOne(
      { visitorId: dto.visitorId },
      {
        $set: { ...set, lastAt: new Date(now) },
        // Where they came from the first time stays, whatever link they use later
        $setOnInsert: { firstAt: acts.length ? new Date(Math.min(...acts.map((a) => +a.at))) : new Date(now), channel: dto.channel ?? 'direct', ...(word(dto.campaign) ? { campaign: word(dto.campaign) } : {}) },
      },
      { upsert: true },
    );
    if (acts.length) await this.events.insertMany(acts, { ordered: false });
  }

  // ── Live view ──────────────────────────────────────────────────────────────

  private indexes?: Promise<unknown>;
  /** Made with the first record. The two on dates also remove what is older than 30 days */
  private ready() {
    const old = { expireAfterSeconds: KEEP_DAYS * 86_400 };
    this.indexes ??= Promise.all([
      this.now.collection.createIndex({ visitorId: 1 }, { unique: true }), this.now.collection.createIndex({ at: 1 }, old), this.now.collection.createIndex({ userId: 1 }),
      this.steps.collection.createIndex({ visitorId: 1, at: -1 }), this.steps.collection.createIndex({ userId: 1, at: -1 }), this.steps.collection.createIndex({ at: 1 }, old),
    ]).catch((e) => { this.indexes = undefined; throw e; }); // nothing is kept without its removal date
    return this.indexes;
  }

  async here(dto: AudienceHereDto, user: { _id?: unknown; role?: string; staffPermissions?: string[]; email?: string } | null, userAgent?: string, ip?: string): Promise<void> {
    if (dto.device === 'web' && isBot(userAgent)) return;
    if (user && isInside(user)) return;
    await this.ready();
    const at = new Date();
    const page = cleanPage(dto.page);
    const userId = user?._id ? new Types.ObjectId(String(user._id)) : undefined;
    const propertyId = dto.propertyId ? new Types.ObjectId(dto.propertyId) : undefined;
    const spot = dto.lat !== undefined && dto.lng !== undefined;
    const round = (n: number) => Math.round(n * 100) / 100;
    const about = {
      userId, propertyId, page, device: dto.device, lang: dto.lang, country: dto.country, city: word(dto.city), area: word(dto.area), ip: cleanIp(ip),
      lat: spot ? round(dto.lat!) : undefined, lng: spot ? round(dto.lng!) : undefined, precise: spot ? !!dto.precise : undefined,
    };
    // What isn't known any more goes: someone who signed out, or left a listing
    const set = Object.fromEntries(Object.entries(about).filter(([, v]) => v !== undefined));
    const unset = Object.fromEntries(Object.entries(about).filter(([, v]) => v === undefined).map(([k]) => [k, 1]));
    const had = await this.now.findOneAndUpdate(
      { visitorId: dto.visitorId }, { $set: { ...set, at }, ...(Object.keys(unset).length ? { $unset: unset } : {}), $setOnInsert: { since: at } }, { upsert: true, new: false },
    ).lean();
    const same = had && had.page === page && String(had.propertyId ?? '') === String(propertyId ?? '') && +at - +new Date(had.at) < 30 * 60_000;
    if (same) return;
    if (had) await this.now.updateOne({ visitorId: dto.visitorId }, { $set: { since: at } });
    await this.steps.create({ visitorId: dto.visitorId, userId, page, propertyId, at });
  }

  async live(minutes: number) {
    const from = new Date(Date.now() - minutes * 60_000);
    const [live, counted, leftOut] = await Promise.all([
      this.now.find({ at: { $gte: from } }).sort({ at: -1 }).limit(1000).lean(),
      this.visitors.find({ lastAt: { $gte: from } }).sort({ lastAt: -1 }).limit(1000).lean(),
      this.leftOut.find().lean(),
    ]);
    const all = onePerPerson(live as Seen[], counted.map((v: any) => ({ ...v, at: v.lastAt, precise: !!v.area })), new Set(leftOut.map((x) => String(x.userId))));
    const [users, homes] = await Promise.all([this.faces(all.map((x) => x.userId)), this.homes(all.map((x) => x.propertyId))]);
    // An account can join the team after its visits
    const people = all.filter((x) => { const u = users.get(String(x.userId)); return !u || !isInside(u); });
    const now = Date.now();
    return {
      at: new Date(now), total: people.length, online: people.filter((x) => x.page && now - +new Date(x.at) < HERE_MS).length,
      people: people.slice(0, 500).map((x) => {
        const u: any = users.get(String(x.userId));
        return {
          id: x.visitorId, user: u ? { id: String(u._id), name: u.name, photo: u.profilePicture, role: u.role } : undefined,
          device: x.device, lang: x.lang, country: x.country, city: x.city, area: x.area, lat: x.lat, lng: x.lng, precise: !!x.precise,
          page: x.page, listing: homes.get(String(x.propertyId)), ip: x.ip, since: x.since, at: x.at, online: !!x.page && now - +new Date(x.at) < HERE_MS,
        };
      }),
    };
  }

  /** One person's last 30 days. That they wrote or booked, never what they wrote */
  async path(visitorId: string) {
    if (!/^[a-z0-9-]{16,40}$/i.test(visitorId)) throw new BadRequestException('Unknown visitor');
    const [live, visitor] = await Promise.all([this.now.findOne({ visitorId }).lean(), this.visitors.findOne({ visitorId }).lean()]);
    if (!live && !visitor) throw new NotFoundException('Unknown visitor');
    const userId = live ? live.userId : visitor?.userId;
    const since = { $gte: new Date(Date.now() - KEEP_DAYS * DAY) };
    // A browser can pass from one person to another: an account's path is the account's alone
    const mine = userId ? { userId } : { visitorId, userId: { $exists: false } };
    const get = (name: string, match: object, fields: Record<string, 1>) => this.db.collection(name).find({ ...match, createdAt: since }).project(fields).sort({ createdAt: -1 }).limit(100).toArray();
    const none = Promise.resolve([] as any[]);
    const [steps, events, messages, visits, bookings, halls] = await Promise.all([
      this.steps.find({ ...mine, at: since }).sort({ at: -1 }).limit(300).lean(),
      this.events.find({ ...mine, at: since, action: { $ne: 'view' } }).sort({ at: -1 }).limit(100).lean(),
      userId ? get('messages', { senderId: userId, type: { $ne: 'system' } }, { createdAt: 1 }) : none,
      userId ? get('appointments', { clientId: userId }, { propertyId: 1, createdAt: 1 }) : none,
      userId ? get('bookings', { guestId: userId }, { propertyId: 1, createdAt: 1 }) : none,
      userId ? get('hallbookings', { guestId: userId }, { propertyId: 1, createdAt: 1 }) : none,
    ]);
    const rows = [
      ...steps.map((x) => ({ at: x.at, kind: 'page', page: x.page, propertyId: x.propertyId })),
      ...events.map((x) => ({ at: x.at, kind: x.action as string, place: x.place, service: x.service, propertyId: x.propertyId })),
      ...messages.map((x) => ({ at: x.createdAt, kind: 'message' })),
      ...visits.map((x) => ({ at: x.createdAt, kind: 'visit', propertyId: x.propertyId })),
      ...[...bookings, ...halls].map((x) => ({ at: x.createdAt, kind: 'booking', propertyId: x.propertyId })),
    ].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 300) as { at: Date; kind: string; page?: string; place?: string; service?: string; propertyId?: unknown }[];
    const homes = await this.homes(rows.map((x) => x.propertyId));
    return rows.map(({ propertyId, ...x }) => ({ ...x, listing: homes.get(String(propertyId)) }));
  }

  private async faces(ids: unknown[]) {
    const list = [...new Set(ids.filter(Boolean).map(String))].map((x) => new Types.ObjectId(x));
    const rows = list.length ? await this.db.collection('users').find({ _id: { $in: list } }).project({ name: 1, profilePicture: 1, role: 1, email: 1, staffPermissions: 1 }).toArray() : [];
    return new Map<string, any>(rows.map((u: any) => [String(u._id), u]));
  }

  private async homes(ids: unknown[]) {
    const list = [...new Set(ids.filter(Boolean).map(String))].map((x) => new Types.ObjectId(x));
    const rows = list.length ? await this.db.collection('properties').find({ _id: { $in: list } }).project({ title: 1, city: 1 }).toArray() : [];
    return new Map(rows.map((p: any) => [String(p._id), { id: String(p._id), title: p.title as string, city: p.city as string }]));
  }

  // ── The page ───────────────────────────────────────────────────────────────

  private once<T>(key: string, make: () => Promise<T>): Promise<T> {
    const have = this.kept.get(key);
    if (have && Date.now() - have.at < KEEP_MS) return have.value as Promise<T>;
    const value = make();
    this.kept.set(key, { at: Date.now(), value });
    value.catch(() => this.kept.delete(key));
    if (this.kept.size > 60) this.kept.delete(this.kept.keys().next().value as string);
    return value;
  }

  report(q: AudienceReportDto) {
    const from = startOf(q.from);
    const to = startOf(q.to) + DAY;
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) throw new BadRequestException('The first day must be before the last');
    if (to - from > 731 * DAY) throw new BadRequestException('Two years at most');
    return this.once(`r${JSON.stringify([q.from, q.to, q.country, q.city, q.device, q.service])}`, async () => {
      // The period, the one before, and two months for the day/week/month figures
      const since = Math.min(from - (to - from), to - 60 * DAY);
      const [who, first, loaded] = await Promise.all([this.people(), this.firsts(), this.once(`a${since}-${to}`, () => this.acts(since, to))]);
      const mine = (w: string) => who.owner.get(w) ?? w;
      const acts = loaded.acts.map((a) => ({ ...a, who: mine(a.who) })).filter((a) => !who.out.has(a.who));
      const firstOf = new Map<string, number>();
      first.forEach((t, w) => { const k = mine(w); const had = firstOf.get(k); if (had === undefined || t < had) firstOf.set(k, t); });
      const start = await this.startedAt();
      const r = buildReport(acts, who.people, firstOf, { from, to, started: start ? +new Date(start) : undefined, country: q.country, city: q.city, device: q.device, service: q.service });
      const [listings, accounts] = await Promise.all([this.named(r.listings), this.accounts(from, to, firstOf)]);
      return { ...r, listings, accounts, recordingSince: start, firstRecord: [...firstOf.values()].reduce((a, b) => Math.min(a, b), Infinity), cut: loaded.cut, leftOut: who.chosen };
    });
  }

  /** What the filters can offer: only countries and cities that have people */
  options() {
    return this.once('options', async () => {
      const who = await this.people();
      const n = new Map<string, number>(); const cities = new Map<string, { name: string; country?: string; n: number }>();
      who.people.forEach((p, id) => {
        if (who.out.has(id)) return;
        if (p.country) n.set(p.country, (n.get(p.country) ?? 0) + 1);
        if (p.city) { const k = placeKey(p.city); const c = cities.get(k) ?? { name: p.city, country: p.country, n: 0 }; c.n += 1; cities.set(k, c); }
      });
      return { countries: [...n].sort((a, b) => b[1] - a[1]).map(([code]) => code), cities: [...cities.values()].sort((a, b) => b.n - a.n).slice(0, 100).map(({ name, country }) => ({ name, country })) };
    });
  }

  private startedAt = () => this.once('start', async () => (await this.events.findOne().sort({ at: 1 }).select('at').lean())?.at ?? null);

  /** Accounts opened in the period, and how many of them ever did something */
  private async accounts(from: number, to: number, first: Map<string, number>) {
    const list = await this.db.collection('users').find({ createdAt: { $gte: new Date(from), $lt: new Date(to) } })
      .project({ role: 1, email: 1, staffPermissions: 1 }).toArray();
    const open = list.filter((u: any) => !isInside(u));
    return { created: open.length, used: open.filter((u: any) => first.has(String(u._id))).length };
  }

  private async named(rows: { id: string; views: number; people: number }[]) {
    const ids = rows.filter((r) => Types.ObjectId.isValid(r.id)).map((r) => new Types.ObjectId(r.id));
    const found = await this.db.collection('properties').find({ _id: { $in: ids } }).project({ title: 1, city: 1, neighborhood: 1, slug: 1, images: { $slice: 1 } }).toArray();
    const by = new Map(found.map((p: any) => [String(p._id), p]));
    return rows.map((r) => {
      const p: any = by.get(r.id);
      return { ...r, gone: !p, title: p?.title, city: p?.city, area: p?.neighborhood, photo: p?.images?.[0]?.url };
    });
  }

  /** Every account and visitor, what is known about them, and which visitor is which account */
  private people = () => this.once('people', async () => {
    const [users, visitors, leftOut, students, leases] = await Promise.all([
      this.db.collection('users').aggregate([{ $project: {
        role: 1, email: 1, staffPermissions: 1, appLanguage: 1, country: 1, city: 1, referredByAmbassador: 1, phoneNumber: 1, ua: { $last: { $ifNull: ['$sessions.userAgent', []] } }, places: '$sessions.location',
      } }]).toArray(),
      this.visitors.find().sort({ firstAt: 1 }).lean(),
      this.leftOut.find().lean(),
      this.db.collection('studentprofiles').find().project({ userId: 1 }).toArray(),
      this.db.collection('digitalleases').find({ status: 'active' }).project({ 'tenants.tenantUserId': 1 }).toArray(),
    ]);
    const isStudent = new Set(students.map((s: any) => String(s.userId)));
    const isTenant = new Set(leases.flatMap((l: any) => (l.tenants ?? []).map((t: any) => String(t.tenantUserId))));
    const chosen = leftOut.map((x) => String(x.userId));
    const out = new Set(chosen);
    const people = new Map<string, Person>(); const owner = new Map<string, string>();
    for (const u of users as any[]) {
      const id = String(u._id);
      if (isInside(u)) { out.add(id); }
      const kind = u.role === 'host' ? 'host' : u.role === 'landlord' ? 'landlord' : u.role === 'agent' ? 'agent'
        : u.role === 'student' || isStudent.has(id) ? 'student' : isTenant.has(id) ? 'tenant' : 'member';
      // Where they last signed in from; else what they wrote; else, for the country, their phone number
      const from = ((u.places ?? []) as string[]).map(signInPlace).filter((x) => x.country).pop();
      const wrote = countryCode(u.country); const phone = phoneCountry(u.phoneNumber);
      people.set(id, {
        signedIn: true, kind, lang: u.appLanguage, country: from?.country ?? wrote ?? phone, byPhone: !from && !wrote && !!phone,
        city: from ? from.city : /^test/i.test(u.city ?? '') ? undefined : word(u.city), device: deviceOf(u.ua),
        channel: u.referredByAmbassador ? 'friend' : undefined,
      });
    }
    const heard = new Set<string>();
    for (const v of visitors as any[]) {
      const id = v.userId ? String(v.userId) : v.visitorId;
      if (v.userId) owner.set(v.visitorId, id);
      const p: Person = people.get(id) ?? { signedIn: false, kind: 'visitor' };
      // Later visits say where they are now; the first says how they came
      const now: Partial<Person> = { device: v.device, country: v.country, city: v.city, area: v.area, lat: v.lat, lng: v.lng };
      Object.entries(now).forEach(([k, x]) => { if (x !== undefined && x !== null) (p as any)[k] = x; });
      if (v.country) p.byPhone = false;
      p.lang = v.lang ?? p.lang;
      if (v.heard && !heard.has(id)) { p.channel = v.heard; heard.add(id); }
      else if (!p.channel || (p.channel === 'direct' && v.channel)) p.channel = v.channel;
      p.campaign ??= v.campaign;
      people.set(id, p);
    }
    return { people, owner, out, chosen };
  });

  /** When each person first did something, ever */
  private firsts = () => this.once('firsts', async () => {
    const first = new Map<string, number>();
    const put = (rows: any[]) => rows.forEach((r) => { if (!r._id || !r.at) return; const k = String(r._id); const t = +new Date(r.at); const had = first.get(k); if (had === undefined || t < had) first.set(k, t); });
    const min = (name: string, field: string, match: object = {}) => this.db.collection(name).aggregate([{ $match: match }, { $group: { _id: `$${field}`, at: { $min: '$createdAt' } } }]).toArray();
    (await Promise.all([
      min('histories', 'userId', { activityType: 'property_view' }), min('histories', 'userId', ASKED), min('appointments', 'clientId', { propertyId: { $exists: true } }), min('messages', 'senderId'), min('inquiries', 'userId'),
      this.db.collection('users').aggregate([{ $match: { 'recentlyViewed.0': { $exists: true } } }, { $project: { at: { $min: '$recentlyViewed.viewedAt' } } }]).toArray(),
      min('bookings', 'guestId'), min('hallbookings', 'guestId'),
      this.db.collection('audience_events').aggregate([{ $group: { _id: { $ifNull: ['$userId', '$visitorId'] }, at: { $min: '$at' } } }]).toArray(),
      this.db.collection('audience_events').aggregate([{ $group: { _id: '$visitorId', at: { $min: '$at' } } }]).toArray(),
    ])).forEach(put);
    return first;
  });

  /** Everything done between two moments, from every place it is kept */
  private async acts(from: number, to: number): Promise<{ acts: Act[]; cut: boolean }> {
    const when = { $gte: new Date(from), $lt: new Date(to) };
    const get = (name: string, match: object, fields: Record<string, 1>, field = 'createdAt') =>
      this.db.collection(name).find({ ...match, [field]: when }).project(fields).sort({ [field]: -1 }).limit(MAX).toArray() as Promise<any[]>;
    const [views, lately, searches, messages, inquiries, visits, bookings, halls, sent] = await Promise.all([
      get('histories', { activityType: 'property_view' }, { userId: 1, propertyId: 1, createdAt: 1 }),
      // Each account's last 50 listings opened: the only trace of views between August 2026 and audience_events
      this.db.collection('users').aggregate([{ $match: { 'recentlyViewed.viewedAt': when } }, { $project: { recentlyViewed: 1 } }, { $unwind: '$recentlyViewed' }, { $match: { 'recentlyViewed.viewedAt': when } },
        { $project: { propertyId: '$recentlyViewed.propertyId', at: '$recentlyViewed.viewedAt' } }]).toArray(),
      // Home page openings were saved as searches too: only what can be a real one is read
      get('histories', ASKED,
        { userId: 1, searchQuery: 1, searchFilters: 1, createdAt: 1 }),
      get('messages', { type: { $ne: 'system' } }, { senderId: 1, conversationId: 1, createdAt: 1 }),
      get('inquiries', {}, { userId: 1, propertyId: 1, createdAt: 1 }),
      get('appointments', { propertyId: { $exists: true } }, { clientId: 1, propertyId: 1, createdAt: 1 }),
      get('bookings', {}, { guestId: 1, propertyId: 1, status: 1, createdAt: 1 }),
      get('hallbookings', {}, { guestId: 1, propertyId: 1, status: 1, createdAt: 1 }),
      get('audience_events', {}, { visitorId: 1, userId: 1, action: 1, propertyId: 1, service: 1, place: 1, device: 1, country: 1, city: 1, at: 1 }, 'at'),
    ]);

    // Which conversations are about a listing, and who began each: that person contacted the host
    const talks = await this.db.collection('conversations').find({ _id: { $in: [...new Set(messages.map((m) => String(m.conversationId)))].filter((x) => Types.ObjectId.isValid(x)).map((x) => new Types.ObjectId(x)) } })
      .project({ propertyId: 1, isSupport: 1 }).toArray();
    const talk = new Map(talks.map((c: any) => [String(c._id), c]));
    const began = new Map((await this.db.collection('messages').aggregate([
      { $match: { conversationId: { $in: talks.map((c: any) => c._id) }, type: { $ne: 'system' } } }, { $sort: { createdAt: 1 } },
      { $group: { _id: '$conversationId', first: { $first: '$_id' } } },
    ]).toArray()).map((x: any) => [String(x._id), String(x.first)]));

    const ids = new Set([...views, ...lately, ...inquiries, ...visits, ...bookings, ...halls, ...sent, ...talks].map((x: any) => x.propertyId && String(x.propertyId)).filter((x) => x && Types.ObjectId.isValid(x)));
    const homes = new Map((await this.db.collection('properties').find({ _id: { $in: [...ids].map((x) => new Types.ObjectId(x as string)) } })
      .project({ type: 1, listingType: 1, isStudentFriendly: 1, ownerId: 1, agentId: 1 }).toArray()).map((p: any) => [String(p._id), p]));
    const home = (id: unknown) => ({ property: id ? String(id) : undefined, services: servicesOf(homes.get(String(id))) });
    const ownHome = (id: unknown, w: string) => { const p: any = homes.get(String(id)); return !!p && [p.ownerId, p.agentId].some((x) => x && String(x) === w); };

    const acts: Act[] = [];
    const push = (a: Omit<Act, 'who' | 'at'> & { who: unknown; at: unknown }) => { if (a.who) acts.push({ ...a, who: String(a.who), at: +new Date(a.at as Date) }); };
    // A host opening their own listing isn't a visit
    const view = (w: unknown, id: unknown, at: unknown) => { if (!ownHome(id, String(w))) push({ who: w, at, action: 'view', ...home(id) }); };
    views.forEach((x) => view(x.userId, x.propertyId, x.createdAt));
    lately.forEach((x) => view(x._id, x.propertyId, x.at));
    searches.forEach((x) => { if (wasRealSearch(x.searchQuery, x.searchFilters)) push({ who: x.userId, at: x.createdAt, action: 'search', place: word(x.searchFilters?.city), services: servicesOf({ type: x.searchFilters?.propertyType, listingType: x.searchFilters?.listingType, isStudentFriendly: x.searchFilters?.isStudentFriendly }) }); });
    messages.forEach((x) => {
      const c: any = talk.get(String(x.conversationId));
      if (c?.isSupport) return; // writing to HoroHouse isn't writing to a host
      push({ who: x.senderId, at: x.createdAt, action: 'message', ...home(c?.propertyId) });
      if (c?.propertyId && began.get(String(x.conversationId)) === String(x._id) && !ownHome(c.propertyId, String(x.senderId))) push({ who: x.senderId, at: x.createdAt, action: 'contact', ...home(c.propertyId) });
    });
    inquiries.forEach((x) => push({ who: x.userId, at: x.createdAt, action: 'contact', ...home(x.propertyId) }));
    visits.forEach((x) => push({ who: x.clientId, at: x.createdAt, action: 'contact', ...home(x.propertyId) }));
    [...bookings, ...halls].forEach((x) => push({ who: x.guestId, at: x.createdAt, action: 'booking', kept: !DEAD.includes(x.status), ...home(x.propertyId) }));
    sent.forEach((x) => {
      if (x.action === 'view' && x.userId && ownHome(x.propertyId, String(x.userId))) return;
      const h = home(x.propertyId);
      push({ who: x.userId ?? x.visitorId, at: x.at, action: x.action, property: h.property, services: h.services.length ? h.services : x.service ? [x.service as Service] : [], place: x.place, device: x.device as Device, country: x.country, city: x.city });
    });
    const cut = [views, searches, messages, bookings, sent].some((l) => l.length >= MAX);
    if (cut) this.logger.warn('Audience report cut to the newest records');
    return { acts, cut };
  }

  // ── Test accounts ──────────────────────────────────────────────────────────

  async leftOutList() {
    const rows = await this.leftOut.find().sort({ at: -1 }).lean();
    const users = await this.db.collection('users').find({ _id: { $in: rows.map((r) => r.userId) } }).project({ name: 1, email: 1, phoneNumber: 1 }).toArray();
    return users.map((u: any) => ({ id: String(u._id), name: u.name, contact: u.email ?? u.phoneNumber }));
  }

  async leaveOut(account: string) {
    const v = account.trim().toLowerCase();
    const u = await this.db.collection('users').findOne(v.includes('@') ? { email: v } : { phoneNumber: v.replace(/[^\d+]/g, '') }, { projection: { _id: 1 } });
    if (!u) throw new NotFoundException('No account has this email or phone number');
    await this.leftOut.updateOne({ userId: u._id }, { $setOnInsert: { at: new Date() } }, { upsert: true });
    this.kept.clear();
    return this.leftOutList();
  }

  async putBack(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Unknown account');
    await this.leftOut.deleteOne({ userId: new Types.ObjectId(id) });
    this.kept.clear();
    return this.leftOutList();
  }
}
