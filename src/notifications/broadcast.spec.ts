import { Types } from 'mongoose';
import { EmailService } from '../email/email.service';
import { BroadcastService, REAL_EMAIL } from './broadcast.service';
import { PushNotificationsService } from './push-notifications.service';

const q = (v: any) => { const o: any = { sort: () => o, limit: () => o, select: () => o, lean: () => o, exec: () => Promise.resolve(v), then: (a: any, b: any) => Promise.resolve(v).then(a, b) }; return o; };
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ _id: new Types.ObjectId(String(i + 1).padStart(24, '0')), email: `p${i}@mail.com`, name: 'Ana', pushTokens: [{ token: `ExponentPushToken[${i}]` }] }));

/** Everything in memory: nothing here can reach a phone, an inbox or a database */
function build(users: any[], over: { push?: any; email?: any } = {}) {
  const jobs: any[] = [];
  const notes: any[] = [];
  const set = (j: any, u: any) => {
    Object.assign(j, u.$set ?? {});
    for (const [k, v] of Object.entries(u.$inc ?? {})) j[k] = (j[k] ?? 0) + (v as number);
    for (const [k, v] of Object.entries(u.$push ?? {})) j[k] = [...(j[k] ?? []), ...(v as any).$each];
    return j;
  };
  const jobModel: any = {
    create: async (d: any) => { const j = { _id: new Types.ObjectId(), status: 'sending', phonesSent: 0, phonesFailed: 0, phonesGone: 0, emailsSent: 0, emailsFailed: 0, tries: 0, tickets: [], createdAt: new Date(), ...d }; jobs.push(j); return { ...j, toObject: () => j }; },
    findOne: (f: any) => q(jobs.find((j) => (f.requestId ? j.requestId === f.requestId : j.title === f.title && j.message === f.message && j.createdAt > f.createdAt.$gt)) ?? null),
    findById: (id: any) => q(jobs.find((j) => String(j._id) === String(id)) ?? null),
    findOneAndUpdate: (f: any, u: any) => {
      const now = new Date();
      const j = f._id ? jobs.find((x) => String(x._id) === String(f._id) && x.owner === f.owner && x.status === f.status)
        : jobs.find((x) => x.site === f.site && ((x.status === 'sending' && x.lockedUntil < now) || (x.status === 'waiting' && x.resumeAt <= now)));
      return q(j ? { ...set(j, u) } : null);
    },
    updateOne: async (f: any, u: any) => { const j = jobs.find((x) => String(x._id) === String(f._id) && (!f.owner || x.owner === f.owner)); if (j) set(j, u); },
  };
  const userModel: any = {
    countDocuments: async () => users.length,
    distinct: async () => users.flatMap((u) => u.pushTokens.map((t: any) => t.token)),
    find: (f: any) => { let max = 0; const o: any = { sort: () => o, limit: (n: number) => { max = n; return o; }, select: () => o, lean: () => o, exec: async () => users.filter((u) => !f.$and?.[1]?._id || String(u._id) > String(f.$and[1]._id.$gt)).slice(0, max) }; return o; },
  };
  const noteModel: any = { find: () => q([]), insertMany: async (r: any[]) => { notes.push(...r); return r.map((x) => ({ ...x, toObject: () => x })); } };
  const push: any = {
    sendMany: jest.fn(async (p: any[]) => ({ tickets: p.map((x) => ({ id: `t-${x.token}`, token: x.token })), failed: 0, gone: 0 })),
    receipts: jest.fn(async () => ({ failed: 0, gone: 0, unknown: [] })), ...over.push,
  };
  const email: any = { sendAdminNotificationBatch: jest.fn(async (r: any[]) => ({ sent: r.length, failed: 0 })), ...over.email };
  const s = new BroadcastService(jobModel, userModel, noteModel, { sendNotificationToUser: jest.fn() } as any, push, email, { get: () => 'https://x.test' } as any);
  s.pause = async () => undefined;
  return { s, jobs, notes, push, email };
}
const admin = String(new Types.ObjectId());
const msg = (o: any = {}) => ({ target: 'all', title: 'Joyeux Noël', message: 'Bonnes fêtes', channel: 'both', ...o }) as any;
/** start() sends in the background: wait until that run is over */
const settle = async (s: any) => { await new Promise((r) => setImmediate(r)); for (let i = 0; i < 500 && s.running; i++) await new Promise((r) => setImmediate(r)); };

