import { channelFor, cleanTitle, pushDates, shortBody, threadFor } from './push-copy';

describe('push copy', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  it('writes short dates, with the year only when it is not this year', () => {
    expect(pushDates('2026-12-12', '2026-12-15', 'fr', now)).toBe('12 → 15 déc.');
    expect(pushDates('2026-01-30', '2026-02-02', 'en', now)).toBe('30 Jan → 2 Feb');
    expect(pushDates('2027-01-12', '2027-01-15', 'fr', now)).toBe('12 → 15 janv. 2027');
  });
  it('takes emoji out of titles', () => {
    expect(cleanTitle('Booking confirmed! 🎉')).toBe('Booking confirmed!');
    expect(cleanTitle('💬 New message')).toBe('New message');
  });
  it('cuts long text at a word', () => {
    const out = shortBody('mot '.repeat(80), 40);
    expect(out.length).toBeLessThanOrEqual(41);
    expect(out.endsWith('…')).toBe(true);
  });
  it('picks the Android channel and the stack', () => {
    expect(channelFor('new_message')).toBe('messages');
    expect(channelFor('booking_confirmed')).toBe('bookings');
    expect(channelFor('payout_released')).toBe('payments');
    expect(channelFor('system')).toBe('updates');
    expect(threadFor({ conversationId: 'c1' })).toBe('chat:c1');
    expect(threadFor({ metadata: { bookingId: 'b1' } })).toBe('booking:b1');
    expect(threadFor({})).toBeUndefined();
  });
});
