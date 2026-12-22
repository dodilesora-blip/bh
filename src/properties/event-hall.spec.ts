// What an event hall's details can hold, and when it can't be listed.
import { BadRequestException } from '@nestjs/common';
import { cleanEventHall, hallFromPrice } from './event-hall';

const base = {
  kind: 'party_hall',
  seated: 300,
  eventTypes: ['wedding', 'birthday', 'not-a-type'],
  equipment: ['sound', 'generator', 'jacuzzi'],
  slots: { full_day: { enabled: true, price: 250000 }, evening: { enabled: true, price: 150000, start: '18:00', end: '25:99' } },
  caution: 50000,
  extras: [{ name: 'Décoration', price: 40000 }, { name: '', price: 1000 }, { name: 'Free', price: 0 }],
};

describe('event hall details', () => {
  it('keeps known values and drops the rest', () => {
    const h = cleanEventHall(base);
    expect(h.eventTypes).toEqual(['wedding', 'birthday']);
    expect(h.equipment).toEqual(['sound', 'generator']);
    expect(h.extras).toEqual([{ name: 'Décoration', price: 40000 }]);
    expect(h.slots.day.enabled).toBe(false);
    expect(h.slots.evening).toMatchObject({ enabled: true, price: 150000, start: '18:00', end: '02:00' });
    expect(h.musicAllowed).toBe(true);
  });

  it('prices the card at the lowest slot', () => {
    expect(hallFromPrice(cleanEventHall(base))).toBe(150000);
  });

  it('needs a capacity', () => {
    expect(() => cleanEventHall({ ...base, seated: 0 })).toThrow(BadRequestException);
  });

  it('needs at least one slot with a price', () => {
    expect(() => cleanEventHall({ ...base, slots: { full_day: { enabled: true, price: 0 } } })).toThrow(BadRequestException);
  });

  it('refuses missing details', () => {
    expect(() => cleanEventHall(undefined)).toThrow(BadRequestException);
  });

  it('keeps the events typed under "other", only when "other" is ticked', () => {
    const typed = cleanEventHall({ ...base, eventTypes: ['wedding', 'other'], otherEvents: '  Remise de diplômes,\n séminaires ' });
    expect(typed.otherEvents).toBe('Remise de diplômes, séminaires');
    const untick = cleanEventHall({ ...base, eventTypes: ['wedding'], otherEvents: 'Séminaires' });
    expect(untick.otherEvents).toBeUndefined();
    expect(cleanEventHall({ ...base, eventTypes: ['other'], otherEvents: 'x'.repeat(300) }).otherEvents).toHaveLength(120);
  });
});
