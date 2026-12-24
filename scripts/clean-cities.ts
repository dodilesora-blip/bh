// One-off: listings saved with a district or a region as their city ("ngousso", "région du centre",
// "douala iii") get their real town, so that a search for that town finds them.
//
// Run from the api folder, with the same settings as the server (.env):
//   npx ts-node -r dotenv/config scripts/clean-cities.ts            (dry run: lists only)
//   npx ts-node -r dotenv/config scripts/clean-cities.ts --apply    (does it)
//
// Only listings in Cameroon are changed. A district that was in the city field moves to the
// neighbourhood when that is empty. Safe to run again.
import mongoose from 'mongoose';
import { townOf } from '../src/common/city.util';

const APPLY = process.argv.includes('--apply');
const VAGUE = /r[ée]gion|centre|littoral|communaut[ée]|^rond.?point$/i;

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI (the .env of the API)');
  await mongoose.connect(process.env.MONGODB_URI);
  const homes = mongoose.connection.db!.collection('properties');
  console.log(APPLY ? 'Changing cities…' : 'Dry run (add --apply to change them)');
  let changed = 0;
  let abroad = 0;
  for await (const p of homes.find({}, { projection: { title: 1, city: 1, address: 1, neighborhood: 1, country: 1, location: 1 } })) {
    if (p.country && !/^(cameroo?u?n|cm)$/i.test(String(p.country).trim())) {
      abroad++;
      console.log(`not in Cameroon  ${p._id}  ${p.city}, ${p.country}  "${p.title}"`);
      continue;
    }
    const [longitude, latitude] = p.location?.coordinates ?? [];
    const was = String(p.city ?? '').trim().toLowerCase();
    const town = townOf({ city: p.city, address: p.address, latitude, longitude });
    if (town === String(p.city ?? '')) continue;
    // "douala iii" says nothing more than the town; "ngousso" does
    const district = !p.neighborhood && was && was !== town && !VAGUE.test(was) && !was.startsWith(town) ? String(p.city).trim() : null;
    changed++;
    console.log(`${APPLY ? 'changed' : 'would change'}  ${p._id}  "${p.city}" → "${town}"${district ? `, neighbourhood "${district}"` : ''}`);
    if (APPLY) await homes.updateOne({ _id: p._id }, { $set: { city: town, ...(district && { neighborhood: district }) } });
  }
  console.log(`${changed} ${APPLY ? 'changed' : 'to change'}, ${abroad} outside Cameroon (left as they are)`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
