// Puts the articles of scripts/articles on the site: one text file each, with its cover in scripts/articles/covers.
//
// Run from the api folder, with the same settings as the server (.env):
//   npx ts-node -r dotenv/config scripts/seed-articles.ts --check     (reads the files only, no database)
//   npx ts-node -r dotenv/config scripts/seed-articles.ts             (dry run: says what would be added)
//   npx ts-node -r dotenv/config scripts/seed-articles.ts --apply     (uploads the covers and publishes)
//   … --apply --update   also rewrites those already there (their views, date and comments stay). It replaces
//                        changes made to them in the dashboard.
//
// Links to pages the live site doesn't have are left out: after a new version of the site, run --apply --update.
//
// Safe to run again: an article is known by its slug, and one that exists is left alone without --update.
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import mongoose from 'mongoose';

const APPLY = process.argv.includes('--apply');
const UPDATE = process.argv.includes('--update');
const CHECK = process.argv.includes('--check');
const DIR = join(__dirname, 'articles');
const AUTHOR = 'horohouse';
const SITE = 'https://www.horohouse.com';
const TYPES = ['article', 'neighborhood_guide', 'market_report', 'fraud_alert'];

type Node = { type: string; attrs?: Record<string, any>; content?: Node[]; text?: string; marks?: { type: string; attrs?: Record<string, any> }[] };
interface Credit { by: string; license: string; page: string; source: string; alt: string }
interface Article {
  slug: string; title: string; excerpt: string; lang: 'fr' | 'en'; category: string; type: string; city?: string; hood?: string;
  tags: string[]; listings: string[]; metaTitle: string; metaDescription: string; content: Node; text: string; minutes: number; cover: string;
}

// Creative Commons asks for the name, the licence, and a word when the photo was changed (all are cropped)
export const captionOf = (c: Credit, lang: 'fr' | 'en') =>
  `${lang === 'fr' ? 'Photo :' : 'Photo:'} ${[c.by, c.source].filter(Boolean).join(' / ')}${c.license.startsWith('CC') ? `, ${c.license}, ${lang === 'fr' ? 'recadrée' : 'cropped'}` : ''}`;

