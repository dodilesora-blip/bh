import { PropertiesService } from './properties.service';

/** The service without its database: counts how often the lists are really read */
function make(fail = false) {
  const s: any = Object.create(PropertiesService.prototype);
  s.cache = new Map();
  s.logger = { log() {}, warn() {}, error() {} };
  s.reads = 0;
  s.buildBaseListQuery = (f: any) => ({ ...f });
  s.applyDateFilter = async () => {};
  s.attachDateQuotes = async () => {};
  s.fireAnalytics = jest.fn();
  s.readList = async () => { s.reads++; if (s.fail) throw new Error('down'); return [{ _id: 'a' }]; };
  s.propertyModel = { countDocuments: async () => 1 };
  s.fail = fail;
  return s;
}

describe('public lists', () => {
  it('reads once for people asking the same thing together', async () => {
    const s = make();
    const answers = await Promise.all([1, 2, 3].map(() => s.findAll({ city: 'Douala' }, { limit: 10 })));
    expect(s.reads).toBe(1);
    expect(answers[2]).toEqual({ properties: [{ _id: 'a' }], total: 1, page: 1, totalPages: 1 });
    await s.findAll({ city: 'Yaoundé' }, { limit: 10 });
    await s.findAll({ city: 'Douala' }, { limit: 10, page: 2 });
    expect(s.reads).toBe(3);
  });

  it('never shares dated searches or the lists with hidden homes', async () => {
    const s = make();
    const dated = { checkIn: new Date('2027-01-01'), checkOut: new Date('2027-01-03') };
    await s.findAll(dated, {}); await s.findAll(dated, {});
    await s.findAll({}, { includeInactive: true }); await s.findAll({}, { includeInactive: true });
    expect(s.reads).toBe(4);
  });

  it('reads again after a listing changes, and after a failure', async () => {
    const s = make();
    await s.findAll({}, {}); s.cacheInvalidate('home_'); await s.findAll({}, {});
    expect(s.reads).toBe(2);
    const broken = make(true);
    await expect(broken.findAll({}, {})).rejects.toThrow('down');
    broken.fail = false;
    await expect(broken.findAll({}, {})).resolves.toMatchObject({ total: 1 });
  });

  it('still notes each signed-in search', async () => {
    const s = make();
    await s.findAll({}, {}, { _id: 'u1' }); await s.findAll({}, {}, { _id: 'u2' });
    expect(s.fireAnalytics).toHaveBeenCalledTimes(2);
  });

  it('keeps at most 100 searches', async () => {
    const s = make();
    for (let i = 0; i < 130; i++) await s.findAll({ city: `c${i}` }, {});
    expect([...s.cache.keys()].filter((k: string) => k.startsWith('list_')).length).toBeLessThanOrEqual(100);
  });
});
