import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), '.data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'lumina_focus.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    pending_email TEXT,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0,
    auth_provider TEXT NOT NULL DEFAULT 'email',
    avatar_url TEXT,
    bio TEXT NOT NULL DEFAULT '',
    academic_level TEXT NOT NULL DEFAULT 'Undergraduate Honours',
    preferred_language TEXT NOT NULL DEFAULT 'English',
    is_guest INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    remember_session INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS auth_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    target_email TEXT,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_workspaces (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_gamification (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_ai_config (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'gemini',
    model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
    daily_limit INTEGER NOT NULL DEFAULT 60,
    memory_enabled INTEGER NOT NULL DEFAULT 1,
    learning_memory_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_ai_usage (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usage_date TEXT NOT NULL,
    request_count INTEGER NOT NULL DEFAULT 0,
    estimated_tokens INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, usage_date)
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id);
`);

try {
  db.exec(`ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;`);
} catch {
  // Column already exists on initialized databases
}

export interface DbUserRow {
  id: string;
  email: string;
  pending_email: string | null;
  password_hash: string;
  full_name: string;
  email_verified: number;
  auth_provider: string;
  avatar_url: string | null;
  bio: string;
  academic_level: string;
  preferred_language: string;
  is_guest?: number;
  created_at: string;
  updated_at: string;
}

export interface PublicUserProfile {
  id: string;
  email: string;
  pendingEmail: string | null;
  emailVerified: boolean;
  isGuest: boolean;
  fullName: string;
  avatarUrl: string | null;
  bio: string;
  academicLevel: string;
  preferredLanguage: string;
  authProvider: 'email' | 'google';
  createdAt: string;
}

export function toPublicProfile(row: DbUserRow): PublicUserProfile {
  return {
    id: row.id,
    email: row.email,
    pendingEmail: row.pending_email,
    emailVerified: Boolean(row.email_verified),
    isGuest: Boolean(row.is_guest),
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    academicLevel: row.academic_level,
    preferredLanguage: row.preferred_language,
    authProvider: row.auth_provider === 'google' ? 'google' : 'email',
    createdAt: row.created_at,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function validateAvatarDataUri(dataUri: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof dataUri !== 'string') {
    return { ok: false, error: 'Profile image must be a valid image file.' };
  }
  const match = dataUri.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'Only PNG, JPEG, or WebP images are supported.' };
  }
  const mime = match[1];
  const base64 = match[2];
  const bytes = Buffer.from(base64, 'base64');
  const MAX_BYTES = 1_500_000; // 1.5 MB strict limit
  if (bytes.length === 0 || bytes.length > MAX_BYTES) {
    return { ok: false, error: 'Profile image must be under 1.5 MB.' };
  }

  // Verify magic bytes match declared MIME type
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  const isJpeg =
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp =
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'Image file signature does not match its format.' };
  }

  return { ok: true, value: dataUri };
}

export function createUser(params: {
  email: string;
  password: string;
  fullName: string;
  preferredLanguage?: string;
  avatarUrl?: string | null;
}): DbUserRow {
  const now = new Date().toISOString();
  const id = `usr_${crypto.randomUUID()}`;
  const passwordHash = hashPassword(params.password);
  const normalized = normalizeEmail(params.email);

  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, full_name, email_verified, auth_provider,
      avatar_url, bio, academic_level, preferred_language, is_guest, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 'email', ?, '', 'Undergraduate Honours', ?, 0, ?, ?)`
  ).run(
    id,
    normalized,
    passwordHash,
    params.fullName.trim().slice(0, 120),
    params.avatarUrl ?? null,
    (params.preferredLanguage || 'English').slice(0, 40),
    now,
    now
  );

  return getUserById(id)!;
}

