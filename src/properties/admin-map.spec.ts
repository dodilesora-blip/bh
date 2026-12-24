// The admin's map gets every listing, whatever its status, and only what a pin needs.
import { PropertiesService } from './properties.service';

describe('admin map', () => {
  it('asks for all listings with a light set of fields', async () => {
    const rows = [{ _id: '1', approvalStatus: 'pending' }, { _id: '2', approvalStatus: 'rejected', isActive: false }];
    const chain: any = {};
    for (const step of ['populate', 'sort', 'limit', 'lean']) chain[step] = jest.fn(() => chain);
    chain.exec = async () => rows;
    const svc: any = Object.create(PropertiesService.prototype);
    svc.propertyModel = { find: jest.fn(() => chain) };

    expect(await svc.getAdminMap()).toEqual({ properties: rows, total: 2 });
    const [filter, fields] = svc.propertyModel.find.mock.calls[0];
    expect(filter).toEqual({});
    expect(fields).toMatchObject({ location: 1, approvalStatus: 1, images: { $slice: 1 } });
    // Never the check-in guide (door codes, Wi-Fi) or the calendar
    expect(Object.keys(fields)).not.toEqual(expect.arrayContaining(['checkInGuide']));
    expect(fields).not.toHaveProperty('unavailableDates');
    expect(chain.populate).toHaveBeenCalledWith('ownerId', 'name email phoneNumber profilePicture');
  });
});
