import { readFileSync } from 'fs';
import { join } from 'path';
import mongoose from 'mongoose';
import { SIGNED_IN_FIELDS } from './auth.service';
import { UserSchema } from '../users/schemas/user.schema';

// Every signed-in request reads the account with only these fields. A field used by the guards but
// missing here would silently be empty (a team member losing their access, for example).
describe('SIGNED_IN_FIELDS', () => {
  const fields = SIGNED_IN_FIELDS.split(' ');
  const strategy = readFileSync(join(__dirname, 'strategies/jwt.strategy.ts'), 'utf8').replace(/\/\/.*$/gm, '');

  it('has every field the sign-in check hands on', () => {
    const read = [...strategy.matchAll(/\buser(?: as any\))?\.(?!schema)(\w+)/g)].map((m) => m[1]).filter((f) => f !== '_id');
    expect(read.length).toBeGreaterThan(15);
    for (const f of read) expect(fields).toContain(f);
  });

  it('names real fields, the hidden password included, and not the heavy ones', () => {
    const User = mongoose.model('SignedInFieldsUser', UserSchema.clone().set('autoIndex', false).set('autoCreate', false));
    for (const f of fields) expect(User.schema.path(f) ?? User.schema.pathType(f)).not.toBe('adhocOrUndefined');
    const query: any = User.findById(new mongoose.Types.ObjectId()).select(SIGNED_IN_FIELDS);
    query._applyPaths();
    const asked = query._fields;
    expect(asked.password).toBe(1);
    expect(asked['sessions.id']).toBe(1);
    for (const heavy of ['searchHistory', 'recentlyViewed', 'favorites', 'hostProfile']) expect(asked[heavy]).toBeUndefined();
  });

  it('keeps the values set on the account', () => {
    const User = mongoose.models.SignedInFieldsUser;
    const got: any = (User as any).hydrate({ _id: new mongoose.Types.ObjectId(), isActive: true, sessions: [{ id: 's1', isActive: true }], staffPermissions: ['users'] }, Object.fromEntries(fields.map((f) => [f, 1])));
    expect(got.sessions.find((s: any) => s.id === 's1' && s.isActive)).toBeTruthy();
    expect([...got.staffPermissions]).toEqual(['users']);
  });
});