export function createGuestUser(preferredLanguage = 'English'): DbUserRow {
  const now = new Date().toISOString();
  const id = `gst_${crypto.randomUUID()}`;
  const randomSecret = crypto.randomBytes(24).toString('hex');
  const passwordHash = hashPassword(randomSecret);
  const guestEmail = `guest+${id}@guest.lumina.local`;

  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, full_name, email_verified, auth_provider,
      avatar_url, bio, academic_level, preferred_language, is_guest, created_at, updated_at
    ) VALUES (?, ?, ?, 'Guest Scholar', 1, 'email', NULL, 'Exploring LUMINA FOCUS in Guest Mode.', 'Undergraduate Honours', ?, 1, ?, ?)`
  ).run(id, guestEmail, passwordHash, preferredLanguage.slice(0, 40), now, now);

  return getUserById(id)!;
}

export function getUserByEmail(email: string): DbUserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
    .get(normalizeEmail(email)) as DbUserRow | undefined;
}

export function getUserById(id: string): DbUserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as DbUserRow | undefined;
}

export function createSession(userId: string, rememberSession: boolean): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const now = Date.now();
  const ttlMs = rememberSession ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const expiresAt = new Date(now + ttlMs).toISOString();

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, remember_session, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(tokenHash, userId, rememberSession ? 1 : 0, expiresAt, new Date(now).toISOString());

  return { token, expiresAt };
}

export function getSessionUser(rawToken: string | undefined): DbUserRow | null {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = sha256(rawToken);
  const sessionRow = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ? LIMIT 1')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!sessionRow) return null;
  if (Date.parse(sessionRow.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return getUserById(sessionRow.user_id) ?? null;
}

export function deleteSession(rawToken: string | undefined): void {
  if (!rawToken) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(rawToken));
}

export function deleteAllUserSessions(userId: string): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function issueAuthToken(params: {
  userId: string;
  kind: 'verify_email' | 'reset_password' | 'verify_email_change';
  targetEmail?: string;
  ttlMinutes?: number;
}): { rawToken: string; expiresAt: string } {
  // Generate 8-char uppercase alphanumeric code or 32-char hex for ease + high entropy
  const rawToken =
    params.kind === 'verify_email' || params.kind === 'verify_email_change'
      ? crypto.randomBytes(4).toString('hex').toUpperCase()
      : crypto.randomBytes(16).toString('hex');
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expiresAt = new Date(now + (params.ttlMinutes ?? 30) * 60 * 1000).toISOString();

  // Invalidate prior unused tokens of same kind for this user
  db.prepare(
    `UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL`
  ).run(new Date(now).toISOString(), params.userId, params.kind);

  db.prepare(
    `INSERT INTO auth_tokens (token_hash, user_id, kind, target_email, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    tokenHash,
    params.userId,
    params.kind,
    params.targetEmail ? normalizeEmail(params.targetEmail) : null,
    expiresAt,
    new Date(now).toISOString()
  );

  return { rawToken, expiresAt };
}

export function consumeAuthToken(params: {
  rawToken: string;
  kind: 'verify_email' | 'reset_password' | 'verify_email_change';
  userId?: string;
}): { userId: string; targetEmail: string | null } | null {
  const tokenHash = sha256(params.rawToken.trim());
  const row = db
    .prepare(
      `SELECT token_hash, user_id, kind, target_email, expires_at, used_at
       FROM auth_tokens WHERE token_hash = ? AND kind = ? LIMIT 1`
    )
    .get(tokenHash, params.kind) as
    | {
        token_hash: string;
        user_id: string;
        kind: string;
        target_email: string | null;
        expires_at: string;
        used_at: string | null;
      }
    | undefined;

  if (!row || row.used_at !== null) return null;
  if (params.userId && row.user_id !== params.userId) return null;
  if (Date.parse(row.expires_at) <= Date.now()) return null;

  db.prepare('UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?').run(
    new Date().toISOString(),
    tokenHash
  );
  return { userId: row.user_id, targetEmail: row.target_email };
}

