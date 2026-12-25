// Local authentication and roles. Disabled by default so the existing
// single-user loopback workflow and its acceptance tests are unchanged.
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { logEvent } from '../logger.ts';

export type Role = 'admin' | 'operator' | 'viewer' | 'analyst';
export interface AuthUser {
  id: string;
  username: string;
  role: Role;
}

const AUTH_SETTING = 'local_auth_enabled';
const SESSION_MS = 8 * 60 * 60 * 1000;

export function isAuthEnabled(db: DatabaseSync): boolean {
  const row = db.prepare("SELECT value_json FROM settings WHERE key=?").get(AUTH_SETTING) as { value_json: string } | undefined;
  return Boolean(row && JSON.parse(row.value_json) === true);
}

export function setAuthEnabled(db: DatabaseSync, enabled: boolean): void {
  db.prepare('INSERT OR REPLACE INTO settings (key,value_json) VALUES (?,?)')
    .run(AUTH_SETTING, JSON.stringify(enabled));
  // Disabling auth ends every local session so an old token cannot silently
  // become valid again if auth is re-enabled within its lifetime.
  if (!enabled) db.prepare('DELETE FROM auth_sessions').run();
  logEvent({ level: 'info', event: 'local_auth_toggled', detail: enabled ? 'enabled' : 'disabled' });
}

export function userCount(db: DatabaseSync): number {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n || 0);
}

export function listUsers(db: DatabaseSync): AuthUser[] {
  return db.prepare('SELECT id, username, role FROM users ORDER BY username').all() as unknown as AuthUser[];
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function createUser(db: DatabaseSync, username: string, password: string, role: Role): AuthUser {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,32}$/.test(clean)) throw new Error('Username must be 3-32 letters, numbers, dot, dash or underscore.');
  if (password.length < 10) throw new Error('Password must be at least 10 characters.');
  if (!['admin', 'operator', 'viewer', 'analyst'].includes(role)) throw new Error('Unknown role.');
  const user: AuthUser = { id: `usr_${crypto.randomBytes(6).toString('hex')}`, username: clean, role };
  db.prepare('INSERT INTO users (id,username,password_hash,role,created_at) VALUES (?,?,?,?,?)')
    .run(user.id, clean, hashPassword(password), role, new Date().toISOString());
  logEvent({ level: 'info', event: 'local_user_created', detail: `${clean} (${role})` });
  return user;
}

export function deleteUser(db: DatabaseSync, userId: string): void {
  db.prepare('DELETE FROM users WHERE id=?').run(userId);
  db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(userId);
}

