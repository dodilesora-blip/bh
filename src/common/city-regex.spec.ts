import { cityRegex } from './regex.util';

describe('cityRegex', () => {
  it('finds a city whatever its capitals and accents', () => {
    for (const typed of ['Yaounde', 'yaoundé', ' YAOUNDÉ ']) {
      for (const stored of ['Yaoundé', 'yaoundé', 'yaounde', 'YAOUNDÉ']) expect(cityRegex(typed).test(stored)).toBe(true);
    }
    expect(cityRegex('edea').test('Édéa')).toBe(true);
  });
  it('matches the whole name only, and takes odd text as text', () => {
    expect(cityRegex('Douala').test('Douala III')).toBe(false);
    expect(cityRegex('.*').test('Douala')).toBe(false);
    expect(cityRegex('(a+)+$').test('aaaaaaaa')).toBe(false);
  });
});
