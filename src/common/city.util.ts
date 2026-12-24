/**
 * The town a listing is really in. Map services often answer with a district, a region or a
 * "communauté urbaine" where a town is expected; a listing saved that way never comes up when
 * someone searches for "Yaoundé".
 */
type Town = [name: string, lat?: number, lng?: number];

// With a position: towns big enough to claim a pin dropped near them
const TOWNS: Town[] = [
  ['yaoundé', 3.848, 11.5021], ['douala', 4.0511, 9.7679], ['bafoussam', 5.4781, 10.4179], ['bamenda', 5.9631, 10.1591],
  ['garoua', 9.3014, 13.3977], ['maroua', 10.591, 14.3159], ['ngaoundéré', 7.3277, 13.5847], ['bertoua', 4.5773, 13.6846],
  ['ebolowa', 2.9, 11.15], ['kribi', 2.9373, 9.9077], ['limbe', 4.0244, 9.2149], ['buea', 4.1537, 9.2423], ['kumba', 4.6363, 9.4469],
  ['dschang', 5.4437, 10.0533], ['edéa', 3.8, 10.1333], ['nkongsamba', 4.9547, 9.9404], ['mbalmayo', 3.5167, 11.5],
  // Known by name only: they sit next to a bigger one, which must not swallow them
  ['soa'], ['akonolinga'], ['dibombari'], ['obala'], ['mbankomo'], ['mfou'], ['tiko'], ['sangmélima'], ['foumban'], ['mbouda'],
  ['bafang'], ['bangangté'], ['foumbot'], ['kousséri'], ['meiganga'], ['batouri'], ['abong-mbang'], ['bafia'], ['eséka'], ['wum'],
  ['kumbo'], ['mamfe'], ['tibati'], ['yagoua'], ['mokolo'], ['guider'], ['kaélé'], ['loum'], ['mbanga'], ['manjo'], ['melong'],
  ['yabassi'], ['campo'], ['ambam'], ['nanga eboko'], ['monatélé'], ['idenau'], ['muyuka'],
];
const NEAR_KM = 15;

const plain = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const KNOWN = TOWNS.map(([name, lat, lng]) => ({ name, key: plain(name), lat, lng }));

/** The town named in a text, as whole words; the last one when there are several ("Rue de Douala, Yaoundé") */
function townIn(text: unknown): string | null {
  const s = ` ${plain(text)} `;
  let best: string | null = null;
  let at = -1;
  for (const t of KNOWN) {
    const i = s.lastIndexOf(` ${t.key} `);
    if (i > at) { at = i; best = t.name; }
  }
  return best;
}

function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2
    + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function townNear(lat?: number | null, lng?: number | null): string | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  const near = KNOWN
    .flatMap((t) => (t.lat === undefined || t.lng === undefined ? [] : [{ name: t.name, d: km(lat, lng, t.lat, t.lng) }]))
    .sort((a, b) => a.d - b.d)[0];
  return near && near.d <= NEAR_KM ? near.name : null;
}

/**
 * In lower case, as cities are kept. What was given is believed first, then the address, then the
 * pin. When none of them names a town, what was given stays.
 */
export function townOf(p: { city?: string | null; address?: string | null; latitude?: number | null; longitude?: number | null }): string {
  const given = String(p.city ?? '').trim().toLowerCase();
  return townIn(given) ?? townIn(p.address) ?? townNear(p.latitude, p.longitude) ?? given;
}
