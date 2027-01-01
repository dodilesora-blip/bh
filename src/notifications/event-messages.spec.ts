import { Types } from 'mongoose';
import { EmailService } from '../email/email.service';
import { wordsFor } from './broadcast.service';
import { EVENTS, firstName, inCameroon, isEventDay, withName } from './event-calendar';
import { EventMessagesService } from './event-messages.service';

const on = (key: string, y: number) => EVENTS.find((e) => e.key === key)!.on(y);
const at = (iso: string) => new Date(`${iso}:00+01:00`);

describe('the days', () => {
  it('are right for 2027 and 2028', () => {
    const want: Record<string, [string, string]> = {
      'new-year': ['01-01', '01-01'], 'youth-day': ['02-11', '02-11'], valentine: ['02-14', '02-14'], 'womens-day': ['03-08', '03-08'],
      'good-friday': ['03-26', '04-14'], easter: ['03-28', '04-16'], 'labour-day': ['05-01', '05-01'], ascension: ['05-06', '05-25'], 'national-day': ['05-20', '05-20'],
      'mothers-day': ['05-30', '05-28'], 'fathers-day': ['06-20', '06-18'], 'long-holidays': ['07-03', '07-01'], 'back-to-school': ['09-01', '09-06'],
      'eid-al-fitr': ['03-10', '02-27'], 'eid-al-adha': ['05-17', '05-06'], christmas: ['12-25', '12-25'],
    };
    for (const [k, [a, b]] of Object.entries(want)) expect([k, on(k, 2027), on(k, 2028)]).toEqual([k, a, b]);
  });
  it('every day exists for the next twenty years', () => {
    for (let y = 2027; y < 2047; y++) for (const e of EVENTS) expect(`${e.key} ${e.on(y)}`).toMatch(/ (0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
  });
  it('Cameroon is an hour ahead of the server', () => {
    expect(inCameroon(new Date('2026-12-31T23:30:00Z'))).toMatchObject({ year: 2027, day: '01-01', minutes: 30 });
    expect(isEventDay(new Date('2026-12-31T23:30:00Z'))).toBe(true);
    expect(isEventDay(at('2027-04-15T11:00'))).toBe(false);
    expect(isEventDay(at('2027-03-26T11:00'))).toBe(false); // Good Friday is off
  });
});

describe('the words', () => {
  it('fit on a phone, in both languages', () => {
    for (const e of EVENTS) for (const g of [e, e.owner]) for (const l of ['fr', 'en'] as const) {
      if (!g) continue;
      expect(g[l].message.length).toBeLessThanOrEqual(150);
      expect(g[l].title.length).toBeLessThanOrEqual(60);
      expect(withName(g[l].title, 'Christelle').length).toBeLessThanOrEqual(52);
    }
  });
  it('greet by first name only when it is one', () => {
    expect(['Ana Mbarga', 'JEAN', 'marie-claire n.', 'Élodie'].map(firstName)).toEqual(['Ana', 'Jean', 'Marie-Claire', 'Élodie']);
    expect(['+237 699', 'a@b.co', 'Résidence Palm', 'J', '', undefined, 'user12', 'SARL X'].map(firstName)).toEqual(Array(8).fill(''));
  });
  it('change with the language and the kind of account', () => {
    const v = EVENTS.find((e) => e.key === 'valentine')!;
    const t = { fr: v.fr, en: v.en, ownerFr: v.owner!.fr, ownerEn: v.owner!.en };
    expect(wordsFor(t, { name: 'Ana M', role: 'registered_user' })).toMatchObject({ title: 'Joyeuse Saint-Valentin, Ana', lang: 'fr', owner: false });
    expect(wordsFor(t, { name: '6990000', role: 'host', appLanguage: 'en' })).toMatchObject({ title: 'Happy Valentine’s Day', message: v.owner!.en.message });
  });
});

/** Everything in memory: nothing can reach a phone, an inbox or a database */
function build(site = 'https://www.horohouse.com', saved: any[] = []) {
  const done = new Set<string>();
  const startEvent = jest.fn(async (e: any) => { if (e.requestId && done.has(e.requestId)) return false; done.add(e.requestId); return true; });
  const settings: any = {
    find: () => ({ lean: () => ({ exec: async () => saved }) }),
    updateOne: async (f: any, u: any) => { const s = saved.find((x) => x.key === f.key); if (s) Object.assign(s, u.$set); else saved.push({ ...f, ...u.$set }); },
  };
  return { s: new EventMessagesService(settings, { startEvent } as any, { get: () => site } as any), startEvent, saved };
}

describe('sending by itself', () => {
  it('at its hour, once, and never long after', async () => {
    const { s, startEvent } = build();
    await s.run(at('2027-02-14T09:55')); expect(startEvent).not.toHaveBeenCalled();
    await s.run(at('2027-02-14T10:00'));
    expect(startEvent.mock.calls[0][0]).toMatchObject({ requestId: 'event-valentine-2027', until: at('2027-02-15T00:00') });
    const late = build();
    await late.s.run(at('2027-02-14T13:05')); await late.s.run(at('2027-02-15T10:00'));
    expect(late.startEvent).not.toHaveBeenCalled();
  });
  it('never from a developer’s computer', async () => {
    const { s, startEvent } = build('http://localhost:3000');
    await s.run(at('2027-12-25T10:00'));
    expect(startEvent).not.toHaveBeenCalled();
  });
  it('follows what the team changed', async () => {
    const { s, startEvent } = build();
    await s.change('christmas', { on: false });
    await s.run(at('2027-12-25T10:00')); expect(startEvent).not.toHaveBeenCalled();
    const e = await s.change('eid-al-fitr', { date: '2027-03-09', time: '08:30', fr: { title: 'Bonne fête', message: '' } }, at('2027-01-02T10:00'));
    expect(e).toMatchObject({ date: '2027-03-09', time: '08:30', fr: { title: 'Bonne fête', message: EVENTS.find((x) => x.key === 'eid-al-fitr')!.fr.message } });
    await s.run(at('2027-03-09T08:30')); await s.run(at('2027-03-10T13:00'));
    expect(startEvent).toHaveBeenCalledTimes(1);
    await expect(s.change('easter', { date: '2027-02-30' })).rejects.toThrow();
  });
  it('a test goes to one person', async () => {
    const { s, startEvent } = build();
    const me = String(new Types.ObjectId());
    await s.test('easter', me);
    expect(startEvent.mock.calls[0][0]).toMatchObject({ only: me });
  });
});

describe('the email', () => {
  it('has the person’s words, the real site and a way to stop', async () => {
    const s: any = new EmailService({ get: (k: string, d: any) => (k === 'FRONTEND_URL' ? 'http://localhost:3000' : d) } as any);
    const send = jest.fn(async (..._a: any[]) => ({ data: {}, error: null, headers: { 'x-resend-daily-quota': '12' } }));
    s.getResendClient = () => ({ batch: { send } });
    const e = EVENTS[0]; const t = { fr: e.fr, en: e.en };
    const r = await s.sendAdminNotificationBatch([{ email: 'a@b.co', name: 'Ana' }], (p: any) => ({ ...wordsFor(t, p), art: e.art, link: '/explore' }), 'k', async () => undefined);
    expect(r).toEqual({ sent: 1, failed: 0, usedToday: 12 });
    const [m] = send.mock.calls[0][0];
    expect(m.subject).toBe('Bonne année, Ana !');
    expect(m.html).toContain('Voir les logements');
    expect(m.html).toContain('event-messages/stop');
    expect(m.headers['List-Unsubscribe']).toMatch(/^<http.*token=/);
    expect(m.html).not.toContain('localhost:3000');
  });
});