describe('a message to everyone', () => {
  it('answers before anything is sent, then reaches every phone and every address once', async () => {
    const { s, jobs, notes, push, email } = build(people(250));
    const r = await s.start(admin, msg());
    expect(r).toMatchObject({ people: 250, phones: 250, emails: 250, phonesSent: 0, already: false });
    expect(push.sendMany).not.toHaveBeenCalled();
    await settle(s);
    expect(jobs[0]).toMatchObject({ status: 'done', phonesSent: 250, emailsSent: 250 });
    expect(notes).toHaveLength(250);
    expect(new Set(push.sendMany.mock.calls.flatMap((c: any) => c[0].map((p: any) => p.token))).size).toBe(250);
    expect(new Set(email.sendAdminNotificationBatch.mock.calls.flatMap((c: any) => c[0].map((p: any) => p.email))).size).toBe(250);
  });

  it('pressing Send again does not send again', async () => {
    const { s, jobs, push } = build(people(3));
    await s.start(admin, msg({ requestId: 'a' }));
    expect(await s.start(admin, msg({ requestId: 'a' }))).toMatchObject({ already: true });
    await settle(s);
    const plain = build(people(3));
    await plain.s.start(admin, msg());
    expect(await plain.s.start(admin, msg())).toMatchObject({ already: true });
    expect(jobs).toHaveLength(1);
    expect(push.sendMany).toHaveBeenCalledTimes(1);
  });

  it('a daily email limit pauses it, and it goes on where it stopped', async () => {
    let left = 125;
    const got: string[] = [];
    const { s, jobs } = build(people(250), { email: { sendAdminNotificationBatch: async (r: any[]) => {
      if (r.length > left) return { sent: 0, failed: 0, wait: 'daily' };
      left -= r.length; got.push(...r.map((x) => x.email)); return { sent: r.length, failed: 0 };
    } } });
    await s.start(admin, msg({ channel: 'email' }));
    await settle(s);
    expect(jobs[0]).toMatchObject({ status: 'waiting', why: 'daily_limit', emailsSent: 120, tries: 0 });
    left = 1000; jobs[0].resumeAt = new Date(0);
    await s.work();
    expect(jobs[0]).toMatchObject({ status: 'done', emailsSent: 250 });
    expect(new Set(got).size).toBe(250);
    expect(got).toHaveLength(250);
  });

  it('when Expo is down it tries the same phones again later', async () => {
    let down = true;
    const { s, jobs } = build(people(5), { push: { sendMany: async (p: any[]) => (down ? { tickets: [], failed: 0, gone: 0, unreachable: true } : { tickets: p.map((x) => ({ id: x.token, token: x.token })), failed: 0, gone: 0 }) } });
    await s.start(admin, msg({ channel: 'push' }));
    await settle(s);
    expect(jobs[0]).toMatchObject({ status: 'waiting', phonesSent: 0 });
    down = false; jobs[0].resumeAt = new Date(0);
    await s.work();
    expect(jobs[0]).toMatchObject({ status: 'done', phonesSent: 5 });
  });

  it('stopped means nothing more goes out', async () => {
    const h: any = build(people(250), { push: { sendMany: jest.fn(async () => { await h.s.stop(String(h.jobs[0]._id)); return { tickets: [], failed: 0, gone: 0 }; }) } });
    await h.s.start(admin, msg());
    await settle(h.s);
    expect(h.jobs[0].status).toBe('stopped');
    expect(h.push.sendMany).toHaveBeenCalledTimes(1);
    expect(h.email.sendAdminNotificationBatch).not.toHaveBeenCalled();
  });

  it('made-up test addresses are left out', () => {
    const ok = (e: string) => REAL_EMAIL[0].email.$regex!.test(e) && !REAL_EMAIL[1].email.$not!.test(e);
    expect(['ana@gmail.com', 'jo.b@mail.example.co'].map(ok)).toEqual([true, true]);
    expect(['host1@example.com', 'a@b.test', 'nope', 'a b@c.com'].map(ok)).toEqual([false, false, false, false]);
  });
});

