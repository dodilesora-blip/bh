import Fastify from 'fastify';
import { answerUnchanged } from './unchanged';

describe('answerUnchanged', () => {
  const list = { properties: [{ id: 1, title: 'Studio meublé' }] };
  const make = () => {
    const f = Fastify();
    answerUnchanged(f as any);
    f.get('/api/v1/properties', async () => list);
    f.get('/api/v1/properties/none', async (_r, reply) => reply.code(404).send({ message: 'no' }));
    f.get('/api/v1/users/me', async () => ({ name: 'x' }));
    return f;
  };

  it('answers 304 with nothing in it when the phone already has the list', async () => {
    const f = make();
    const first = await f.inject('/api/v1/properties');
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual(list);
    expect(first.headers['cache-control']).toBe('private, no-cache');
    const tag = first.headers.etag as string;
    for (const known of [tag, tag.replace('W/', ''), `"other", ${tag}`]) {
      const again = await f.inject({ url: '/api/v1/properties', headers: { 'if-none-match': known } });
      expect(again.statusCode).toBe(304);
      expect(again.body).toBe('');
      expect(again.headers.etag).toBe(tag);
    }
  });

  it('sends the list again when it changed', async () => {
    const f = make();
    const again = await f.inject({ url: '/api/v1/properties', headers: { 'if-none-match': '"old"' } });
    expect(again.statusCode).toBe(200);
    expect(again.json()).toEqual(list);
  });

  it('never marks personal answers, signed-in requests or errors', async () => {
    const f = make();
    expect((await f.inject('/api/v1/users/me')).headers.etag).toBeUndefined();
    expect((await f.inject('/api/v1/properties/none')).headers.etag).toBeUndefined();
    const signedIn = await f.inject({ url: '/api/v1/properties', headers: { authorization: 'Bearer x' } });
    expect(signedIn.headers.etag).toBeUndefined();
  });
});
