import 'reflect-metadata';
import { readdirSync } from 'fs';
import { join, relative } from 'path';
import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../users/schemas/user.schema';
import { JwtAuthGuard } from './guards/jwt.auth.guard';
import { ROLES_KEY, RolesGuard } from './guards/roles.guard';
import { AREA_KEY, TEAM_AREAS } from './team-areas';

/**
 * Walks every route of every controller, so a new admin route with a missing guard fails here
 * before it reaches anyone. No server or database: only the decorators and the real RolesGuard.
 */
const SRC = join(__dirname, '..');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.controller.ts') ? [join(dir, e.name)] : [],
  );

interface Route { name: string; path: string; cls: any; handler: any; guards: any[]; roles?: UserRole[]; areas?: string[]; isPublic: boolean }
const reflector = new Reflector();
const routes: Route[] = files(SRC).flatMap((file) =>
  Object.values(require(file) as Record<string, any>)
    .filter((cls) => typeof cls === 'function' && Reflect.hasMetadata(PATH_METADATA, cls) && cls.prototype)
    .flatMap((cls) =>
      Object.getOwnPropertyNames(cls.prototype)
        .map((key) => cls.prototype[key])
        .filter((h) => typeof h === 'function' && Reflect.hasMetadata(METHOD_METADATA, h))
        .flatMap((handler) => {
          const one = (v: any) => (Array.isArray(v) ? v : [v]);
          const both = [handler, cls];
          return one(Reflect.getMetadata(PATH_METADATA, cls)).flatMap((base) =>
            one(Reflect.getMetadata(PATH_METADATA, handler)).map((sub) => {
              const path = `/${base}/${sub}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
              return {
                name: `${RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)]} ${path}`,
                path, cls, handler,
                guards: [...(Reflect.getMetadata(GUARDS_METADATA, cls) ?? []), ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? [])],
                roles: reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, both),
                areas: reflector.getAllAndOverride<string[]>(AREA_KEY, both),
                isPublic: !!reflector.getAllAndOverride<boolean>('isPublic', both),
              };
            }),
          );
        }),
    ),
);

const guard = new RolesGuard(reflector);
const allows = (r: Route, user: any) => {
  try {
    return guard.canActivate({
      getHandler: () => r.handler, getClass: () => r.cls,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as any);
  } catch {
    return false;
  }
};
const names = (list: Route[]) => list.map((r) => r.name).sort();
const adminOnly = routes.filter((r) => r.roles?.length === 1 && r.roles[0] === UserRole.ADMIN);
const everyoneElse = Object.values(UserRole).filter((r) => r !== UserRole.ADMIN);

/** Routes anyone can call without signing in. Adding one here is a decision, not an accident. */
const OPEN = new Set<string>([
  'POST /auth/login/code',
  'GET /auth/google',
  'GET /auth/google/callback',
  'GET /bookings/availability/:propertyId',
  'GET /boosts/active',
  'GET /boosts/options',
  'GET /boosts/pricing',
  'GET /checkout/return',
  'GET /community/authors/:userId',
  'GET /community/authors/:userId/posts',
  'GET /community/posts',
  'GET /community/posts/:id',
  'GET /community/posts/:id/replies',
  'GET /community/posts/by-slug/:slug',
  'GET /community/stats',
  'GET /comparisons/public',
  'GET /comparisons/share/:shareToken',
  // The link in holiday emails: needs the code made for that address
  'GET /event-messages/stop',
  'GET /geocode/reverse',
  'GET /geocode/search',
  'GET /hall-bookings/taken/:propertyId',
  'GET /health',
  'GET /hello',
  'GET /history/most-viewed-properties',
  'GET /history/popular-cities',
  'GET /insights',
  'GET /insights/:slug',
  'GET /insights/:slug/related',
  'GET /insights/author/:slug',
  'GET /insights/categories',
  'GET /insights/category/:slug',
  'GET /insights/featured',
  'GET /insights/market',
  'GET /insights/neighborhood/:slug',
  'GET /insights/search',
  'GET /insights/tag/:slug',
  'GET /insights/tags/popular',
  'GET /insights/trending',
  'GET /newsletter/unsubscribe',
  'GET /newsletter/confirm',
  'GET /properties',
  'GET /properties/:id',
  'GET /properties/home',
  'GET /properties/:id/blocked-dates',
  'GET /properties/:id/nearby',
  'GET /properties/:id/short-term-details',
  'GET /properties/:id/similar',
  'GET /properties/featured',
  'GET /properties/ical/:token',
  'GET /properties/most-viewed',
  'GET /properties/nearby',
  'GET /properties/popular-cities',
  'GET /properties/recent',
  'GET /properties/search',
  'GET /properties/short-term',
  'GET /properties/slug/:slug',
  'GET /reviews',
  'GET /reviews/:id',
  'GET /reviews/agent/:agentId',
  'GET /reviews/agent/:agentId/stats',
  'GET /reviews/booking/:bookingId',
  'GET /reviews/insight/:insightId',
  'GET /reviews/property/:propertyId',
  'GET /reviews/property/:propertyId/stats',
  'GET /reviews/user/:userId/as-guest',
  'GET /rooms/:id',
  'GET /rooms/:id/availability',
  'GET /rooms/property/:propertyId',
  'GET /share/host/:id',
  'GET /share/host/:id/poster',
  'GET /share/property/:id',
  'GET /share/property/:id/poster',
  'GET /student-properties/search',
  'GET /student-properties/stats',
  'GET /subscriptions/plans',
  'GET /system-settings',
  'GET /users/:id',
  'GET /users/agents',
  'GET /users/agents/:id',
  'GET /users/agents/:id/properties',
  'GET /users/agents/:id/reviews',
  'GET /users/agents/:id/stats',
  'GET /users/hosts',
  'GET /users/hosts/:id',
  'GET /users/landlords',
  'GET /users/landlords/:id',
  'GET /users/landlords/:id/properties',
  'GET /wishlists/shared/:token',
  'PATCH /newsletter/unsubscribe',
  'POST /ai-chat/chat/guest',
  'POST /audience/acts',
  'POST /audience/here',
  'POST /auth/apple',
  'POST /auth/check-email',
  'POST /auth/forgot-password',
  'POST /auth/google/exchange',
  'POST /auth/login/email',
  'POST /auth/login/phone',
  'POST /auth/refresh',
  'POST /auth/register/email',
  'POST /auth/register/phone',
  'POST /auth/reset-password',
  'POST /auth/send-phone-code',
  'POST /auth/validate-reset-token',
  'POST /auth/verify-email',
  'POST /auth/verify-phone',
  'POST /boosts/opened',
  'POST /boosts/seen',
  'GET /boosts/ids',
  'POST /checkout/webhooks/camerpay',
  'POST /community/posts/:id/view',
  'POST /feedback',
  'POST /newsletter/subscribe',
  'POST /payments/webhook/camerpay',
  'POST /properties/tour/track',
]);

describe('who can reach each route', () => {
  it('finds the routes', () => {
    expect(files(SRC).length).toBeGreaterThan(50);
    expect(routes.length).toBeGreaterThan(600);
    expect(adminOnly.length).toBeGreaterThan(80);
  });

  it('a route with a role rule checks the sign-in, then the role', () => {
    const broken = routes.filter((r) => {
      if (!r.roles) return false;
      const jwt = r.guards.indexOf(JwtAuthGuard);
      const role = r.guards.indexOf(RolesGuard);
      return r.isPublic || jwt < 0 || role < 0 || role < jwt;
    });
    expect(names(broken)).toEqual([]);
  });

  it('every route with "admin" in its address is for admins', () => {
    const loose = routes.filter((r) => /admin/i.test(r.path) && !r.roles?.includes(UserRole.ADMIN));
    expect(names(loose)).toEqual([]);
  });

  it('no other role gets through an admin route', () => {
    const leaks = adminOnly.flatMap((r) => everyoneElse.filter((role) => allows(r, { role, staffPermissions: [] })).map((role) => `${role}: ${r.name}`));
    expect(leaks).toEqual([]);
    expect(names(adminOnly.filter((r) => !allows(r, { role: UserRole.ADMIN })))).toEqual([]);
  });

  it('a team member only gets the admin routes of their own areas', () => {
    const wrong = adminOnly.flatMap((r) => {
      const need = r.areas ?? [];
      const rest = TEAM_AREAS.filter((a) => !need.includes(a));
      const out: string[] = [];
      if (allows(r, { role: UserRole.HOST, staffPermissions: rest })) out.push(`other areas: ${r.name}`);
      if (need.length && !allows(r, { role: UserRole.HOST, staffPermissions: need })) out.push(`own area refused: ${r.name}`);
      if (!need.length && allows(r, { role: UserRole.HOST, staffPermissions: [...TEAM_AREAS] })) out.push(`owner only: ${r.name}`);
      return out;
    });
    expect(wrong).toEqual([]);
  });

  it('only the listed routes work without signing in', () => {
    const open = routes.filter((r) => r.isPublic || !r.guards.includes(JwtAuthGuard));
    expect(names(open)).toEqual([...OPEN].sort());
  });
});