export function login(db: DatabaseSync, username: string, password: string): { token: string; user: AuthUser } | null {
  const row = db.prepare('SELECT id, username, password_hash, role FROM users WHERE username=?')
    .get(username.trim().toLowerCase()) as (AuthUser & { password_hash: string }) | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  const token = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  purgeExpiredSessions(db);
  db.prepare('INSERT INTO auth_sessions (token,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(token, row.id, new Date(now).toISOString(), new Date(now + SESSION_MS).toISOString());
  return { token, user: { id: row.id, username: row.username, role: row.role } };
}

// Failed-sign-in throttling. Keys combine the client address with the supplied
// username so one client cannot lock out another account, and the same account
// cannot be locked out from a different address. State is in memory; a server
// restart clears it, which is acceptable for this local tool.
const MAX_FAILED_LOGINS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const LOGIN_FAILURE_DELAY_MS = 250;
interface LoginThrottle {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}
const loginThrottles = new Map<string, LoginThrottle>();

function purgeLoginThrottles(now: number): void {
  for (const [key, state] of loginThrottles) {
    if (now - state.firstFailureAt > LOGIN_LOCKOUT_MS && state.lockedUntil <= now) {
      loginThrottles.delete(key);
    }
  }
}

export type ProtectedLogin =
  | { ok: true; token: string; user: AuthUser }
  | { ok: false; status: number; error: string };

export async function loginWithProtection(
  db: DatabaseSync,
  username: string,
  password: string,
  client = '',
): Promise<ProtectedLogin> {
  const clean = username.trim().toLowerCase();
  const key = `${client}:${clean}`;
  const now = Date.now();
  purgeLoginThrottles(now);
  let state = loginThrottles.get(key);
  if (!state || (state.lockedUntil > 0 && now >= state.lockedUntil) || now - state.firstFailureAt > LOGIN_LOCKOUT_MS) {
    state = { failures: 0, firstFailureAt: now, lockedUntil: 0 };
    loginThrottles.set(key, state);
  }
  if (state.lockedUntil > now) {
    const seconds = Math.ceil((state.lockedUntil - now) / 1000);
    return { ok: false, status: 429, error: `Too many failed sign-in attempts. Try again in ${seconds} seconds.` };
  }
  const result = login(db, clean, password);
  if (!result) {
    state.failures += 1;
    audit(db, null, 'auth.login_failed', clean, { client, failures: state.failures });
    if (state.failures >= MAX_FAILED_LOGINS) {
      state.lockedUntil = now + LOGIN_LOCKOUT_MS;
      logEvent({ level: 'warn', event: 'auth.login_lockout', detail: `${clean} from ${client || 'unknown'}` });
    } else {
      await new Promise<void>((resolve) => setTimeout(resolve, LOGIN_FAILURE_DELAY_MS * state.failures));
    }
    return { ok: false, status: 401, error: 'Invalid username or password.' };
  }
  loginThrottles.delete(key);
  return { ok: true, ...result };
}

// Expired sessions are rejected by userForToken but would otherwise stay in the
// table forever. Purge them at startup and after each successful sign-in.
export function purgeExpiredSessions(db: DatabaseSync): number {
  const result = db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(new Date().toISOString());
  return Number(result.changes ?? 0);
}

export function userForToken(db: DatabaseSync, token: string | undefined): AuthUser | null {
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return null;
  const row = db.prepare(`
    SELECT u.id, u.username, u.role, s.expires_at
    FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?
  `).get(token) as (AuthUser & { expires_at: string }) | undefined;
  if (!row || Date.parse(row.expires_at) <= Date.now()) return null;
  return { id: row.id, username: row.username, role: row.role };
}

export function logout(db: DatabaseSync, token: string | undefined): void {
  if (token) db.prepare('DELETE FROM auth_sessions WHERE token=?').run(token);
}

// Proposed panel names mapped to the roles that already exist in this app.
export const ROLE_PANELS: Record<Role, { name: string; description: string }> = {
  operator: { name: 'Customer · Upload Workspace', description: 'Uploads projects, watches progress, downloads reports; sees only owned projects.' },
  viewer: { name: 'Partner · Analysis Monitor', description: 'Reads job status, findings and exports; cannot change source or AI settings.' },
  analyst: { name: 'Analyst · Review Workspace', description: 'Reads every project, triages findings, manages baselines and regenerates reports; cannot upload, delete or change settings.' },
  admin: { name: 'Admin · System Control', description: 'Manages users and settings, deletes projects and inspects sources for support.' },
};

export function canAccessProject(user: AuthUser | null, ownerId: string | null | undefined): boolean {
  if (!user) return true; // auth disabled — existing single-user mode
  if (user.role === 'operator') return Boolean(ownerId && ownerId === user.id);
  return true; // partner (viewer) and admin may read any project
}

export function can(user: AuthUser | null, action: 'read' | 'write' | 'admin'): boolean {
  if (!user) return false;
  if (action === 'admin') return user.role === 'admin';
  if (action === 'write') return user.role === 'admin' || user.role === 'operator';
  return true;
}

export function audit(db: DatabaseSync, actorId: string | null, action: string, target: string, detail: Record<string, unknown> = {}): void {
  db.prepare('INSERT INTO audit_log (id,actor_id,action,target,detail_json,created_at) VALUES (?,?,?,?,?,?)')
    .run(`aud_${crypto.randomBytes(6).toString('hex')}`, actorId, action, target, JSON.stringify(detail), new Date().toISOString());
}