/** **bold**, *italic* and [text](address) */
function inline(s: string): Node[] {
  const out: Node[] = [];
  const rx = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0;
  for (let m = rx.exec(s); m; m = rx.exec(s)) {
    if (m.index > at) out.push({ type: 'text', text: s.slice(at, m.index) });
    if (m[1]) out.push({ type: 'text', text: m[1], marks: [{ type: 'bold' }] });
    else if (m[2]) out.push({ type: 'text', text: m[2], marks: [{ type: 'italic' }] });
    else out.push({ type: 'text', text: m[3], marks: [{ type: 'link', attrs: { href: m[4], target: m[4].startsWith('/') ? '_self' : '_blank' } }] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ type: 'text', text: s.slice(at) });
  return out;
}

/** The small part of Markdown the files use, as the editor's own format */
function toDoc(md: string): Node {
  const paragraph = (s: string): Node => ({ type: 'paragraph', content: inline(s) });
  const doc: Node[] = [];
  for (const block of md.replace(/\r/g, '').trim().split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const heading = /^(#{2,3}) (.+)$/.exec(lines[0]);
    if (heading) {
      doc.push({ type: 'heading', attrs: { level: heading[1].length }, content: inline(heading[2]) });
      lines.shift();
      if (!lines.length) continue;
    }
    const list = (rx: RegExp, type: string) => {
      if (!lines.every((l) => rx.test(l))) return false;
      doc.push({ type, content: lines.map((l) => ({ type: 'listItem', content: [paragraph(l.replace(rx, ''))] })), ...(type === 'orderedList' && { attrs: { start: parseInt(lines[0], 10) } }) });
      return true;
    };
    if (list(/^- /, 'bulletList') || list(/^\d+\. /, 'orderedList')) continue;
    if (lines.every((l) => l.startsWith('> '))) { doc.push({ type: 'blockquote', content: [paragraph(lines.map((l) => l.slice(2)).join(' '))] }); continue; }
    if (lines.some((l) => /^(- |\d+\. |#)/.test(l))) throw new Error(`text and list in one block: "${lines[0].slice(0, 60)}"`);
    doc.push(paragraph(lines.join(' ')));
  }
  return { type: 'doc', content: doc };
}
const textOf = (n: Node): string => (n.text ?? '') + (n.content ?? []).map(textOf).join(n.type === 'doc' || n.type.endsWith('List') ? ' ' : '');

/** "20 000 FCFA", "Yaoundé ?" and « words » never split over two lines */
const glue = (s = '') => s.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (?=FCFA|%)/g, '$1\u00a0').replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');

export function read(file: string): Article {
  const [head, ...body] = readFileSync(join(DIR, file), 'utf8').replace(/\r/g, '').split('\n---\n');
  const h = Object.fromEntries(head.split('\n').filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  const list = (s?: string) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const content = toDoc(glue(body.join('\n---\n')));
  const text = textOf(content).replace(/\s+/g, ' ').trim();
  const a: Article = {
    slug: h.slug, title: glue(h.title), excerpt: glue(h.excerpt), lang: h.lang as 'fr' | 'en', category: h.category, type: h.type, city: h.city, hood: h.hood,
    tags: list(h.tags), listings: list(h.listings), metaTitle: h.metaTitle, metaDescription: h.metaDescription,
    content, text, minutes: Math.max(1, Math.ceil(text.split(' ').length / 200)), cover: join(DIR, 'covers', `${h.slug}.jpg`),
  };
  const wrong = [
    !/^[a-z0-9-]{3,80}$/.test(a.slug ?? '') && 'slug', !(a.title?.length <= 160) && 'title', !(a.excerpt?.length <= 300) && 'excerpt', !['fr', 'en'].includes(a.lang) && 'lang',
    !TYPES.includes(a.type) && 'type', !a.category && 'category', !(a.metaTitle?.length <= 60) && `metaTitle (${a.metaTitle?.length}, 60 at most)`,
    !(a.metaDescription?.length <= 160) && `metaDescription (${a.metaDescription?.length}, 160 at most)`, a.listings.some((l) => !/^[a-f0-9]{24}$/.test(l)) && 'listings', !existsSync(a.cover) && 'cover missing',
  ].filter(Boolean);
  if (wrong.length) throw new Error(`${file}: ${wrong.join(', ')}`);
  return a;
}
const links = (n: Node): string[] => [...(n.marks ?? []).filter((m) => m.type === 'link').map((m) => String(m.attrs?.href)), ...(n.content ?? []).flatMap(links)];
/** The same text without its links to pages the site doesn't have (yet) */
const unlink = (n: Node, dead: Set<string>): Node => ({
  ...n,
  ...(n.marks && { marks: n.marks.filter((m) => m.type !== 'link' || !dead.has(String(m.attrs?.href))) }),
  ...(n.content && { content: n.content.map((c) => unlink(c, dead)) }),
});
async function deadLinks(all: string[]): Promise<Set<string>> {
  const dead = new Set<string>();
  const todo = [...new Set(all)].filter((l) => l.startsWith('/') && !l.includes('/insights/'));
  const one = async () => {
    for (let l = todo.pop(); l; l = todo.pop()) {
      let status = 0;
      for (let t = 0; t < 2 && (!status || status >= 500); t++) status = await fetch(SITE + l, { signal: AbortSignal.timeout(40_000) }).then((r) => (r.body?.cancel(), r.status), () => 0);
      if (!(status >= 200 && status < 400)) dead.add(l); // not there, or no answer: better no link than a broken one
    }
  };
  await Promise.all([1, 2, 3, 4].map(one));
  return dead;
}
const slugOf = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  const problems: string[] = [];
  const articles = readdirSync(DIR).filter((f) => f.endsWith('.md')).sort().flatMap((f) => { try { return [read(f)]; } catch (e: any) { problems.push(e.message); return []; } });
  const credits: Record<string, Credit> = existsSync(join(DIR, 'covers.json')) ? JSON.parse(readFileSync(join(DIR, 'covers.json'), 'utf8')) : {};
  const known = new Map(articles.map((a) => [a.slug, a]));
  if (known.size !== articles.length) problems.push('two articles have the same slug');
  for (const a of articles) {
    if (!credits[a.slug]) problems.push(`${a.slug}: no credit for its photo in covers.json`);
    for (const l of links(a.content)) {
      if (!l.startsWith(`/${a.lang}/`)) problems.push(`${a.slug}: link in the wrong language ${l}`);
      const other = /\/insights\/(.+)$/.exec(l)?.[1];
      if (other && !known.has(other)) problems.push(`${a.slug}: link to an article that doesn't exist ${l}`);
    }
  }
  if (problems.length) throw new Error(`Nothing was done:\n  ${problems.join('\n  ')}`);
  console.log(`${articles.length} articles read (${articles.filter((a) => a.lang === 'fr').length} French, ${articles.filter((a) => a.lang === 'en').length} English)`);
  if (CHECK) return;

  const dead = await deadLinks(articles.flatMap((a) => links(a.content)));
  if (dead.size) console.log(`${dead.size} pages were not found on ${SITE}, their links are left out:\n  ${[...dead].sort().join('\n  ')}`);

  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI (the .env of the API)');
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db!;
  const [posts, categories, tags, authors, homes] = ['posts', 'categories', 'tags', 'authorprofiles', 'properties'].map((n) => db.collection(n));
  console.log(`${APPLY ? 'Publishing' : 'Dry run (add --apply to publish)'} in "${db.databaseName}" on ${mongoose.connection.host}`);

  const author = await authors.findOne({ slug: AUTHOR });
  if (!author) throw new Error(`No author "${AUTHOR}"`);
  const byCategory = new Map((await categories.find({}).toArray()).map((c) => [c.slug as string, c._id]));
  const missing = [...new Set(articles.map((a) => a.category))].filter((c) => !byCategory.has(c));
  if (missing.length) throw new Error(`No category ${missing.join(', ')}`);

  let done = 0;
  const now = Date.now();
  const touched = new Set<string>();
  for (const [i, a] of articles.entries()) {
    const was = await posts.findOne({ slug: a.slug }, { projection: { _id: 1, publishedAt: 1 } });
    if (was && !UPDATE) { console.log(`already there  ${a.slug}`); continue; }
    const ids = a.listings.map((l) => new mongoose.Types.ObjectId(l));
    // Only homes still on the site
    const live = (await homes.find({ _id: { $in: ids }, isActive: { $ne: false }, approvalStatus: 'approved' }, { projection: { _id: 1 } }).toArray()).map((h) => String(h._id));
    const gone = a.listings.length - live.length;
    console.log(`${APPLY ? (was ? 'rewritten' : 'published') : was ? 'would rewrite' : 'would publish'}  [${a.lang}] ${a.title}${gone ? `  (${gone} of its homes no longer online, left out)` : ''}`);
    done++;
    if (!APPLY) continue;

    // Loaded here: it reads the Cloudinary settings, which a dry run doesn't need
    const { uploadBufferToCloudinary } = await import('../src/utils/cloudinary');
    const up = await uploadBufferToCloudinary(readFileSync(a.cover), { folder: 'horohouse/insights/covers', publicId: a.slug, resourceType: 'image' });
    const tagIds: any[] = [];
    for (const name of a.tags) {
      const slug = slugOf(name);
      await tags.updateOne({ slug }, { $setOnInsert: { name, slug, usageCount: 0, isActive: true, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
      tagIds.push((await tags.findOne({ slug }))!._id);
    }
    const c = credits[a.slug];
    const at = new Date(now - i * 60_000); // the first file is the newest: it leads the page
    await posts.updateOne({ slug: a.slug }, {
      $set: {
        title: a.title, excerpt: a.excerpt, lang: a.lang, content: unlink(a.content, dead), contentText: a.text, readingTimeMinutes: a.minutes, postType: a.type,
        author: author._id, category: byCategory.get(a.category), tags: tagIds, status: 'published', updatedAt: new Date(),
        coverImage: { url: up.secure_url, publicId: up.public_id, width: up.width, height: up.height, alt: c.alt, caption: captionOf(c, a.lang) },
        seo: { metaTitle: a.metaTitle, metaDescription: a.metaDescription, ogTitle: a.title, ogDescription: a.excerpt, ogImage: up.secure_url, noIndex: false },
        relatedListings: ids.filter((id) => live.includes(String(id))),
        ...(a.city && { neighborhood: { name: a.hood ?? a.city, city: a.city, country: 'Cameroon' } }),
      },
      $setOnInsert: {
        slug: a.slug, publishedAt: at, createdAt: at, isFeatured: false, isTrending: false, isPinned: false, isAiGenerated: true, coAuthors: [],
        viewCount: 0, shareCount: 0, likeCount: 0, commentCount: 0, submittedBy: author.user, publishedBy: author.user,
        editorialLog: [{ action: 'published', performedBy: author.user, note: 'scripts/seed-articles.ts', at: new Date() }],
      },
    }, { upsert: true });
    touched.add(a.category);
  }
  // The counters the site shows, counted again rather than added to
  if (touched.size) {
    for (const c of touched) await categories.updateOne({ slug: c }, { $set: { postCount: await posts.countDocuments({ category: byCategory.get(c), status: 'published' }) } });
    await authors.updateOne({ _id: author._id }, { $set: { publishedPostCount: await posts.countDocuments({ author: author._id, status: 'published' }) } });
    for await (const t of tags.find({})) await tags.updateOne({ _id: t._id }, { $set: { usageCount: await posts.countDocuments({ tags: t._id, status: 'published' }) } });
  }
  console.log(`${done} ${APPLY ? 'done' : 'to do'}, ${articles.length - done} left as they are`);
  await mongoose.disconnect();
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
