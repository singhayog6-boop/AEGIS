import { describe, expect, it } from 'vitest';
import { ROLE_PANELS, type AuthUser, type Role } from '../server/auth/authService.ts';
import { canAccessRoute, requiredAccess } from '../server/auth/routePolicy.ts';

const user = (role: Role): AuthUser => ({ id: `usr_${role}`, username: role, role });
const ROLES: Role[] = ['viewer', 'operator', 'analyst', 'admin'];

describe('route policy', () => {
  it('treats GET and HEAD as read for every role', () => {
    for (const role of ROLES) {
      expect(canAccessRoute(user(role), 'GET', '/projects/prj_1')).toBe(true);
      expect(canAccessRoute(user(role), 'HEAD', '/audit-log')).toBe(true);
    }
  });

  it('keeps uploads and project deletion to write roles', () => {
    for (const role of ['viewer', 'analyst'] as Role[]) {
      expect(canAccessRoute(user(role), 'POST', '/projects/import')).toBe(false);
      expect(canAccessRoute(user(role), 'DELETE', '/projects/prj_1')).toBe(false);
    }
    expect(canAccessRoute(user('operator'), 'POST', '/projects/import')).toBe(true);
  });

  it('lets an analyst triage but not change settings or providers', () => {
    expect(canAccessRoute(user('analyst'), 'POST', '/projects/prj_1/baseline')).toBe(true);
    expect(canAccessRoute(user('analyst'), 'DELETE', `/projects/prj_1/baseline/${'a'.repeat(64)}`)).toBe(true);
    expect(canAccessRoute(user('analyst'), 'POST', '/analyses/run_1/reports/regenerate')).toBe(true);
    expect(canAccessRoute(user('analyst'), 'PATCH', '/settings')).toBe(false);
    expect(canAccessRoute(user('analyst'), 'PUT', '/provider/openrouter/key')).toBe(false);
    expect(canAccessRoute(user('analyst'), 'POST', '/auth/users')).toBe(false);
  });

  it('reserves admin routes for admins', () => {
    for (const role of ['viewer', 'operator', 'analyst'] as Role[]) {
      expect(canAccessRoute(user(role), 'PATCH', '/settings')).toBe(false);
      expect(canAccessRoute(user(role), 'POST', '/provider/test')).toBe(false);
    }
    expect(canAccessRoute(user('admin'), 'PATCH', '/settings')).toBe(true);
  });

  it('classifies mutating routes explicitly', () => {
    expect(requiredAccess('GET', '/settings')).toBe('read');
    expect(requiredAccess('PATCH', '/settings')).toBe('admin');
    expect(requiredAccess('POST', '/projects/prj_1/baseline')).toBe('triage');
    expect(requiredAccess('POST', '/projects/import')).toBe('write');
  });

  it('exposes the analyst panel', () => {
    expect(ROLE_PANELS.analyst.name).toContain('Analyst');
  });
});
