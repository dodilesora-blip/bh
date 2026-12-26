import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import * as jwt from 'jsonwebtoken';

/** Requests a minute to one route for one person (or one address without an account), unless the route sets its own */
export const REQUESTS_A_MINUTE = 300;

/**
 * Who a request counts for. Mobile networks in Cameroon put thousands of phones behind one
 * internet address: counted by address only, people opening the app at the same time used up each
 * other's requests and got errors. A signed-in person is now counted on
 * their own. Only a token this server signed counts, so nobody can invent identities.
 *
 * Routes with their own limit (sign-in, password reset, payments…) still count by address.
 */
@Injectable()
export class FairThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>, context?: ExecutionContext): Promise<string> {
    const ip = await super.getTracker(req);
    if (!context || this.hasOwnLimit(context)) return ip;
    const id = signedInId(req);
    return id ? `user:${id}` : ip;
  }

  /** The route or its controller has a @Throttle of its own */
  private hasOwnLimit(context: ExecutionContext): boolean {
    return this.reflector.getAllAndOverride<number | undefined>('THROTTLER:LIMITdefault', [context.getHandler(), context.getClass()]) !== undefined;
  }
}

/** The account id in a valid access token, else null. Expired or altered tokens count as nobody. */
export function signedInId(req: Record<string, any>, secret = process.env.JWT_SECRET): string | null {
  if (!secret) return null;
  const header = req.headers?.authorization;
  const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : req.cookies?.access_token;
  if (!token || typeof token !== 'string') return null;
  try {
    const payload: any = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return typeof payload?.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
