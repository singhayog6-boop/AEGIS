import { can, type AuthUser } from './authService.ts';

// Single place that decides what a role may do on a route. The router-wide
// guard in routes.ts uses it, and tests exercise the matrix directly.
export const ADMIN_ROUTES: RegExp[] = [
  /^\/auth\/(users|enable|disable)(?:\/|$)/,
  /^\/settings(?:\/|$)/,
  /^\/provider\/key$/,
  /^\/provider\/openrouter\/key$/,
  /^\/provider\/test$/,
  /^\/provider\/openrouter\/test$/,
];

// Mutating routes an analyst may use: triage dispositions and report refresh.
// Everything else that mutates needs write access (operator/admin).
export const TRIAGE_ROUTES: RegExp[] = [
  /^\/projects\/[^/]+\/baseline(?:\/|$)/,
  /^\/analyses\/[^/]+\/reports\/regenerate$/,
];

export type RouteAccess = 'read' | 'write' | 'admin' | 'triage';

export function requiredAccess(method: string, routePath: string): RouteAccess {
  if (method === 'GET' || method === 'HEAD') return 'read';
  if (ADMIN_ROUTES.some((pattern) => pattern.test(routePath))) return 'admin';
  if (TRIAGE_ROUTES.some((pattern) => pattern.test(routePath))) return 'triage';
  return 'write';
}

export function canAccessRoute(user: AuthUser, method: string, routePath: string): boolean {
  switch (requiredAccess(method, routePath)) {
    case 'read':
      return can(user, 'read');
    case 'admin':
      return can(user, 'admin');
    case 'triage':
      return can(user, 'write') || user.role === 'analyst';
    default:
      return can(user, 'write');
  }
}
