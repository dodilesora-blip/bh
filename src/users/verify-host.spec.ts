import { UsersService } from './users.service';
import { NotificationsService } from '../notifications/notifications.service';

const ID = '507f1f77bcf86cd799439011';

function setup(status = 'pending') {
  const chain = (value: any) => ({ select: () => chain(value), exec: async () => value });
  const model = {
    findOne: () => chain({ hostProfile: { verificationStatus: status } }),
    findByIdAndUpdate: jest.fn(() => chain({})),
  };
  const notifications = { create: jest.fn().mockResolvedValue({}) };
  const service = new UsersService(model as any, {} as any, { get: () => undefined } as any, {} as any, notifications as any);
  return { service, notifications };
}

describe('verifyHost', () => {
  it('gets the notifications service from Nest', () => {
    expect(Reflect.getMetadata('design:paramtypes', UsersService)).toContain(NotificationsService);
  });

  it('tells the host they were approved', async () => {
    const { service, notifications } = setup();
    await service.verifyHost(ID, 'approve');
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ userId: ID, title: expect.stringContaining('verified') }));
  });

  it('gives the reason when refused', async () => {
    const { service, notifications } = setup();
    await service.verifyHost(ID, 'reject', 'The photo is blurry');
    expect(notifications.create.mock.calls[0][0].message).toContain('The photo is blurry');
  });

  it('says nothing when there was nothing to decide', async () => {
    const { service, notifications } = setup('verified');
    await expect(service.verifyHost(ID, 'approve')).rejects.toThrow();
    expect(notifications.create).not.toHaveBeenCalled();
  });
});
