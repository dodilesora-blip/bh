import { Types } from 'mongoose';
import { ApprovalStatus, PropertyStatus } from '../properties/schemas/property.schema';
import { escapeRegex } from '../common/regex.util';

/** As many homes as one saved search keeps in mind */
export const MAX_KNOWN = 3000;

const either = (...paths: string[]) => ({ $or: paths.map((p) => ({ [p]: true })) });

/** The app's yes/no filters, said the database's way. Same rules as the app's filtering.ts. */
const FEATURES: Record<string, any> = {
  free_cancel: { cancellationPolicy: { $in: ['flexible', 'moderate'] } },
  instant: { isInstantBookable: true },
  self: either('shortTermAmenities.selfCheckIn'),
  pets: either('shortTermAmenities.petsAllowed'),
  wifi: either('amenities.hasInternet', 'shortTermAmenities.hasWifi'),
  ac: either('amenities.hasAirConditioning', 'shortTermAmenities.hasAirConditioning'),
  parking: { $or: [{ 'amenities.parkingSpaces': { $gt: 0 } }, { 'shortTermAmenities.hasParking': true }] },
  washer: either('shortTermAmenities.hasWasher'),
  tv: either('shortTermAmenities.hasTv'),
  kitchen: either('shortTermAmenities.hasKitchen', 'shortTermAmenities.hasKitchenette'),
  pool: either('amenities.hasPool'),
  breakfast: either('shortTermAmenities.hasBreakfast'),
  cleaning: either('shortTermAmenities.dailyHousekeeping'),
  generator: either('amenities.hasGenerator'),
  security: either('amenities.hasSecurity'),
  garden: either('amenities.hasGarden'),
  balcony: either('amenities.hasBalcony'),
  gym: either('amenities.hasGym'),
  furnished: either('amenities.furnished'),
  unfurnished: { 'amenities.furnished': { $ne: true } },
  wheelchair: either('shortTermAmenities.wheelchairAccessible'),
  elevator: either('amenities.hasElevator'),
  favorite: { averageRating: { $gte: 4.8 }, reviewCount: { $gte: 5 } },
  verified: { isVerified: true },
};

const ACCENTS: Record<string, string> = { a: 'aàâä', c: 'cç', e: 'eéèêë', i: 'iîï', o: 'oôö', u: 'uùûü' };
/** "yaounde" finds "Yaoundé" and the other way round, anywhere in the text */
function contains(text: string): RegExp {
  const plain = text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return new RegExp(escapeRegex(plain).replace(/[aceiou]/g, (c) => `[${ACCENTS[c]}]`), 'i');
}

const num = (v: unknown) => (v === undefined || v === null || !Number.isFinite(Number(v)) ? undefined : Number(v));
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** The homes a saved search finds. The person's own homes are never news to them. */
export function searchQuery(criteria: any, userId?: string): any {
  const c = criteria ?? {};
  const query: any = { isActive: true, approvalStatus: ApprovalStatus.APPROVED, availability: PropertyStatus.ACTIVE };
  const and: any[] = [];

  const min = num(c.minPrice);
  const max = num(c.maxPrice);
  if (min !== undefined || max !== undefined) {
    query.price = { ...(min !== undefined && { $gte: min }), ...(max !== undefined && { $lte: max }) };
  }

  const types = list(c.propertyTypes);
  if (types.length) query.type = { $in: types };
  else if (typeof c.propertyType === 'string' && c.propertyType) query.type = c.propertyType;
  if (typeof c.listingType === 'string' && c.listingType) query.listingType = c.listingType;

  // "Bastos, Yaoundé": each word can be the town or the neighbourhood
  const places = typeof c.city === 'string' ? c.city.split(',').map((x: string) => x.trim()).filter((x: string) => x.length >= 2) : [];
  if (places.length) {
    and.push(...places.map((x: string) => ({ $or: ['city', 'neighborhood', 'address'].map((f) => ({ [f]: contains(x) })) })));
  }
  if (typeof c.state === 'string' && c.state) query.state = contains(c.state);

  if (num(c.bedrooms)) query['amenities.bedrooms'] = { $gte: Number(c.bedrooms) };
  if (num(c.bathrooms)) query['amenities.bathrooms'] = { $gte: Number(c.bathrooms) };
  // Hotels are booked room by room: the number of guests rules none out
  if (num(c.guests)) {
    and.push({ $or: [{ 'shortTermAmenities.maxGuests': { $gte: Number(c.guests) } }, { type: { $in: ['hotel', 'motel', 'hostel'] } }] });
  }

  and.push(...list(c.amenities).filter((a) => /^\w+$/.test(a)).map((a) => ({ [`amenities.${a}`]: true })));
  and.push(...list(c.features).filter((f) => Object.hasOwn(FEATURES, f)).map((f) => FEATURES[f]));

  // $geoWithin, not $near: it can also be counted and sorted by date
  const [lat, lng, km] = [num(c.latitude), num(c.longitude), num(c.radius)];
  if (lat !== undefined && lng !== undefined && km) {
    query.location = { $geoWithin: { $centerSphere: [[lng, lat], km / 6378.1] } };
  }

  if (userId && Types.ObjectId.isValid(userId)) query.ownerId = { $ne: new Types.ObjectId(userId) };
  if (and.length) query.$and = and;
  return query;
}
