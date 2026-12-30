import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateOwnProfileDto } from '../users/dto';
import { ReviewsService } from './reviews.service';

const ME = '507f1f77bcf86cd799439081';
const lean = (v: any) => ({ select: () => ({ lean: () => ({ exec: () => Promise.resolve(v) }) }) });

function build(homes: any[], ratings: Record<string, any>) {
  const reviewModel: any = {
    aggregate: jest.fn(([{ $match }]: any[]) => Promise.resolve([ratings[$match.$or ? 'host' : 'guest']].filter(Boolean))),
  };
  const bookingModel: any = { countDocuments: jest.fn().mockResolvedValue(3) };
  const service = new ReviewsService(reviewModel, { find: () => lean(homes) } as any, {} as any, bookingModel, {} as any, {} as any);
  return { service, reviewModel, bookingModel };
}

describe('numbers on a public profile', () => {
  it('keeps opinions as a guest and as a host apart, published ones only', async () => {
    const { service, reviewModel, bookingModel } = build(
      [
        { _id: 'a', createdAt: '2026-05-01', isActive: true },
        { _id: 'b', createdAt: '2026-01-10', isActive: true },
        { _id: 'gone', createdAt: '2025-01-01', isActive: false },
      ],
      { guest: { count: 2, average: 4.5 }, host: { count: 3, average: 4.6666 } },
    );
    const r = await service.getPersonActivity(ME);
    expect(r).toEqual({
      trips: 3,
      asGuest: { count: 2, average: 4.5 },
      asHost: { count: 3, average: 4.67 },
      hostingSince: new Date('2026-01-10'),
    });
    expect(bookingModel.countDocuments).toHaveBeenCalledWith(expect.objectContaining({ status: 'completed' }));
    for (const [[{ $match }]] of reviewModel.aggregate.mock.calls) {
      expect($match).toEqual(expect.objectContaining({ isActive: true, isPublished: true }));
    }
  });

  it('says zero, not a made-up number, for someone new', async () => {
    const r = await build([], {}).service.getPersonActivity(ME);
    expect(r).toEqual({ trips: 3, asGuest: { count: 0, average: 0 }, asHost: { count: 0, average: 0 }, hostingSince: null });
  });
});

describe('what a person writes on their profile', () => {
  const errors = async (body: any) =>
    (await validate(plainToInstance(UpdateOwnProfileDto, body), { whitelist: true, forbidNonWhitelisted: true })).map((e) => e.property);

  it('accepts texts, interests from the list, and empty texts to remove them', async () => {
    expect(await errors({ profileWork: ' Architect ', profileDream: '', bio: '', interests: ['food', 'football'] })).toEqual([]);
    expect(plainToInstance(UpdateOwnProfileDto, { profileWork: ' Architect ' }).profileWork).toBe('Architect');
  });

  it('refuses unknown interests, long texts, and fields people may not set', async () => {
    expect(await errors({ interests: ['nope'] })).toEqual(['interests']);
    expect(await errors({ profileSchool: 'x'.repeat(81) })).toEqual(['profileSchool']);
    expect(await errors({ role: 'admin' })).toEqual(['role']);
  });
});
