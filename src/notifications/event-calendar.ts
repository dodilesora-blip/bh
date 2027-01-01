import type { Art } from '../email/email-kit';

/**
 * The big days of the year in Cameroon, and the message HoroHouse sends on each: when, and the
 * words, in French and English. Nothing here sends anything: see event-messages.service.ts.
 *
 * Words: {name} becomes ", Ana" (or nothing when we don't know a real first name). A title stays
 * short and a message under 150 characters, so a phone shows all of it. `more` is only in the email.
 * Owners (hosts, landlords, agents) get their own words where the day means something else to them.
 */
export type Lang = 'fr' | 'en';
export interface Words { title: string; message: string; more?: string }
export interface EventDay {
  key: string;
  name: Record<Lang, string>;
  /** Month and day for a year, "MM-DD" */
  on: (year: number) => string;
  /** Cameroon time, chosen for the day: after the parade, after church, when people rest */
  time: string;
  art: Art;
  /** Written and ready, but only sent if the team turns it on */
  off?: boolean;
  fr: Words; en: Words;
  owner?: { fr: Words; en: Words };
}

const two = (n: number) => String(n).padStart(2, '0');
const md = (d: Date) => `${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;
const fixed = (day: string) => () => day;
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Easter Sunday (Gregorian calendar) */
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25);
  return new Date(Date.UTC(y, month - 1, (h + l - 7 * m + 33 * month + 19) % 32));
}
/** The nth Sunday (0), Wednesday (3)… of a month; n = -1 for the last one */
function weekday(y: number, month: number, day: number, n: number): string {
  if (n < 0) { const last = new Date(Date.UTC(y, month, 0)); return md(plus(last, -((last.getUTCDay() - day + 7) % 7))); }
  const first = new Date(Date.UTC(y, month - 1, 1));
  return md(plus(first, ((day - first.getUTCDay() + 7) % 7) + (n - 1) * 7));
}
/**
 * The moon decides the two Muslim feasts, and the day is only announced the evening before. We write
 * the day after the calculated one: the feast has then begun whichever of the two days is chosen, so
 * nobody is greeted too early. The team can still set the exact day.
 */
function hijri(y: number, month: number, day: number): string {
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  for (let d = new Date(Date.UTC(y, 0, 1)); d.getUTCFullYear() === y; d = plus(d, 1)) {
    const p = f.formatToParts(d);
    const of = (t: string) => Number(p.find((x) => x.type === t)?.value);
    if (of('month') === month && of('day') === day) return md(plus(d, 1));
  }
  return '';
}

export const EVENTS: EventDay[] = [
  {
    key: 'new-year', name: { fr: 'Nouvel An', en: 'New Year' }, on: fixed('01-01'), time: '10:00', art: 'gift',
    fr: { title: 'Bonne année{name} !', message: 'Santé, paix et belles adresses pour vous et les vôtres. Merci de commencer l’année avec HoroHouse.', more: 'Un déménagement, un voyage en famille, un premier chez-soi : quel que soit votre projet cette année, nous serons là pour vous aider à trouver le bon endroit.' },
    en: { title: 'Happy New Year{name}!', message: 'Health, peace and a good place to call home, for you and your family. Thank you for starting the year with us.', more: 'A move, a family trip, a first home of your own: whatever you have planned this year, we are here to help you find the right place.' },
    owner: {
      fr: { title: 'Bonne année{name} !', message: 'Merci d’accueillir avec HoroHouse. Que cette année vous apporte la santé et de belles réservations.', more: 'Un bon début : mettez à jour vos prix, vos photos et vos dates libres pour les prochains mois.' },
      en: { title: 'Happy New Year{name}!', message: 'Thank you for hosting with HoroHouse. May this year bring you health and plenty of bookings.', more: 'A good start: update your prices, your photos and your open dates for the months ahead.' },
    },
  },
  {
    key: 'youth-day', name: { fr: 'Fête de la Jeunesse', en: 'Youth Day' }, on: fixed('02-11'), time: '12:30', art: 'trophy',
    fr: { title: 'Bonne fête de la Jeunesse !', message: 'Aux élèves, aux étudiants et à tous ceux qui construisent demain : nous croyons en vous.', more: 'Vous étudiez loin de la maison ? Cherchez un logement près de votre campus, ou un colocataire pour partager le loyer.' },
    en: { title: 'Happy Youth Day!', message: 'To the pupils, the students and everyone building tomorrow: we believe in you.', more: 'Studying away from home? Look for a place near your campus, or a roommate to share the rent.' },
  },
  {
    key: 'valentine', name: { fr: 'Saint-Valentin', en: 'Valentine’s Day' }, on: fixed('02-14'), time: '10:00', art: 'gift',
    fr: { title: 'Joyeuse Saint-Valentin{name}', message: 'Et si vous changiez de décor ce soir ? Un appartement ou une chambre pour deux, réservé en quelques minutes.', more: 'À deux, en famille ou entre amis, prenez un moment pour ceux que vous aimez. Vous payez par MTN MoMo, Orange Money ou carte.' },
    en: { title: 'Happy Valentine’s Day{name}', message: 'How about a change of scene tonight? An apartment or a room for two, booked in a few minutes.', more: 'With your partner, your family or your friends, take a moment for the people you love. Pay with MTN MoMo, Orange Money or a card.' },
    owner: {
      fr: { title: 'Joyeuse Saint-Valentin{name}', message: 'Des couples cherchent un endroit pour ce soir. Vérifiez que vos dates sont ouvertes.', more: 'Une petite attention dans le logement, comme un mot de bienvenue, laisse souvent le meilleur souvenir.' },
      en: { title: 'Happy Valentine’s Day{name}', message: 'Couples are looking for a place tonight. Check that your dates are open.', more: 'A small touch in the home, like a welcome note, is often what guests remember best.' },
    },
  },
  {
    key: 'womens-day', name: { fr: 'Journée de la femme', en: 'Women’s Day' }, on: fixed('03-08'), time: '09:00', art: 'trophy',
    fr: { title: 'Bonne fête à toutes les femmes', message: 'Mères, étudiantes, hôtes, entrepreneures : merci pour tout ce que vous bâtissez chaque jour.', more: 'Sur HoroHouse, des femmes accueillent, louent et gèrent leurs logements. Aujourd’hui, nous vous célébrons toutes.' },
    en: { title: 'Happy Women’s Day to every woman', message: 'Mothers, students, hosts, entrepreneurs: thank you for all you build every day.', more: 'On HoroHouse, women host, rent and run their homes. Today we celebrate every one of you.' },
  },
  {
    key: 'eid-al-fitr', name: { fr: 'Fête du Ramadan', en: 'Eid al-Fitr' }, on: (y) => hijri(y, 10, 1), time: '13:00', art: 'gift',
    fr: { title: 'Bonne fête du Ramadan{name}', message: 'Après un mois de jeûne et de partage, nous souhaitons paix et joie à toutes les familles musulmanes.', more: 'Que ces jours de fête rassemblent ceux qui vous sont chers.' },
    en: { title: 'Eid Mubarak{name}', message: 'After a month of fasting and sharing, we wish peace and joy to every Muslim family.', more: 'May these days of celebration bring your loved ones together.' },
  },
  {
    key: 'good-friday', name: { fr: 'Vendredi saint', en: 'Good Friday' }, on: (y) => md(plus(easter(y), -2)), time: '16:00', art: 'house', off: true,
    fr: { title: 'Bon Vendredi saint{name}', message: 'Un jour de calme et de recueillement. Nos pensées vous accompagnent, vous et vos proches.' },
    en: { title: 'A peaceful Good Friday{name}', message: 'A day of quiet and reflection. Our thoughts are with you and your loved ones.' },
  },
  {
    key: 'easter', name: { fr: 'Pâques', en: 'Easter' }, on: (y) => md(easter(y)), time: '12:30', art: 'gift',
    fr: { title: 'Joyeuses Pâques{name} !', message: 'Un beau dimanche à vous et à votre famille. Et si vous profitiez du lundi pour changer d’air ?', more: 'Une nuit ailleurs suffit parfois pour revenir reposé. Regardez les logements disponibles près de chez vous.' },
    en: { title: 'Happy Easter{name}!', message: 'A lovely Sunday to you and your family. How about a little break on Monday?', more: 'One night away is sometimes all it takes to come back rested. See the homes available near you.' },
  },
  {
    key: 'labour-day', name: { fr: 'Fête du Travail', en: 'Labour Day' }, on: fixed('05-01'), time: '12:30', art: 'trophy',
    fr: { title: 'Bonne fête du Travail{name} !', message: 'Bravo pour vos efforts de toute l’année. Aujourd’hui, reposez-vous : vous l’avez mérité.', more: 'Et quand viendra l’envie de souffler quelques jours, votre prochaine adresse sera peut-être ici.' },
    en: { title: 'Happy Labour Day{name}!', message: 'Well done for all your hard work this year. Today, take a rest: you have earned it.', more: 'And when you feel like a few days off, your next address may be right here.' },
    owner: {
      fr: { title: 'Bonne fête du Travail{name} !', message: 'Accueillir, c’est un vrai travail. Merci pour le soin que vous mettez à recevoir.', more: 'Aujourd’hui, pensez aussi à vous.' },
      en: { title: 'Happy Labour Day{name}!', message: 'Hosting is real work. Thank you for the care you put into welcoming people.', more: 'Today, take some time for yourself too.' },
    },
  },
  {
    key: 'ascension', name: { fr: 'Ascension', en: 'Ascension Day' }, on: (y) => md(plus(easter(y), 39)), time: '11:00', art: 'suitcase', off: true,
    fr: { title: 'Bonne fête de l’Ascension{name}', message: 'Un jour férié au milieu de la semaine : profitez-en pour souffler un peu.' },
    en: { title: 'Happy Ascension Day{name}', message: 'A public holiday in the middle of the week: take the chance to slow down a little.' },
  },
  {
    key: 'national-day', name: { fr: 'Fête nationale', en: 'National Day' }, on: fixed('05-20'), time: '13:30', art: 'trophy',
    fr: { title: 'Bonne fête nationale{name} !', message: 'Du Nord au Littoral, de l’Est à l’Ouest : joyeux 20 mai à toutes les familles du Cameroun.', more: 'HoroHouse est né ici, pour aider chacun à trouver un toit partout dans le pays. Merci de faire partie de l’aventure.' },
    en: { title: 'Happy National Day{name}!', message: 'From the North to the coast, from East to West: happy 20 May to every family in Cameroon.', more: 'HoroHouse was born here, to help everyone find a roof anywhere in the country. Thank you for being part of it.' },
  },
  {
    key: 'eid-al-adha', name: { fr: 'Fête du Mouton', en: 'Eid al-Adha' }, on: (y) => hijri(y, 12, 10), time: '13:00', art: 'gift',
    fr: { title: 'Bonne fête de Tabaski{name}', message: 'Partage, paix et bénédictions à toutes les familles musulmanes et à ceux qui fêtent avec elles.', more: 'Que votre maison soit pleine de monde et de joie.' },
    en: { title: 'Happy Eid al-Adha{name}', message: 'Sharing, peace and blessings to every Muslim family and to all who celebrate with them.', more: 'May your home be full of people and joy.' },
  },
  {
    key: 'mothers-day', name: { fr: 'Fête des Mères', en: 'Mother’s Day' }, on: (y) => weekday(y, 5, 0, -1), time: '11:00', art: 'gift',
    fr: { title: 'Bonne fête à toutes les mamans', message: 'La première maison, c’est souvent ses bras. Appelez-la, rendez-lui visite, dites-lui merci.', more: 'Elle habite loin ? Un logement près de chez elle, et toute la famille peut se retrouver.' },
    en: { title: 'Happy Mother’s Day to every mum', message: 'The first home is often her arms. Call her, visit her, say thank you.', more: 'Does she live far away? With a place to stay near her, the whole family can get together.' },
  },
  {
    key: 'fathers-day', name: { fr: 'Fête des Pères', en: 'Father’s Day' }, on: (y) => weekday(y, 6, 0, 3), time: '11:00', art: 'gift',
    fr: { title: 'Bonne fête à tous les papas', message: 'À ceux qui tiennent la maison debout, souvent sans le dire : merci, et belle journée.', more: 'Un appel, un repas, une visite : aujourd’hui, c’est leur tour.' },
    en: { title: 'Happy Father’s Day to every dad', message: 'To those who hold the house up, often without a word: thank you, and have a lovely day.', more: 'A call, a meal, a visit: today is their turn.' },
  },
  {
    key: 'long-holidays', name: { fr: 'Grandes vacances', en: 'Long holidays' }, on: (y) => weekday(y, 7, 6, 1), time: '10:00', art: 'suitcase',
    fr: { title: 'Place aux vacances{name} !', message: 'Kribi, Limbé, le village ou la grande ville ? Choisissez vos dates et trouvez où dormir.', more: 'Plus vous réservez tôt, plus vous avez de choix. Le prix affiché avant de payer comprend les frais.' },
    en: { title: 'Holiday time{name}!', message: 'Kribi, Limbe, the village or the big city? Pick your dates and find where to sleep.', more: 'The earlier you book, the more choice you have. The price shown before you pay includes the fees.' },
    owner: {
      fr: { title: 'Les vacances commencent{name}', message: 'Les familles préparent leurs voyages. Ouvrez vos dates de juillet et d’août pour être trouvé.', more: 'Trois choses aident le plus : des photos claires, un prix à jour et une réponse rapide.' },
      en: { title: 'The holidays are here{name}', message: 'Families are planning their trips. Open your July and August dates so they can find you.', more: 'Three things help the most: clear photos, an up-to-date price and a quick reply.' },
    },
  },
  {
    key: 'assumption', name: { fr: 'Assomption', en: 'Assumption' }, on: fixed('08-15'), time: '12:30', art: 'gift',
    fr: { title: 'Bonne fête de l’Assomption{name}', message: 'Une belle journée en famille, et de bons moments avant la rentrée.', more: 'Il reste encore quelques jours de vacances : juste assez pour une dernière escapade.' },
    en: { title: 'Happy Assumption Day{name}', message: 'Have a lovely day with your family, and enjoy the time left before school starts.', more: 'There are still a few days of holiday left: just enough for one last getaway.' },
  },
  {
    key: 'back-to-school', name: { fr: 'Rentrée', en: 'Back to school' }, on: (y) => weekday(y, 9, 3, 1), time: '18:00', art: 'key',
    fr: { title: 'C’est le mois de la rentrée', message: 'Étudiant ou parent ? Trouvez un logement près du campus avant que les meilleurs partent.', more: 'Cherchez par école, comparez les loyers et demandez une visite avant de vous décider. Bonne rentrée à tous.' },
    en: { title: 'It’s back-to-school month', message: 'Student or parent? Find a place near the campus before the best ones go.', more: 'Search by school, compare rents and ask for a visit before you decide. We wish everyone a good school year.' },
    owner: {
      fr: { title: 'Les étudiants cherchent un toit', message: 'C’est le mois de la rentrée. Un logement libre près d’un campus ? Publiez-le ou mettez-le à jour.', more: 'Précisez la distance à pied, l’eau, l’électricité et la sécurité : ce sont les premières questions des parents.' },
      en: { title: 'Students are looking for a home', message: 'It’s back-to-school month. Is your place near a campus free? List it or update it.', more: 'Mention the walking distance, water, power and security: those are the first things parents ask about.' },
    },
  },
  {
    key: 'tourism-day', name: { fr: 'Journée mondiale du tourisme', en: 'World Tourism Day' }, on: fixed('09-27'), time: '17:30', art: 'suitcase',
    fr: { title: 'Le Cameroun vous attend{name}', message: 'Plages, montagnes, forêts, savane : tout est chez nous. Quelle ville allez-vous découvrir ?', more: 'C’est la Journée mondiale du tourisme. Choisissez une ville que vous ne connaissez pas encore et voyez où y dormir.' },
    en: { title: 'Cameroon is waiting for you{name}', message: 'Beaches, mountains, forests, savanna: it’s all here. Which city will you discover next?', more: 'It’s World Tourism Day. Pick a city you don’t know yet and see where you could stay.' },
    owner: {
      fr: { title: 'Vous faites aimer le Cameroun', message: 'En ce jour mondial du tourisme, merci à tous ceux qui accueillent les voyageurs chez nous.', more: 'Ajoutez vos adresses préférées du quartier à votre guide : vos voyageurs s’en souviendront.' },
      en: { title: 'You make people love Cameroon', message: 'On World Tourism Day, thank you to everyone who welcomes travellers here.', more: 'Add your favourite places nearby to your guide: your guests will remember them.' },
    },
  },
  {
    key: 'teachers-day', name: { fr: 'Journée des enseignants', en: 'Teachers’ Day' }, on: fixed('10-05'), time: '16:00', art: 'clipboard',
    fr: { title: 'Merci à nos enseignants', message: 'Derrière chaque réussite, il y a quelqu’un qui a pris le temps d’expliquer. Bonne fête à vous.', more: 'Pensez à un enseignant qui a compté pour vous et envoyez-lui un petit mot aujourd’hui.' },
    en: { title: 'Thank you to our teachers', message: 'Behind every success there is someone who took the time to explain. Happy Teachers’ Day.', more: 'Think of a teacher who mattered to you and send them a short message today.' },
  },
  {
    key: 'december-trips', name: { fr: 'Voyages de fin d’année', en: 'End-of-year trips' }, on: fixed('12-10'), time: '18:00', art: 'calendar',
    fr: { title: 'Où passez-vous les fêtes{name} ?', message: 'Noël et le Nouvel An approchent. Réservez votre logement maintenant, tant qu’il reste du choix.', more: 'Vous recevez de la famille ? Un appartement près de chez vous, et chacun a sa place.' },
    en: { title: 'Where will you spend the holidays{name}?', message: 'Christmas and New Year are close. Book your place now, while there is still choice.', more: 'Is family coming to stay? With an apartment near your home, everyone has room.' },
    owner: {
      fr: { title: 'Les fêtes approchent{name}', message: 'Ouvrez vos dates du 20 décembre au 5 janvier : c’est maintenant que les voyages se préparent.', more: 'Vérifiez aussi vos prix, le ménage et la façon de remettre les clés.' },
      en: { title: 'The holidays are coming{name}', message: 'Open your dates from 20 December to 5 January: people are planning their trips now.', more: 'Check your prices, the cleaning and how you hand over the keys too.' },
    },
  },
  {
    key: 'christmas', name: { fr: 'Noël', en: 'Christmas' }, on: fixed('12-25'), time: '10:00', art: 'gift',
    fr: { title: 'Joyeux Noël{name} !', message: 'Que votre maison soit pleine de rires, de lumière et de ceux que vous aimez.', more: 'Toute l’équipe HoroHouse vous souhaite un très beau Noël.' },
    en: { title: 'Merry Christmas{name}!', message: 'May your home be full of laughter, light and the people you love.', more: 'The whole HoroHouse team wishes you a very merry Christmas.' },
  },
  {
    key: 'new-years-eve', name: { fr: 'Saint-Sylvestre', en: 'New Year’s Eve' }, on: fixed('12-31'), time: '17:00', art: 'gift',
    fr: { title: 'Merci pour cette année{name}', message: 'Une année de rencontres et de nouvelles adresses, grâce à vous. Bon réveillon, et soyez prudents.', more: 'On se retrouve l’année prochaine, avec l’envie de faire encore mieux pour vous.' },
    en: { title: 'Thank you for this year{name}', message: 'A year of meetings and new addresses, thanks to you. Enjoy tonight, and stay safe.', more: 'See you next year: we want to do even better for you.' },
  },
];

const OWNERS = ['host', 'landlord', 'agent'];
export const isOwner = (role?: string) => OWNERS.includes(String(role));
/** Nobody here chose English by default: most accounts never told us, and French reaches more people */
export const langOf = (l?: string): Lang => (l === 'en' ? 'en' : 'fr');

const NOT_A_NAME = /^(mr|mrs|ms|mme|mlle|dr|pr|me|the|la|le|les|user|guest|admin|test|there|horohouse|r[ée]sidences?|h[oô]tel|agence|agency|immo\w*|real|groupe?|sarl|ets|apparts?|appartements?|maison|home|house|studios?|villa|undefined|null)$/i;
/** A first name fit to greet someone with, or '' (phone numbers, addresses, companies, initials) */
export function firstName(raw: unknown): string {
  const w = String(raw ?? '').trim().split(/\s+/)[0];
  if (!/^\p{L}[\p{L}'’-]{1,17}$/u.test(w) || NOT_A_NAME.test(w)) return '';
  const low = w === w.toUpperCase() || w === w.toLowerCase() ? w.toLowerCase() : w;
  return low.replace(/(^|-)\p{L}/gu, (c) => c.toUpperCase());
}
export const withName = (s: string, name: string) => s.replace(/\{name\}/g, name ? `, ${name}` : '');

/** The time in Cameroon (UTC+1 all year) */
export function inCameroon(now: Date): { year: number; day: string; minutes: number; midnight: Date } {
  const d = new Date(now.getTime() + 3_600_000);
  return {
    year: d.getUTCFullYear(), day: md(d), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    midnight: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - 3_600_000),
  };
}
/** A day with its own message: the other automatic reminders stay quiet, so nobody gets two */
export function isEventDay(now: Date): boolean {
  const { year, day } = inCameroon(now);
  return EVENTS.some((e) => !e.off && e.on(year) === day);
}
