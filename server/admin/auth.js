import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { count, DATA_DIR, get, httpError, insert, log, MODULES, parse, run } from './db.js';

const scryptAsync = promisify(scrypt);
const COOKIE = 'md_session';
const SESSION_MS = 7 * 24 * 3600_000;
const sha = (s) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(password) {
  if (String(password || '').length < 8) throw httpError(400, 'Use a password with at least 8 characters.');
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptAsync(String(password), salt, 64)).toString('hex')}`;
}
async function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  const actual = await scryptAsync(String(password || ''), Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
const DUMMY = `${'00'.repeat(16)}:${'00'.repeat(64)}`;

// The first owner account needs a code only someone with server access can read.
const SETUP_FILE = join(DATA_DIR, 'setup-code.txt');
export const needsSetup = () => count('SELECT COUNT(*) FROM users WHERE role_id IS NOT NULL') === 0;
export function announceSetup() {
  if (!needsSetup()) return;
  if (!existsSync(SETUP_FILE)) writeFileSync(SETUP_FILE, randomBytes(4).toString('hex'));
  console.log(`[admin] No owner account yet. Open /admin and use setup code: ${readFileSync(SETUP_FILE, 'utf8')}`);
}

const attempts = new Map();
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.reset < now) attempts.delete(k);
  const a = attempts.get(key);
  if (!a || a.reset < now) return void attempts.set(key, { n: 1, reset: now + windowMs });
  if (++a.n > max) throw httpError(429, 'Too many attempts. Wait a few minutes and try again.');
}

export function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  run('DELETE FROM sessions WHERE expires_at < ?', now);
  insert('sessions', { token_hash: sha(token), user_id: userId, created_at: now, expires_at: now + SESSION_MS });
  run("UPDATE users SET last_login_at=datetime('now') WHERE id=?", userId);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: SESSION_MS, path: '/' });
}
const readCookie = (req) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

/** Attaches req.user when a valid session cookie is present. */
export function session(req, _res, next) {
  const token = readCookie(req);
  if (token) {
    const u = get(`SELECT u.id,u.name,u.email,u.role_id,u.store_id,u.status,r.name role,r.permissions,r.locked,s.status store_status,s.name store_name
      FROM sessions x JOIN users u ON u.id=x.user_id LEFT JOIN roles r ON r.id=u.role_id LEFT JOIN stores s ON s.id=u.store_id
      WHERE x.token_hash=? AND x.expires_at>?`, sha(token), Date.now());
    if (u?.status === 'active') req.user = { ...u, permissions: parse(u.permissions, {}) };
  }
  next();
}

export const can = (req, module, level = 'view') => {
  const p = req.user?.role_id ? req.user.permissions[module] : null;
  return p === 'manage' || (level === 'view' && p === 'view');
};
/** Reads need "view", writes need "manage". */
export const need = (module) => (req, _res, next) => {
  if (!req.user?.role_id) return next(httpError(401, 'Sign in to continue.'));
  next(can(req, module, req.method === 'GET' ? 'view' : 'manage') ? undefined : httpError(403, "Your role doesn't allow this."));
};
export const needVendor = (req, _res, next) => {
  if (!req.user?.store_id) return next(httpError(401, 'Sign in to continue.'));
  if (req.method !== 'GET' && req.user.store_status !== 'approved') return next(httpError(403, 'Your store has to be approved first.'));
  next();
};

const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, role: u.role ?? null, permissions: u.permissions, storeId: u.store_id, storeName: u.store_name, storeStatus: u.store_status };

export function authRoutes(app, wrap) {
  app.get('/api/auth/me', (req, res) => res.json({ user: publicUser(req.user) ?? null, needsSetup: needsSetup() }));

  app.post('/api/auth/setup', wrap(async (req, res) => {
    rateLimit(`setup:${req.ip}`, 10, 15 * 60_000);
    if (!needsSetup()) throw httpError(409, 'An owner account already exists. Sign in instead.');
    const given = Buffer.from(sha(String(req.body.code || '').trim()));
    if (!existsSync(SETUP_FILE) || !timingSafeEqual(given, Buffer.from(sha(readFileSync(SETUP_FILE, 'utf8').trim())))) throw httpError(403, "That setup code isn't right. Copy it from the server terminal.");
    const { name, email } = validIdentity(req.body);
    const password_hash = await hashPassword(req.body.password);
    if (!needsSetup()) throw httpError(409, 'An owner account already exists. Sign in instead.');
    const id = insert('users', { name, email, password_hash, role_id: get("SELECT id FROM roles WHERE locked=1").id });
    rmSync(SETUP_FILE, { force: true });
    startSession(res, id);
    log({ user: { id, name }, ip: req.ip }, 'created the owner account');
    res.json({ ok: true });
  }));

  app.post('/api/auth/login', wrap(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    rateLimit(`login:${req.ip}:${email}`, 8, 15 * 60_000);
    rateLimit(`login:${req.ip}`, 40, 15 * 60_000);
    const u = get('SELECT * FROM users WHERE email=?', email);
    const ok = await verifyPassword(req.body.password, u?.password_hash || DUMMY);
    if (!u || !ok) throw httpError(401, "That email and password don't match.");
    if (u.status !== 'active') throw httpError(403, 'This account is turned off. Ask the site owner to turn it back on.');
    attempts.delete(`login:${req.ip}:${email}`);
    startSession(res, u.id);
    log({ user: u, ip: req.ip }, 'signed in');
    res.json({ ok: true, vendor: !u.role_id });
  }));

  app.post('/api/auth/logout', (req, res) => {
    const token = readCookie(req);
    if (token) run('DELETE FROM sessions WHERE token_hash=?', sha(token));
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.post('/api/auth/password', wrap(async (req, res) => {
    if (!req.user) throw httpError(401, 'Sign in to continue.');
    rateLimit(`pw:${req.user.id}`, 8, 15 * 60_000);
    const u = get('SELECT * FROM users WHERE id=?', req.user.id);
    if (!(await verifyPassword(req.body.current, u.password_hash))) throw httpError(400, 'Your current password is wrong.');
    run('UPDATE users SET password_hash=? WHERE id=?', await hashPassword(req.body.password), u.id);
    run('DELETE FROM sessions WHERE user_id=?', u.id);
    startSession(res, u.id);
    res.json({ ok: true });
  }));
}

export function validIdentity(body) {
  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase();
  if (!name) throw httpError(400, 'Enter a name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw httpError(400, 'Enter a valid email address.');
  return { name, email };
}
export const cleanPermissions = (p) => Object.fromEntries(MODULES.filter((m) => p?.[m] === 'view' || p?.[m] === 'manage').map((m) => [m, p[m]]));
export const otherOwners = (exceptId) => count("SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.locked=1 AND u.status='active' AND u.id<>?", exceptId);