describe('phones', () => {
  function phones(send: (m: any[]) => Promise<any[]>) {
    const devices: any = { removeInvalidTokens: jest.fn() };
    const p: any = new PushNotificationsService({ db: { models: {} } } as any, devices);
    p.ExpoClass = { isExpoPushToken: (t: string) => t.startsWith('Expo') };
    p.expo = { chunkPushNotifications: (m: any[]) => [m], sendPushNotificationsAsync: jest.fn(send) };
    return { p, devices };
  }
  const list = ['Expo1', 'Expo2', 'Expo3', 'bad'].map((token) => ({ userId: 'x', token }));
  const now = async () => undefined;

  it('one bad phone does not keep the others from getting it', async () => {
    const { p } = phones(async (m) => {
      if (m.length > 1) throw Object.assign(new Error('x'), { statusCode: 400 });
      if (m[0].to === 'Expo2') throw Object.assign(new Error('x'), { statusCode: 400, code: 'WRONG' });
      return [{ status: 'ok', id: m[0].to }];
    });
    const r = await p.sendMany(list, { title: 'Hi 🎄', body: 'b' }, now);
    expect(r.tickets.map((t: any) => t.token)).toEqual(['Expo1', 'Expo3']);
    expect(r).toMatchObject({ failed: 2, why: 'WRONG' });
  });

  it('a short failure is tried again; a long one is reported', async () => {
    let n = 0;
    const a = phones(async (m) => { if (n++ < 2) throw new Error('network'); return m.map((x) => ({ status: 'ok', id: x.to })); });
    expect((await a.p.sendMany(list, { title: 't', body: 'b' }, now)).tickets).toHaveLength(3);
    const b = phones(async () => { throw new Error('network'); });
    expect(await b.p.sendMany(list, { title: 't', body: 'b' }, now)).toMatchObject({ unreachable: true, tickets: [] });
  });

  it('forgets phones where the app was removed', async () => {
    const { p, devices } = phones(async (m) => m.map((x) => (x.to === 'Expo1' ? { status: 'error', message: '', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: x.to })));
    expect(await p.sendMany(list, { title: 't', body: 'b' }, now)).toMatchObject({ gone: 1 });
    expect(devices.removeInvalidTokens).toHaveBeenCalledWith(['Expo1']);
  });
});

