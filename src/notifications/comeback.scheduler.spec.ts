import { Types } from 'mongoose';
import { ComebackScheduler, comebackMessage } from './comeback.scheduler';

describe('comebackMessage', () => {
  it('puts unread messages first', () => {
    const m = comebackMessage('fr', { unread: 2, newHomes: 9, city: 'Douala', seed: 0 });
    expect(m).toMatchObject({ kind: 'unread', route: '/inbox', title: 'Vous avez 2 messages non lus' });
    expect(comebackMessage('en', { unread: 1, newHomes: 0, seed: 0 }).title).toBe('You have an unread message');
  });

  it('then new homes in their city, from 3 on', () => {
    expect(comebackMessage('fr', { unread: 0, newHomes: 8, city: 'Douala', seed: 0 }))
      .toMatchObject({ kind: 'new_homes', route: '/', title: '8 nouveaux logements à Douala' });
    expect(comebackMessage('fr', { unread: 0, newHomes: 2, city: 'Douala', seed: 0 }).kind).toBe('generic');
    expect(comebackMessage('fr', { unread: 0, newHomes: 8, seed: 0 }).kind).toBe('generic');
  });

  it('otherwise changes the invitation with the seed', () => {
    const titles = new Set([0, 1, 2].map((seed) => comebackMessage('en', { unread: 0, newHomes: 0, seed }).title));
    expect(titles.size).toBe(3);
  });
});

describe('ComebackScheduler.sendBatch', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  const id = new Types.ObjectId();

  function setup(opts: { claimed?: boolean; unread?: number; newHomes?: number } = {}) {
    const userModel: any = {
      aggregate: jest.fn().mockResolvedValue([{ _id: id, lastSeen: new Date('2026-12-18T09:00:00Z'), appLanguage: 'fr', city: 'Douala' }]),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: opts.claimed === false ? 0 : 1 }),
      db: { models: { Conversation: { aggregate: jest.fn().mockResolvedValue(opts.unread ? [{ n: opts.unread }] : []) } } },
    };
    const propertyModel: any = { countDocuments: jest.fn().mockResolvedValue(opts.newHomes ?? 0) };
    const push: any = { sendToUser: jest.fn().mockResolvedValue(undefined) };
    return { s: new ComebackScheduler(userModel, propertyModel, push), userModel, propertyModel, push };
  }

  it('looks for people last seen 3 to 7 days ago, with push and offers on', async () => {
    const { s, userModel } = setup();
    await s.sendBatch(now);
    const pipeline = userModel.aggregate.mock.calls[0][0];
    expect(pipeline[0].$match).toMatchObject({ pushNotifications: { $ne: false }, 'notificationPrefs.offers': { $ne: false } });
    const range = pipeline[2].$match.lastSeen;
    expect(range.$lte.toISOString()).toBe('2026-12-19T10:00:00.000Z');
    expect(range.$gte.toISOString()).toBe('2026-12-15T10:00:00.000Z');
  });

  it('claims the slot, then sends the best reason in their language', async () => {
    const { s, userModel, push } = setup({ newHomes: 5 });
    expect(await s.sendBatch(now)).toBe(1);
    expect(userModel.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ _id: id }),
      { $set: { lastComebackPushAt: now } },
    );
    expect(push.sendToUser).toHaveBeenCalledWith(String(id), expect.objectContaining({
      title: '5 nouveaux logements à Douala',
      data: { route: '/', type: 'comeback', kind: 'new_homes' },
    }));
  });

  it('sends nothing when another run already claimed it', async () => {
    const { s, push } = setup({ claimed: false });
    expect(await s.sendBatch(now)).toBe(0);
    expect(push.sendToUser).not.toHaveBeenCalled();
  });

  it('is off with COMEBACK_PUSHES=off', async () => {
    const { s, userModel } = setup();
    process.env.COMEBACK_PUSHES = 'off';
    await s.run();
    delete process.env.COMEBACK_PUSHES;
    expect(userModel.aggregate).not.toHaveBeenCalled();
  });
});
