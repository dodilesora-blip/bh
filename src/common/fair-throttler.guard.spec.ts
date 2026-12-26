import { Controller, Get } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import * as jwt from 'jsonwebtoken';
import { FairThrottlerGuard } from './fair-throttler.guard';

@Controller()
class Pages {
  @Get('list') list() { return 1; }
  @Throttle({ default: { limit: 1, ttl: 60_000 } })
  @Get('sensitive') sensitive() { return 1; }
}

describe('FairThrottlerGuard', () => {
  let app: NestFastifyApplication;
  const before = process.env.JWT_SECRET;
  const token = (sub: string, secret = 'test-secret') => ({ authorization: `Bearer ${jwt.sign({ sub }, secret)}` });
  const get = async (url: string, headers = {}) => (await app.inject({ url, headers })).statusCode;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'test-secret';
    const mod = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 2 }])],
      controllers: [Pages],
      providers: [{ provide: APP_GUARD, useClass: FairThrottlerGuard }],
    }).compile();
    app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterEach(async () => {
    process.env.JWT_SECRET = before;
    await app.close();
  });

  it('counts each signed-in person on their own, behind the same address', async () => {
    for (const who of ['a', 'b', 'c']) {
      expect([await get('/list', token(who)), await get('/list', token(who)), await get('/list', token(who))]).toEqual([200, 200, 429]);
    }
  });

  it('counts by address without a token this server signed', async () => {
    expect(await get('/list', token('a', 'someone-else'))).toBe(200);
    expect(await get('/list', { authorization: 'Bearer nonsense' })).toBe(200);
    expect(await get('/list')).toBe(429);
  });

  it('keeps counting by address on routes with their own limit', async () => {
    expect(await get('/sensitive', token('a'))).toBe(200);
    expect(await get('/sensitive', token('b'))).toBe(429);
  });
});
