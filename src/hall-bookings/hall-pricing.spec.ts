// What a salle de fête costs for a date and slot, and which slots can share a date.
import { cleanEventHall } from '../properties/event-hall';
import { addDays, isWeekend, priceHall, slotsClash, todayInCameroon } from './hall-pricing';

const hall = cleanEventHall({
  kind: 'party_hall',
  seated: 200,
  slots: { full_day: { enabled: true, price: 200000 }, evening: { enabled: true, price: 120000 } },
  weekendExtraPercent: 20,
  caution: 50000,
  extras: [{ name: 'Décoration', price: 40000 }, { name: 'Sono', price: 25000 }],
});

describe('hall pricing', () => {
  it('a weekday: the slot price, 30 % deposit, the rest as balance, the caution apart', () => {
    const { price } = priceHall(hall, '2027-01-13', 'full_day'); // a Wednesday
    expect(price).toEqual({ slot: 200000, weekendExtra: 0, extrasTotal: 0, total: 200000, deposit: 60000, balance: 140000, caution: 50000 });
  });

  it('Friday to Sunday adds the weekend extra, and options add up', () => {
    const { price, extras } = priceHall(hall, '2027-01-16', 'evening', ['Sono', 'Sono', 'Décoration']); // a Saturday
    expect(price.weekendExtra).toBe(24000);
    expect(price.extrasTotal).toBe(65000);
    expect(price.total).toBe(209000);
    expect(extras.map((e) => e.name)).toEqual(['Sono', 'Décoration']);
  });

  it('reports options the hall doesn’t offer', () => {
    expect(priceHall(hall, '2027-01-13', 'evening', ['Piscine']).unknownExtras).toEqual(['Piscine']);
  });

  it('a whole day clashes with everything; day and evening can share a date', () => {
    expect(slotsClash('full_day', 'evening')).toBe(true);
    expect(slotsClash('day', 'full_day')).toBe(true);
    expect(slotsClash('evening', 'evening')).toBe(true);
    expect(slotsClash('day', 'evening')).toBe(false);
  });

  it('dates: weekend, adding days, today in Cameroon', () => {
    expect(isWeekend('2027-01-15')).toBe(true); // Friday
    expect(isWeekend('2027-01-18')).toBe(false); // Monday
    expect(addDays('2027-01-30', 3)).toBe('2027-02-02');
    expect(todayInCameroon(new Date('2027-01-13T23:30:00Z'))).toBe('2027-01-14');
  });
});