export function markEmailVerified(userId: string, newEmail?: string | null): DbUserRow | undefined {
  const now = new Date().toISOString();
  if (newEmail) {
    db.prepare(
      `UPDATE users SET email = ?, pending_email = NULL, email_verified = 1, updated_at = ? WHERE id = ?`
    ).run(normalizeEmail(newEmail), now, userId);
  } else {
    db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`).run(now, userId);
  }
  return getUserById(userId);
}

export function updateUserPassword(userId: string, newPassword: string): void {
  const passwordHash = hashPassword(newPassword);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
    passwordHash,
    new Date().toISOString(),
    userId
  );
  deleteAllUserSessions(userId);
}

export function updateUserProfile(
  userId: string,
  patch: {
    fullName?: string;
    bio?: string;
    academicLevel?: string;
    preferredLanguage?: string;
    pendingEmail?: string | null;
  }
): DbUserRow | undefined {
  const existing = getUserById(userId);
  if (!existing) return undefined;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE users SET
      full_name = ?,
      bio = ?,
      academic_level = ?,
      preferred_language = ?,
      pending_email = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.fullName !== undefined ? patch.fullName.trim().slice(0, 120) : existing.full_name,
    patch.bio !== undefined ? patch.bio.trim().slice(0, 400) : existing.bio,
    patch.academicLevel !== undefined ? patch.academicLevel.trim().slice(0, 120) : existing.academic_level,
    patch.preferredLanguage !== undefined
      ? patch.preferredLanguage.trim().slice(0, 40)
      : existing.preferred_language,
    patch.pendingEmail !== undefined ? patch.pendingEmail : existing.pending_email,
    now,
    userId
  );
  return getUserById(userId);
}

export function updateUserAvatar(userId: string, avatarUrl: string | null): DbUserRow | undefined {
  db.prepare(`UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?`).run(
    avatarUrl,
    new Date().toISOString(),
    userId
  );
  return getUserById(userId);
}

export function getUserWorkspace(userId: string): Record<string, unknown> | null {
  const row = db
    .prepare('SELECT payload_json FROM user_workspaces WHERE user_id = ? LIMIT 1')
    .get(userId) as { payload_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.payload_json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function saveUserWorkspace(userId: string, payload: Record<string, unknown>): void {
  const now = new Date().toISOString();
  const serialized = JSON.stringify(payload);
  db.prepare(
    `INSERT INTO user_workspaces (user_id, payload_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
  ).run(userId, serialized, now);
}

export function getUserGamification<T = Record<string, unknown>>(userId: string): T | null {
  const row = db
    .prepare('SELECT payload_json FROM user_gamification WHERE user_id = ? LIMIT 1')
    .get(userId) as { payload_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.payload_json) as T;
  } catch {
    return null;
  }
}

