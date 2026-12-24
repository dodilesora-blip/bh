import { Types } from 'mongoose';
import { InquiryService } from './inquiry.service';

const ME = new Types.ObjectId();
const OTHER = String(new Types.ObjectId());
const as = (role: string) => ({ _id: ME, role }) as any;

function build() {
  const query: any[] = [];
  const chain = { populate: () => chain, sort: () => chain, skip: () => chain, limit: () => chain, exec: () => Promise.resolve([]) };
  const inquiryModel: any = {
    find: jest.fn((q: any) => { query.push(q); return chain; }),
    countDocuments: jest.fn(() => Promise.resolve(0)),
    aggregate: jest.fn((stages: any[]) => { query.push(stages[0].$match); return Promise.resolve([]); }),
  };
  const service = new InquiryService(inquiryModel, {} as any, {} as any, {} as any, {} as any);
  return { service, query };
}
const str = (q: any) => JSON.parse(JSON.stringify(q));

describe('who can list which inquiries', () => {
  it.each(['agent', 'landlord', 'host'])('a %s sees the ones they received', async (role) => {
    const { service, query } = build();
    await service.findAll({}, {}, as(role));
    expect(str(query[0])).toEqual({ agentId: String(ME) });
  });

  it.each(['registered_user', 'student', 'guest'])('a %s sees the ones they sent (hosts and students used to see everyone\'s)', async (role) => {
    const { service, query } = build();
    await service.findAll({}, {}, as(role));
    expect(str(query[0])).toEqual({ userId: String(ME) });
  });

  it("can't read someone else's by passing their id", async () => {
    const { service, query } = build();
    await service.findAll({ agentId: OTHER, userId: OTHER } as any, {}, as('agent'));
    expect(str(query[0])).toEqual({ agentId: String(ME) });
  });

  it('an agent can list the ones they sent themselves', async () => {
    const { service, query } = build();
    await service.findAll({ userId: String(ME) } as any, {}, as('agent'));
    expect(str(query[0])).toEqual({ userId: String(ME) });
  });

  it('admins see everything, and can filter by anyone', async () => {
    const { service, query } = build();
    await service.findAll({}, {}, as('admin'));
    await service.findAll({ agentId: OTHER } as any, {}, as('admin'));
    expect(str(query[0])).toEqual({});
    expect(str(query[1])).toEqual({ agentId: OTHER });
  });

  it('stats use the same limits', async () => {
    const { service, query } = build();
    await service.getInquiryStats(as('host'));
    expect(str(query[0])).toEqual({ agentId: String(ME) });
  });
});

describe('answering an inquiry', () => {
  const ASKER = new Types.ObjectId(); const HOME = new Types.ObjectId();
  function one() {
    const doc: any = { _id: new Types.ObjectId(), agentId: ME, userId: ASKER, propertyId: HOME, message: 'Is it free?', status: 'pending', save: jest.fn(async () => doc), populate: jest.fn(async () => doc) };
    const notify = jest.fn(async () => undefined);
    const service = new InquiryService({ findById: jest.fn(async () => doc) } as any, {} as any, {} as any, {} as any, {} as any);
    Object.assign(service as any, { historyService: { logActivity: jest.fn(async () => undefined) }, notificationsService: { createInquiryResponseNotification: notify } });
    return { doc, notify, service };
  }

  it('saves the answer and tells the person who asked', async () => {
    const { doc, notify, service } = one();
    await service.update('x', { response: '  Yes, it is.  ' } as any, as('agent'));
    expect(doc).toMatchObject({ response: 'Yes, it is.', status: 'responded' });
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("can't change the question, who asked or the listing", async () => {
    const { doc, service } = one();
    await service.update('x', { response: 'Yes', message: 'changed', userId: OTHER, propertyId: OTHER } as any, as('agent'));
    expect(doc).toMatchObject({ message: 'Is it free?', userId: ASKER, propertyId: HOME });
  });

  it('closing it is not announced as an answer', async () => {
    const { doc, notify, service } = one();
    await service.update('x', { status: 'closed' } as any, as('agent'));
    expect(doc.status).toBe('closed');
    expect(notify).not.toHaveBeenCalled();
  });

  it('refuses an unknown status, and anyone but the person asked', async () => {
    await expect(one().service.update('x', { status: 'RESPONDED' } as any, as('agent'))).rejects.toThrow('Unknown status');
    await expect(one().service.update('x', { response: 'Yes' } as any, { _id: new Types.ObjectId(), role: 'agent' } as any)).rejects.toThrow('Access denied');
  });

  it('never sends whole accounts', async () => {
    const { doc, service } = one();
    await service.update('x', { status: 'closed' } as any, as('agent'));
    for (const p of doc.populate.mock.calls[0][0].filter((x: any) => x.path !== 'propertyId')) expect(p.select).toBe('name email phoneNumber profilePicture');
  });
});
