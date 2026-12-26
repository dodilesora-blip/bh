import { createHash } from 'crypto';
import type { FastifyInstance } from 'fastify';

/** Public lists and pages, the same for everyone. Nothing personal is ever marked. */
const SAME_FOR_ALL = /^\/api\/v1\/(properties|insights|reviews|student-properties|scholarships|rooms)(\/|\?|$)/;

/**
 * "Nothing changed" answers. Each public answer carries a short fingerprint; a phone or browser that
 * still has that answer sends the fingerprint back, and gets an empty 304 instead of the whole list
 * again. Phones do this by themselves. `private, no-cache` = the phone may keep it, but always asks.
 */
export function answerUnchanged(fastify: FastifyInstance): void {
  fastify.addHook('onSend', async (req, reply, payload) => {
    if (req.method !== 'GET' || reply.statusCode !== 200 || typeof payload !== 'string') return payload;
    if (!SAME_FOR_ALL.test(req.url)) return payload;
    if (req.headers.authorization || (req as any).cookies?.access_token) return payload;
    if (reply.getHeader('cache-control') || reply.getHeader('etag')) return payload;

    // Weak (W/): the hosting compresses answers on the way
    const tag = `W/"${createHash('sha1').update(payload).digest('base64url')}"`;
    reply.header('etag', tag).header('cache-control', 'private, no-cache');
    const known = String(req.headers['if-none-match'] ?? '').split(',').map((t) => t.trim().replace(/^W\//, ''));
    if (!known.includes(tag.slice(2))) return payload;
    reply.code(304).removeHeader('content-length').removeHeader('content-type');
    return null;
  });
}