export function saveUserGamification(userId: string, payload: unknown): void {
  const now = new Date().toISOString();
  const serialized = JSON.stringify(payload);
  db.prepare(
    `INSERT INTO user_gamification (user_id, payload_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
  ).run(userId, serialized, now);
}

export type AiProviderId = 'gemini' | 'openai';

export interface UserAiMemoryItem {
  id: string;
  subject: string;
  note: string;
  updatedAt: string;
}

export interface UserAiConfigRecord {
  provider: AiProviderId;
  model: string;
  dailyLimit: number;
  memoryEnabled: boolean;
  learningMemory: UserAiMemoryItem[];
  updatedAt: string;
}

export interface UserAiUsageRecord {
  usageDate: string;
  requestCount: number;
  estimatedTokens: number;
}

export function getUserAiConfig(userId: string): UserAiConfigRecord {
  const row = db
    .prepare(
      `SELECT provider, model, daily_limit, memory_enabled, learning_memory_json, updated_at
       FROM user_ai_config WHERE user_id = ? LIMIT 1`
    )
    .get(userId) as
    | {
        provider: string;
        model: string;
        daily_limit: number;
        memory_enabled: number;
        learning_memory_json: string;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    return {
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      dailyLimit: 60,
      memoryEnabled: true,
      learningMemory: [],
      updatedAt: new Date().toISOString(),
    };
  }

  let learningMemory: UserAiMemoryItem[] = [];
  try {
    const parsed = JSON.parse(row.learning_memory_json);
    if (Array.isArray(parsed)) learningMemory = parsed;
  } catch {
    learningMemory = [];
  }

  const allowedModels = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'openai-compatible']);
  const safeProvider: AiProviderId = row.provider === 'openai' ? 'openai' : 'gemini';
  const safeModel = allowedModels.has(row.model) ? row.model : 'gemini-4-hydrogen';

  return {
    provider: safeProvider,
    model: safeModel,
    dailyLimit: Math.max(5, Math.min(500, Number(row.daily_limit) || 60)),
    memoryEnabled: Boolean(row.memory_enabled),
    learningMemory: learningMemory.slice(0, 20),
    updatedAt: row.updated_at,
  };
}

export function saveUserAiConfig(
  userId: string,
  patch: Partial<Omit<UserAiConfigRecord, 'updatedAt'>>
): UserAiConfigRecord {
  const current = getUserAiConfig(userId);
  const now = new Date().toISOString();
  const nextProvider: AiProviderId = patch.provider === 'openai' ? 'openai' : patch.provider === 'gemini' ? 'gemini' : current.provider;
  const allowedModels = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'openai-compatible']);
  const nextModel = patch.model && allowedModels.has(patch.model) ? patch.model : current.model;
  const nextDailyLimit =
    typeof patch.dailyLimit === 'number' && Number.isFinite(patch.dailyLimit)
      ? Math.max(5, Math.min(500, Math.round(patch.dailyLimit)))
      : current.dailyLimit;
  const nextMemoryEnabled =
    typeof patch.memoryEnabled === 'boolean' ? patch.memoryEnabled : current.memoryEnabled;
  const nextMemory = Array.isArray(patch.learningMemory)
    ? patch.learningMemory.slice(0, 20)
    : current.learningMemory;

  db.prepare(
    `INSERT INTO user_ai_config (user_id, provider, model, daily_limit, memory_enabled, learning_memory_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       provider = excluded.provider,
       model = excluded.model,
       daily_limit = excluded.daily_limit,
       memory_enabled = excluded.memory_enabled,
       learning_memory_json = excluded.learning_memory_json,
       updated_at = excluded.updated_at`
  ).run(
    userId,
    nextProvider,
    nextModel,
    nextDailyLimit,
    nextMemoryEnabled ? 1 : 0,
    JSON.stringify(nextMemory),
    now
  );

  return getUserAiConfig(userId);
}

export function clearUserAiMemory(userId: string): UserAiConfigRecord {
  return saveUserAiConfig(userId, { learningMemory: [] });
}

export function getUserAiUsage(userId: string, usageDate: string): UserAiUsageRecord {
  const row = db
    .prepare(
      `SELECT usage_date, request_count, estimated_tokens
       FROM user_ai_usage WHERE user_id = ? AND usage_date = ? LIMIT 1`
    )
    .get(userId, usageDate) as
    | { usage_date: string; request_count: number; estimated_tokens: number }
    | undefined;

  if (!row) {
    return {
      usageDate,
      requestCount: 0,
      estimatedTokens: 0,
    };
  }
  return {
    usageDate: row.usage_date,
    requestCount: Number(row.request_count) || 0,
    estimatedTokens: Number(row.estimated_tokens) || 0,
  };
}

export function incrementAiUsage(
  userId: string,
  usageDate: string,
  estimatedTokens = 350
): UserAiUsageRecord {
  const safeTokens = Math.max(50, Math.min(25000, Math.round(estimatedTokens)));
  db.prepare(
    `INSERT INTO user_ai_usage (user_id, usage_date, request_count, estimated_tokens)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(user_id, usage_date) DO UPDATE SET
       request_count = user_ai_usage.request_count + 1,
       estimated_tokens = user_ai_usage.estimated_tokens + excluded.estimated_tokens`
  ).run(userId, usageDate, safeTokens);
  return getUserAiUsage(userId, usageDate);
}
