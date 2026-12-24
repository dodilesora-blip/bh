import { ForbiddenException } from '@nestjs/common';
import { HistoryController } from '../history/history.controller';
import { ListingBoostService } from '../payments/services/listing-boost.service';
import { UsersController } from '../users/users.controller';

// Anyone can pick the agent or landlord role, so these routes also check whose data it is
const ME = '64b000000000000000000001';
const OTHER = '64b000000000000000000002';
const LISTING = '64b0000000000000000000aa';
const as = (role: string, id = ME) => ({ user: { id, role } });

describe('private figures stay with their owner', () => {
  const history = {
    managesProperty: jest.fn(async (id: string) => id === ME),
    getPropertyAnalytics: jest.fn(async () => 'numbers'),
    getAgentAnalytics: jest.fn(async () => 'numbers'),
  };
  const h = new HistoryController(history as any);

  it('listing numbers: its owner, its agent or an admin', async () => {
    await expect(h.getPropertyAnalytics(as('agent'), LISTING)).resolves.toBe('numbers');
    await expect(h.getPropertyAnalytics(as('agent', OTHER), LISTING)).rejects.toThrow(ForbiddenException);
    await expect(h.getPropertyAnalytics(as('admin', OTHER), LISTING)).resolves.toBe('numbers');
  });

  it('agent numbers: that agent or an admin', async () => {
    await expect(h.getAgentAnalytics(as('agent'), ME)).resolves.toBe('numbers');
    await expect(h.getAgentAnalytics(as('agent'), OTHER)).rejects.toThrow(ForbiddenException);
    await expect(h.getAgentAnalytics(as('admin'), OTHER)).resolves.toBe('numbers');
  });

  it('rent income: that landlord or an admin', async () => {
    const c: any = Object.create(UsersController.prototype);
    c.usersService = { getLandlordStats: jest.fn(async () => 'income') };
    await expect(c.getLandlordStats(ME, as('landlord'))).resolves.toBe('income');
    await expect(c.getLandlordStats(OTHER, as('landlord'))).rejects.toThrow(ForbiddenException);
    await expect(c.getLandlordStats(OTHER, as('admin'))).resolves.toBe('income');
  });

  it('boost history: only the boosts you paid for, all of them for an admin', async () => {
    const find = jest.fn((_: any) => ({ sort: () => ({ exec: async () => [] }) }));
    const s: any = Object.create(ListingBoostService.prototype);
    s.listingBoostModel = { find };
    await s.getPropertyBoosts(LISTING, as('host').user);
    await s.getPropertyBoosts(LISTING, as('admin').user);
    expect(String(find.mock.calls[0][0].userId)).toBe(ME);
    expect(find.mock.calls[1][0]).not.toHaveProperty('userId');
  });
});
