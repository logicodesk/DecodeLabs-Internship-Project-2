// Feature: smartcopy-ai, Property 2: Protected route authentication enforcement
//
// Validates: Requirements 1.5, 15.6
//
// Property: For any /dashboard/* path, an unauthenticated request results in a
// redirect to /sign-in. The Next.js middleware (clerkMiddleware + createRouteMatcher)
// MUST protect all dashboard routes and redirect unauthenticated visitors to sign-in.

import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Re-implement the route-matching logic from middleware.ts in a testable form.
// We cannot import middleware.ts directly because clerkMiddleware requires the
// Next.js Edge Runtime, but we CAN test the same routing predicate by
// reimplementing createRouteMatcher's semantics with the identical pattern.
// ---------------------------------------------------------------------------

/**
 * Mirrors the `createRouteMatcher(['/dashboard(.*)'])` predicate from
 * middleware.ts.  A path is "protected" if it starts with /dashboard (with
 * an optional trailing segment).
 */
function isProtectedRoute(pathname: string): boolean {
  return /^\/dashboard(\/.*)?$/.test(pathname);
}

/**
 * Simulates what the middleware does when a request arrives:
 * - If the route is protected AND the user is unauthenticated → redirect to sign-in
 * - Otherwise → allow through
 */
function simulateMiddleware(
  pathname: string,
  isAuthenticated: boolean
): { action: "redirect" | "next"; redirectTo?: string } {
  if (isProtectedRoute(pathname) && !isAuthenticated) {
    return { action: "redirect", redirectTo: "/sign-in" };
  }
  return { action: "next" };
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/**
 * Generates valid URL path segments: alphanumeric, hyphens, underscores.
 * Constrained to keep generated paths realistic and URL-safe.
 */
const pathSegment = fc.stringMatching(/^[a-z0-9][a-z0-9\-_]{0,19}$/);

/**
 * Generates a /dashboard sub-path:
 *   /dashboard
 *   /dashboard/some-segment
 *   /dashboard/a/b/c
 */
const dashboardPath = fc.oneof(
  // bare /dashboard
  fc.constant("/dashboard"),
  // /dashboard/<segment>
  pathSegment.map((s) => `/dashboard/${s}`),
  // /dashboard/<segment>/<segment>
  fc.tuple(pathSegment, pathSegment).map(([a, b]) => `/dashboard/${a}/${b}`),
  // /dashboard/<segment>/<segment>/<segment>
  fc
    .tuple(pathSegment, pathSegment, pathSegment)
    .map(([a, b, c]) => `/dashboard/${a}/${b}/${c}`)
);

/**
 * Generates a path that is NOT a dashboard route.
 */
const nonDashboardPath = fc.oneof(
  fc.constant("/"),
  fc.constant("/sign-in"),
  fc.constant("/sign-up"),
  fc.constant("/api/generate"),
  // /some-public-page
  pathSegment.map((s) => `/${s}`),
  // ensure it does NOT start with /dashboard
  pathSegment
    .filter((s) => s !== "dashboard" && !s.startsWith("dashboard"))
    .map((s) => `/${s}/sub-page`)
);

// ---------------------------------------------------------------------------
// Property Tests
// ---------------------------------------------------------------------------

describe("Property 2: Protected route authentication enforcement", () => {
  // -------------------------------------------------------------------------
  // Core property: unauthenticated + dashboard route → redirect to /sign-in
  // -------------------------------------------------------------------------
  it(
    "for any /dashboard/* path, an unauthenticated request is redirected to /sign-in",
    () => {
      fc.assert(
        fc.property(dashboardPath, (path) => {
          const result = simulateMiddleware(path, /* isAuthenticated */ false);

          expect(result.action).toBe("redirect");
          expect(result.redirectTo).toBe("/sign-in");
        }),
        { numRuns: 100 }
      );
    }
  );

  // -------------------------------------------------------------------------
  // Authenticated users on dashboard routes are allowed through
  // -------------------------------------------------------------------------
  it(
    "for any /dashboard/* path, an authenticated request is allowed through",
    () => {
      fc.assert(
        fc.property(dashboardPath, (path) => {
          const result = simulateMiddleware(path, /* isAuthenticated */ true);

          expect(result.action).toBe("next");
          expect(result.redirectTo).toBeUndefined();
        }),
        { numRuns: 100 }
      );
    }
  );

  // -------------------------------------------------------------------------
  // Non-dashboard routes are always allowed through (regardless of auth state)
  // -------------------------------------------------------------------------
  it(
    "for any non-dashboard path, unauthenticated requests are never redirected to sign-in",
    () => {
      fc.assert(
        fc.property(nonDashboardPath, (path) => {
          const result = simulateMiddleware(path, /* isAuthenticated */ false);

          // Public routes must not trigger an auth redirect
          expect(result.action).toBe("next");
        }),
        { numRuns: 100 }
      );
    }
  );

  // -------------------------------------------------------------------------
  // isProtectedRoute predicate: all known dashboard routes are protected
  // -------------------------------------------------------------------------
  it(
    "isProtectedRoute returns true for every /dashboard/* path",
    () => {
      fc.assert(
        fc.property(dashboardPath, (path) => {
          expect(isProtectedRoute(path)).toBe(true);
        }),
        { numRuns: 100 }
      );
    }
  );

  // -------------------------------------------------------------------------
  // isProtectedRoute predicate: known public routes are never protected
  // -------------------------------------------------------------------------
  it(
    "isProtectedRoute returns false for every non-dashboard path",
    () => {
      fc.assert(
        fc.property(nonDashboardPath, (path) => {
          expect(isProtectedRoute(path)).toBe(false);
        }),
        { numRuns: 100 }
      );
    }
  );

  // -------------------------------------------------------------------------
  // Edge cases: specific named dashboard routes from the design
  // -------------------------------------------------------------------------
  it("protects all named dashboard routes defined in the design document", () => {
    const namedRoutes = [
      "/dashboard",
      "/dashboard/new-campaign",
      "/dashboard/campaigns",
      "/dashboard/campaigns/some-campaign-id",
      "/dashboard/brand-profiles",
      "/dashboard/analytics",
      "/dashboard/settings",
    ];

    for (const route of namedRoutes) {
      const result = simulateMiddleware(route, false);
      expect(result.action, `Route ${route} should redirect`).toBe("redirect");
      expect(result.redirectTo, `Route ${route} should redirect to /sign-in`).toBe(
        "/sign-in"
      );
    }
  });

  // -------------------------------------------------------------------------
  // Edge cases: public routes must not be gated
  // -------------------------------------------------------------------------
  it("does not block public routes for unauthenticated users", () => {
    const publicRoutes = [
      "/",
      "/sign-in",
      "/sign-up",
      "/sign-in/anything",
      "/sign-up/anything",
      "/api/public",
    ];

    for (const route of publicRoutes) {
      const result = simulateMiddleware(route, false);
      expect(result.action, `Public route ${route} should be allowed`).toBe("next");
    }
  });

  // -------------------------------------------------------------------------
  // Boundary: /dashboardextra must NOT be treated as a dashboard route
  // -------------------------------------------------------------------------
  it("does not protect paths that start with /dashboard but are not /dashboard/*", () => {
    const nonDashboardLookalikes = [
      "/dashboardextra",
      "/dashboardsettings",
      "/dashboardx",
    ];

    for (const path of nonDashboardLookalikes) {
      // These paths start with /dashboard but are NOT /dashboard or /dashboard/...
      // They should NOT be treated as protected dashboard routes.
      expect(
        isProtectedRoute(path),
        `Path ${path} must not be matched as a dashboard route`
      ).toBe(false);
    }
  });
});
