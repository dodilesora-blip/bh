// One-off: takes photos that no longer exist off the listings. An old fault put deleted photos back on
// the list (several deleted at once); the file was gone, so the site and the app showed an empty square.
//
// Run from the api folder, with the same settings as the server (.env):
//   npx ts-node -r dotenv/config scripts/clean-photos.ts            (dry run: lists only)
//   npx ts-node -r dotenv/config scripts/clean-photos.ts --apply    (does it)
//
// Only our own photos (Cloudinary) answering "not found" twice are taken off; a slow or failing
// answer changes nothing. Safe to run again.
import mongoose from 'mongoose';

const APPLY = process.argv.includes('--apply');

async function gone(url: string): Promise<boolean> {
  const status = () => fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, () => 0);
  return (await status()) === 404 && (await status()) === 404;
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI (the .env of the API)');
  await mongoose.connect(process.env.MONGODB_URI);
  const homes = mongoose.connection.db!.collection('properties');
  console.log(APPLY ? 'Taking dead photos off…' : 'Dry run (add --apply to take them off)');
  const todo = (await homes.find({ 'images.0': { $exists: true } }, { projection: { title: 1, images: 1 } }).toArray())
    .flatMap((p) => p.images.filter((i: any) => i?.publicId && String(i.url).includes('res.cloudinary.com')).map((i: any) => ({ p, i })));
  const dead = new Map<string, { p: any; ids: string[] }>();
  const next = async () => {
    for (let x = todo.pop(); x; x = todo.pop()) {
      if (!(await gone(x.i.url))) continue;
      const d = dead.get(String(x.p._id)) ?? { p: x.p, ids: [] };
      d.ids.push(x.i.publicId);
      dead.set(String(x.p._id), d);
    }
  };
  await Promise.all(Array.from({ length: 12 }, next));
  for (const { p, ids } of dead.values()) {
    console.log(`${APPLY ? 'cleaned' : 'would clean'}  ${p._id}  "${p.title}": ${ids.length} dead, ${p.images.length - ids.length} left`);
    if (APPLY) await homes.updateOne({ _id: p._id }, { $pull: { images: { publicId: { $in: ids } } } } as any);
  }
  console.log(`${dead.size} listing(s) ${APPLY ? 'cleaned' : 'to clean'}`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