describe('emails', () => {
  function mail(answer: () => any) {
    const s: any = new EmailService({ get: (k: string, d: any) => (k === 'FRONTEND_URL' ? 'http://localhost:3000' : d) } as any);
    const send = jest.fn(async (..._a: any[]) => answer());
    s.getResendClient = () => ({ batch: { send } });
    return { s, send };
  }
  const two = [{ email: 'a@b.co', name: 'Ana', appLanguage: 'fr' }, { email: 'c@d.co', name: 'Bob' }];
  const text = { title: 'Noël', message: 'Hello', link: '/essentials' };
  const now = async () => undefined;

  it('each person gets their own, in their language, with links to the real site', async () => {
    const { s, send } = mail(() => ({ data: { data: [{}, {}] }, error: null }));
    expect(await s.sendAdminNotificationBatch(two, text, 'k', now)).toEqual({ sent: 2, failed: 0 });
    const [mails, opts] = send.mock.calls[0];
    expect(mails.map((m: any) => m.to)).toEqual(['a@b.co', 'c@d.co']);
    expect(mails[0].text).toContain('Bonjour Ana');
    expect(mails[1].text).toContain('Hi Bob');
    expect(JSON.stringify(mails)).not.toContain('localhost');
    expect(mails[0].text).toContain('https://www.horohouse.com/essentials');
    expect(opts.idempotencyKey).toMatch(/^k-/);
  });

  it('too fast: waits and tries again. Daily limit: says so', async () => {
    let n = 0;
    const a = mail(() => (n++ < 2 ? { data: null, error: { name: 'rate_limit_exceeded' } } : { data: {}, error: null }));
    expect(await a.s.sendAdminNotificationBatch(two, text, 'k', now)).toEqual({ sent: 2, failed: 0 });
    const b = mail(() => ({ data: null, error: { name: 'daily_quota_exceeded' } }));
    expect(await b.s.sendAdminNotificationBatch(two, text, 'k', now)).toMatchObject({ sent: 0, wait: 'daily' });
    expect(b.send).toHaveBeenCalledTimes(1);
  });
});

describe('the message of a big day', () => {
  const texts = { fr: { title: 'Joyeux Noël{name} !', message: 'Bonnes fêtes' }, en: { title: 'Merry Christmas{name}!', message: 'Enjoy' }, ownerFr: { title: 'Merci{name}', message: 'Merci d’accueillir' } };
  const soon = () => new Date(Date.now() + 3_600_000);

  it('everyone gets their own words, and only once', async () => {
    const users = people(3).map((u, i) => ({ ...u, ...[{}, { appLanguage: 'en', name: 'Bob' }, { role: 'host' }][i] }));
    const { s, notes, push, jobs } = build(users);
    expect(await s.startEvent({ event: 'christmas', requestId: 'event-christmas-2027', texts, until: soon() })).toBe(true);
    await settle(s);
    expect(await s.startEvent({ event: 'christmas', requestId: 'event-christmas-2027', texts, until: soon() })).toBe(false);
    expect(push.sendMany.mock.calls[0][0].map((p: any) => [p.own.title, p.own.data.route])).toEqual([['Joyeux Noël, Ana !', '/explore'], ['Merry Christmas, Bob!', '/explore'], ['Merci, Ana', '/hosting']]);
    expect(notes.map((n) => n.title)).toEqual(['Joyeux Noël, Ana !', 'Merry Christmas, Bob!', 'Merci, Ana']);
    expect(jobs[0].status).toBe('done');
  });

  it('what is left at midnight is not sent the next day', async () => {
    const { s, jobs, email } = build(people(5), { email: { sendAdminNotificationBatch: jest.fn(async () => ({ sent: 0, failed: 0, wait: 'daily' })) } });
    await s.startEvent({ event: 'christmas', texts, until: soon() });
    await settle(s);
    expect(jobs[0]).toMatchObject({ status: 'waiting', why: 'daily_limit' });
    const asked = email.sendAdminNotificationBatch.mock.calls.length;
    jobs[0].until = new Date(0); jobs[0].resumeAt = new Date(0);
    await s.work();
    expect(jobs[0]).toMatchObject({ status: 'failed', why: 'too_late' });
    expect(email.sendAdminNotificationBatch).toHaveBeenCalledTimes(asked);
  });

  it('on the free email plan, most of the day’s emails are kept for codes and bookings', async () => {
    const run = async (answer: any) => { const b = build(people(250), { email: { sendAdminNotificationBatch: async (r: any[]) => ({ sent: r.length, failed: 0, ...answer }) } }); await b.s.startEvent({ event: 'x', texts, until: soon() }); await settle(b.s); return b.jobs[0]; };
    expect(await run({ usedToday: 5 })).toMatchObject({ status: 'done', emailsSent: 50, why: 'free_plan' });
    expect(await run({})).toMatchObject({ status: 'done', emailsSent: 250 });
  });
});
