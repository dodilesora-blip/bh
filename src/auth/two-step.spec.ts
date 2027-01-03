import { AuthService } from './auth.service';

/** One account in memory, with the few MongoDB operations this uses */
function make(over: any = {}) {
  const user: any = { _id: 'u1', email: 'awa@example.com', name: 'Awa', isActive: true, password: 'hash', twoFactorEnabled: true, toJSON: () => ({ id: 'u1' }), ...over };
  const q = (v: any) => { const p: any = Promise.resolve(v); p.select = () => q(v); p.lean = () => q(v); return p; };
  const ok = (f: any) => Object.entries(f).every(([k, c]: any) =>
    c && typeof c === 'object' && !(c instanceof Date)
      ? ('$gt' in c ? user[k] > c.$gt : (user[k] ?? 0) < c.$lt)
      : user[k] === c);
  const apply = (u: any) => {
    Object.assign(user, u.$set ?? {});
    for (const k of Object.keys(u.$unset ?? {})) delete user[k];
    for (const [k, n] of Object.entries(u.$inc ?? {})) user[k] = (user[k] ?? 0) + (n as number);
  };
  const model: any = {
    findById: () => q(user),
    updateOne: jest.fn(async (f: any, u: any) => { if (!ok(f)) return { modifiedCount: 0 }; apply(u); return { modifiedCount: 1 }; }),
    findOneAndUpdate: (f: any, u: any) => { if (!ok(f)) return q(null); const before = { ...user }; apply(u); return q(before); },
  };
  const s: any = Object.create(AuthService.prototype);
  const sent: string[] = [];
  s.userModel = model;
  s.logger = { log: () => undefined, error: () => undefined, warn: () => undefined };
  s.emailService = { sendSignInCode: jest.fn(async (_e: string, _n: string, code: string) => { sent.push(code); return true; }) };
  s.generateTokens = jest.fn(async () => ({ accessToken: 'a', refreshToken: 'r' }));
  return { s, user, sent };
}
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

describe('two-step sign-in', () => {
  it('the right ticket and code sign in, once', async () => {
    const { s, user, sent } = make();
    const ticket = await s.sendTwoFactorCode(user, 'login');
    expect(JSON.stringify(user)).not.toContain(sent[0]);
    await expect(s.loginWithTwoFactor(ticket, sent[0])).resolves.toMatchObject({ accessToken: 'a' });
    await expect(s.loginWithTwoFactor(ticket, sent[0])).rejects.toThrow('no longer works');
  });

  it('five wrong tries and the right code is refused too', async () => {
    const { s, user, sent } = make();
    const ticket = await s.sendTwoFactorCode(user, 'login');
    for (let i = 0; i < 5; i++) await expect(s.loginWithTwoFactor(ticket, wrong(sent[0]))).rejects.toThrow('Wrong code');
    await expect(s.loginWithTwoFactor(ticket, sent[0])).rejects.toThrow('no longer works');
  });

  it('asking again straight away sends no second email and gives no new tries', async () => {
    const { s, user, sent } = make();
    await s.sendTwoFactorCode(user, 'login');
    user.twoFactorAttempts = 4;
    const ticket = await s.sendTwoFactorCode(user, 'login');
    expect(sent).toHaveLength(1);
    expect(user.twoFactorAttempts).toBe(4);
    await expect(s.loginWithTwoFactor(ticket, sent[0])).resolves.toBeDefined();
  });

  it('an expired code, or one meant for the settings, does not sign in', async () => {
    const { s, user, sent } = make();
    const ticket = await s.sendTwoFactorCode(user, 'login');
    user.twoFactorExpires = new Date(Date.now() - 1);
    await expect(s.loginWithTwoFactor(ticket, sent[0])).rejects.toThrow('no longer works');
    const other = await s.sendTwoFactorCode(user, 'off');
    await expect(s.loginWithTwoFactor(other, sent[1])).rejects.toThrow('no longer works');
  });

  it('switching it on needs the emailed code, and a password', async () => {
    const { s, user, sent } = make({ twoFactorEnabled: false });
    await expect(s.requestTwoFactorChange('u1', true)).resolves.toEqual({ email: 'aw•••@example.com' });
    expect(user.twoFactorEnabled).toBe(false);
    await s.confirmTwoFactorChange('u1', true, sent[0]);
    expect(user.twoFactorEnabled).toBe(true);
    await expect(make({ twoFactorEnabled: false, password: undefined }).s.requestTwoFactorChange('u1', true)).rejects.toThrow('password');
  });
});
