import { GoneException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PaymentsController } from '../payments/controllers/payments.controller';
import { ComparisonService } from './comparison.service';
import { WITHOUT_PRIVATE } from './private-fields';
import { PropertySchema } from './schemas/property.schema';

const HIDDEN = ['externalCalendars', 'icalExportToken', 'contactPhone', 'contactWhatsApp', 'contactEmail'];

describe('private listing fields', () => {
  it('are all left out, under their real names', () => {
    expect(WITHOUT_PRIVATE.split(' ').sort()).toEqual(HIDDEN.map((f) => `-${f}`).sort());
    for (const f of HIDDEN) expect(PropertySchema.path(f)).toBeDefined();
  });
});

describe('comparisons', () => {
  const user: any = { _id: new Types.ObjectId(), role: 'registered_user' };
  const id = () => new Types.ObjectId().toString();
  const setup = (found: any[], comparison?: any) => {
    const populate = jest.fn().mockResolvedValue({});
    const Model: any = function (this: any, d: any) { Object.assign(this, d, { save: async () => ({ _id: 'c', populate }) }); };
    const query: any = { populate: jest.fn(() => query), then: (ok: any) => ok(comparison) };
    Model.findById = jest.fn(() => query);
    const find = jest.fn().mockResolvedValue(found);
    return { populate, find, query, service: new ComparisonService(Model, { find } as any, {} as any, { logActivity: jest.fn() } as any) };
  };

  it('take online listings only and show chosen fields only', async () => {
    const { service, find, populate } = setup([{}]);
    await service.create({ name: 'a', propertyIds: [id()] }, user);
    expect(find.mock.calls[0][0]).toMatchObject({ isActive: true, approvalStatus: 'approved' });
    const fields = populate.mock.calls[0][1].split(' ');
    for (const f of HIDDEN) expect(fields).not.toContain(f);
  });

  it('refuse a listing that is not online', async () => {
    await expect(setup([]).service.create({ name: 'a', propertyIds: [id()] }, user)).rejects.toThrow('not found');
  });

  it('open for their owner, not for someone else, always with chosen fields', async () => {
    const mine = { userId: { _id: user._id, name: 'x' }, viewsCount: 0, save: jest.fn() };
    const a = setup([], mine);
    await expect(a.service.findOne('c', user)).resolves.toBe(mine);
    expect(a.query.populate.mock.calls[0]).toEqual(['propertyIds', expect.stringMatching(/^title /)]);
    await expect(setup([], { ...mine, userId: { _id: new Types.ObjectId() } }).service.findOne('c', user)).rejects.toThrow('Access denied');
  });

  it('cannot be handed to another account through an update', async () => {
    const doc: any = { userId: user._id, name: 'old' };
    doc.save = async () => ({ populate: async () => doc });
    const { service } = setup([], doc);
    await service.update('c', { name: 'new', userId: 'someone', shareToken: 'x' } as any, user);
    expect(doc.name).toBe('new');
    expect(doc.userId).toBe(user._id);
    expect(doc.shareToken).toBeUndefined();
  });
});

it('POST /payments/initialize is closed', () => {
  expect(() => new PaymentsController({} as any).initializePayment()).toThrow(GoneException);
});
