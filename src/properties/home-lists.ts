/** The app's home lists for one kind of listing. */
export interface HomeLists {
  promoted: any[];
  popular: any[];
  new: any[];
  budget: any[];
}

/** What a small card on the app's home draws, plus what tapping it needs. Nothing else travels. */
const CARD_FIELDS = [
  '_id', 'title', 'slug', 'price', 'originalPrice', 'pricingUnit', 'type', 'listingType',
  'weeklyDiscountPercent', 'monthlyDiscountPercent', 'customDiscountNights', 'customDiscountPercent',
  'city', 'neighborhood', 'country', 'isFeatured', 'isVerified', 'isStudentFriendly', 'isInstantBookable',
  'averageRating', 'reviewCount', 'starRating', 'createdAt', 'boost',
];

export function homeCard(listing: any): any {
  const card: any = {};
  for (const f of CARD_FIELDS) if (listing?.[f] !== undefined && listing[f] !== null) card[f] = listing[f];
  const photo = listing?.images?.[0];
  card.images = photo ? [{ url: photo.url ?? photo }] : [];
  const { bedrooms, bathrooms } = listing?.amenities ?? {};
  card.amenities = { bedrooms, bathrooms };
  return card;
}
