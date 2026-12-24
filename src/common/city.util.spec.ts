import { townOf } from './city.util';

describe('townOf', () => {
  const none = { address: '', latitude: 0, longitude: 0 };
  it.each([
    ['Yaoundé', 'yaoundé'], ['yaounde', 'yaoundé'], ['  DOUALA ', 'douala'], ['Douala III', 'douala'],
    ['Communauté urbaine de Yaoundé', 'yaoundé'], ['Soa', 'soa'], ['akonolinga', 'akonolinga'],
  ])('reads the town in %s', (city, town) => expect(townOf({ ...none, city })).toBe(town));

  it('uses the address when a region was given', () => {
    expect(townOf({ city: 'Région du Centre', address: 'Yaoundé, Cameroun' })).toBe('yaoundé');
    expect(townOf({ city: 'Bonapriso', address: 'Bonapriso, Douala I, Cameroon' })).toBe('douala');
    expect(townOf({ city: 'Bakoko', address: 'Bakoko, Dibombari, Cameroon' })).toBe('dibombari');
  });
  it('uses the pin when no text names a town', () => {
    expect(townOf({ city: 'Ngousso', address: 'Eleveur, Ngousso', latitude: 3.8866, longitude: 11.5402 })).toBe('yaoundé');
  });
  it('believes what was given over the pin', () => {
    expect(townOf({ city: 'soa', address: 'D46, Soa', latitude: 3.848, longitude: 11.5021 })).toBe('soa');
  });
  it('keeps what it cannot place', () => {
    expect(townOf({ city: 'Rond-point Express', address: 'Rond-point express', latitude: -4.61, longitude: -2.36 })).toBe('rond-point express');
    expect(townOf({ city: 'Lolodorf', address: '', latitude: 3.23, longitude: 10.73 })).toBe('lolodorf');
  });
  it('does not find a town inside another word', () => {
    expect(townOf({ city: 'Limbessa', address: '' })).toBe('limbessa');
  });
  it('takes the last town of an address', () => {
    expect(townOf({ city: 'centre', address: 'Rue de Douala, Yaoundé' })).toBe('yaoundé');
  });
});
