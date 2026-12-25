import { Types } from 'mongoose';
import { leftByNight, roomsTaken } from './rooms-left';
import { RoomsService } from './rooms.service';

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const stay = (a: string, b: string) => ({ checkIn: d(a), checkOut: d(b) });
const left = (blocks: any[], stays: any[], capacity: number) => leftByNight(roomsTaken(blocks, stays, capacity, d('2027-01-01'), d('2027-01-10')), capacity);

describe('rooms left', () => {
  it('counts each night on its own, and frees the check-out day', () => {
    expect(left([], [stay('2027-01-02', '2027-01-04'), stay('2027-01-03', '2027-01-05')], 5)).toEqual({ '2027-01-02': 4, '2027-01-03': 3, '2027-01-04': 4 });
  });
  it('takes out the rooms a host sold elsewhere, or all of them', () => {
    expect(left([{ from: d('2027-01-02'), to: d('2027-01-03'), units: 2 }], [stay('2027-01-02', '2027-01-03')], 5)).toEqual({ '2027-01-02': 2 });
    expect(left([{ from: d('2027-01-02'), to: d('2027-01-03') }], [], 5)).toEqual({ '2027-01-02': 0 });
  });
  it('never goes below zero, and only looks at the dates asked for', () => {
    expect(left([{ from: d('2026-12-30'), to: d('2027-01-02'), units: 4 }], [stay('2026-12-30', '2027-01-02')], 3)).toEqual({ '2027-01-01': 0 });
  });
  it('reads bookings with an hour in them', () => {
    expect(left([], [{ checkIn: '2027-01-02T14:00:00Z', checkOut: '2027-01-03T11:00:00Z' }], 2)).toEqual({ '2027-01-02': 1 });
  });
});

describe('booking the last rooms', () => {
  const RID = new Types.ObjectId().toString();
  const service = (room: any, bookings: any[]) => new RoomsService(
    { findById: () => ({ exec: async () => ({ _id: RID, unavailableDates: [], ...room }) }) } as any,
    { find: () => ({ select: () => ({ lean: () => ({ exec: async () => bookings }) }) }) } as any, {} as any, {} as any);
  const range = [d('2027-01-02'), d('2027-01-04')] as const;

  it('lets the last room go, then refuses', async () => {
    await expect(service({ quantity: 2 }, [stay('2027-01-01', '2027-01-05')]).assertRoomDatesAvailable(RID, ...range)).resolves.toBeUndefined();
    await expect(service({ quantity: 2 }, [stay('2027-01-01', '2027-01-03'), stay('2027-01-02', '2027-01-05')]).assertRoomDatesAvailable(RID, ...range)).rejects.toThrow('All 2 rooms');
  });
  it('two stays that don’t overlap each other leave a room free', async () => {
    await expect(service({ quantity: 2 }, [stay('2027-01-01', '2027-01-03'), stay('2027-01-03', '2027-01-05')]).assertRoomDatesAvailable(RID, ...range)).resolves.toBeUndefined();
  });
  it('counts rooms the host took out', async () => {
    const block = { from: d('2027-01-02'), to: d('2027-01-03'), units: 1 };
    await expect(service({ quantity: 2, unavailableDates: [block] }, []).assertRoomDatesAvailable(RID, ...range)).resolves.toBeUndefined();
    await expect(service({ quantity: 2, unavailableDates: [block] }, [stay('2027-01-02', '2027-01-04')]).assertRoomDatesAvailable(RID, ...range)).rejects.toThrow('All 2 rooms');
  });
  it('tells guests what is left without calling partly closed nights full', async () => {
    const block = { from: d('2027-01-02'), to: d('2027-01-03'), units: 1 };
    const r = await service({ quantity: 3, unavailableDates: [block] }, [stay('2027-01-02', '2027-01-04')]).getRoomAvailability(RID, ...range);
    expect(r).toMatchObject({ available: true, unavailableDates: [], bookedRanges: [], capacity: 3, left: { '2027-01-02': 1, '2027-01-03': 2 } });
  });
});
