import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  clearUserAiMemory,
  consumeAuthToken,
  createGuestUser,
  createSession,
  createUser,
  deleteSession,
  getSessionUser,
  getUserAiConfig,
  getUserAiUsage,
  getUserByEmail,
  getUserGamification,
  getUserWorkspace,
  incrementAiUsage,
  isValidEmail,
  issueAuthToken,
  markEmailVerified,
  normalizeEmail,
  saveUserAiConfig,
  saveUserGamification,
  saveUserWorkspace,
  toPublicProfile,
  updateUserAvatar,
  updateUserPassword,
  updateUserProfile,
  validateAvatarDataUri,
  verifyPassword,
  type DbUserRow,
} from './server/db';
import {
  extractDocumentChunks,
  retrieveRelevantChunks,
  type DocumentChunk,
} from './server/docParser';
import type { GamificationEventType, GamificationState } from './src/types/lumina';
import { buildInitialGamification } from './src/data/seedData';
import { applyGamificationEvent, formatIsoDate } from './src/utils/studyEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '25mb' }));

interface AuthenticatedRequest extends express.Request {
  authUser?: DbUserRow;
  authToken?: string;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractRequestToken(req: express.Request): { token?: string; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.lumina_session) {
    return { token: cookies.lumina_session, viaCookie: true };
  }
  return { token: undefined, viaCookie: false };
}

function isSameOriginOrCustomHeader(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'LuminaFocus') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string, remember: boolean) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const isLocalhost = (req.headers.host || '').startsWith('localhost') || (req.headers.host || '').startsWith('127.0.0.1');
  const maxAgePart = remember ? '; Max-Age=2592000' : '';
  const securityFlags = isHttps || isLocalhost ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `lumina_session=${encodeURIComponent(token)}; Path=/; HttpOnly${securityFlags}${maxAgePart}`
  );
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const isLocalhost = (req.headers.host || '').startsWith('localhost') || (req.headers.host || '').startsWith('127.0.0.1');
  const securityFlags = isHttps || isLocalhost ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  res.setHeader('Set-Cookie', `lumina_session=; Path=/; HttpOnly${securityFlags}; Max-Age=0`);
}

function requireAuth(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  const { token, viaCookie } = extractRequestToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  if (viaCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !isSameOriginOrCustomHeader(req)) {
    return res.status(403).json({ error: 'Cross-site state mutation blocked.' });
  }
  const user = getSessionUser(token);
  if (!user) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function hasGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function getOpenAiConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  return {
    enabled: Boolean(apiKey),
    apiKey: apiKey || '',
    baseUrl,
    model,
  };
}

function getAvailableModels() {
  const geminiReady = hasGeminiKey();
  const openai = getOpenAiConfig();
  return [
    {
      id: 'gemini-4-hydrogen',
      provider: 'gemini' as const,
      label: 'Gemini 4 Hydrogen (Balanced Reasoning)',
      available: geminiReady,
    },
    {
      id: 'gemini-3.1-flash-lite',
      provider: 'gemini' as const,
      label: 'Gemini 3.1 Flash Lite (Fast Study Mode)',
      available: geminiReady,
    },
    {
      id: 'openai-compatible',
      provider: 'openai' as const,
      label: `OpenAI-Compatible (${openai.model})`,
      available: openai.enabled,
    },
  ];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets to run live AI generation.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function enforceAndTrackAiUsage(userId: string, estimatedTokens = 450) {
  const today = formatIsoDate(new Date());
  const config = getUserAiConfig(userId);
  const currentUsage = getUserAiUsage(userId, today);
  if (currentUsage.requestCount >= config.dailyLimit) {
    const err = new Error(
      `Daily AI request limit reached (${currentUsage.requestCount}/${config.dailyLimit}). Adjust your daily quota in AI Settings or resume tomorrow.`
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 429;
    err.code = 'DAILY_QUOTA_EXCEEDED';
    throw err;
  }
  const updatedUsage = incrementAiUsage(userId, today, estimatedTokens);
  return { config, usage: updatedUsage };
}

function resolveTextModelForUser(userId: string): {
  provider: 'gemini' | 'openai';
  model: string;
  config: ReturnType<typeof getUserAiConfig>;
} {
  const config = getUserAiConfig(userId);
  const openai = getOpenAiConfig();
  if (config.provider === 'openai' && config.model === 'openai-compatible') {
    if (!openai.enabled) {
      const err = new Error(
        'OpenAI-compatible provider is selected but OPENAI_API_KEY is not configured on the server. Switch back to Gemini in AI Settings or configure OPENAI_API_KEY.'
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 503;
      err.code = 'MISSING_OPENAI_KEY';
      throw err;
    }
    return { provider: 'openai', model: openai.model, config };
  }
  const safeGemini =
    config.model === 'gemini-3.1-flash-lite' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
  return { provider: 'gemini', model: safeGemini, config };
}

async function generateOpenAiText(params: {
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
}): Promise<string> {
  const openai = getOpenAiConfig();
  if (!openai.enabled) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }
  const res = await fetch(`${openai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${openai.apiKey}`,
    },
    body: JSON.stringify({
      model: openai.model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
      ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };
  if (!res.ok) {
    const err = new Error(data.error?.message || `OpenAI request failed (${res.status})`) as Error & {
      statusCode?: number;
    };
    err.statusCode = res.status;
    throw err;
  }
  return data.choices?.[0]?.message?.content ?? '';
}

function handleApiError(res: express.Response, error: unknown) {
  console.error('[LUMINA FOCUS AI Error]', error);
  const errObj = error as { status?: number; statusCode?: number; message?: string; code?: string };
  const status = errObj?.statusCode || errObj?.status || 500;
  const message =
    errObj?.message || 'An unexpected AI service error occurred. Please try again.';
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: message,
    code: errObj?.code || 'AI_ERROR',
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: hasGeminiKey(),
    hasOpenAiKey: getOpenAiConfig().enabled,
    googleAuthEnabled: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
});

// ==================== AUTHENTICATION ROUTES ====================

function getOrCreateGamification(userId: string, localDate?: string): GamificationState {
  const safeDate =
    localDate && /^\d{4}-\d{2}-\d{2}$/.test(localDate) ? localDate : formatIsoDate(new Date());
  const existing = getUserGamification<GamificationState>(userId);
  if (existing && typeof existing.xp === 'number' && existing.stats) {
    return existing;
  }
  const initial = buildInitialGamification(safeDate);
  saveUserGamification(userId, initial);
  return initial;
}

app.get('/api/auth/session', (req, res) => {
  const { token } = extractRequestToken(req);
  const user = getSessionUser(token);
  if (!user) {
    return res.json({
      authenticated: false,
      user: null,
      workspace: null,
      gamification: null,
      googleAuthEnabled: Boolean(process.env.GOOGLE_CLIENT_ID),
    });
  }
  const workspace = getUserWorkspace(user.id);
  const gamification = getOrCreateGamification(user.id);
  return res.json({
    authenticated: true,
    user: toPublicProfile(user),
    workspace,
    gamification,
    googleAuthEnabled: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
});

app.post('/api/auth/signup', (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      preferredLanguage = 'English',
      avatarDataUri,
      rememberSession = true,
    } = req.body ?? {};

    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (typeof email !== 'string' || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password confirmation does not match.' });
    }

    const normalized = normalizeEmail(email);
    if (getUserByEmail(normalized)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    let validatedAvatar: string | null = null;
    if (avatarDataUri) {
      const check = validateAvatarDataUri(avatarDataUri);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      validatedAvatar = check.value;
    }

    const user = createUser({
      email: normalized,
      password,
      fullName,
      preferredLanguage: typeof preferredLanguage === 'string' ? preferredLanguage : 'English',
      avatarUrl: validatedAvatar,
    });

    const verifyToken = issueAuthToken({ userId: user.id, kind: 'verify_email', ttlMinutes: 60 });
    const session = createSession(user.id, Boolean(rememberSession));
    const gamification = getOrCreateGamification(user.id);
    setSessionCookie(req, res, session.token, Boolean(rememberSession));

    return res.status(201).json({
      user: toPublicProfile(user),
      sessionToken: session.token,
      gamification,
      verificationCodePreview: verifyToken.rawToken,
    });
  } catch (err) {
    console.error('[Sign Up Error]', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password, rememberSession = true } = req.body ?? {};
    if (typeof email !== 'string' || !isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Please provide both a valid email and password.' });
    }

    const user = getUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    const session = createSession(user.id, Boolean(rememberSession));
    setSessionCookie(req, res, session.token, Boolean(rememberSession));
    const workspace = getUserWorkspace(user.id);
    const gamification = getOrCreateGamification(user.id);

    let verificationCodePreview: string | undefined;
    if (!user.email_verified) {
      verificationCodePreview = issueAuthToken({ userId: user.id, kind: 'verify_email', ttlMinutes: 60 }).rawToken;
    }

    return res.json({
      user: toPublicProfile(user),
      sessionToken: session.token,
      workspace,
      gamification,
      verificationCodePreview,
    });
  } catch (err) {
    console.error('[Login Error]', err);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const { token, viaCookie } = extractRequestToken(req);
  if (viaCookie && !isSameOriginOrCustomHeader(req)) {
    return res.status(403).json({ error: 'Cross-site logout blocked.' });
  }
  deleteSession(token);
  clearSessionCookie(req, res);
  return res.json({ ok: true });
});

app.post('/api/auth/guest', (req, res) => {
  try {
    const { preferredLanguage = 'English' } = req.body ?? {};
    const guest = createGuestUser(
      typeof preferredLanguage === 'string' && preferredLanguage.trim()
        ? preferredLanguage.trim()
        : 'English'
    );
    const session = createSession(guest.id, false);
    const gamification = getOrCreateGamification(guest.id);
    setSessionCookie(req, res, session.token, false);
    return res.status(201).json({
      user: toPublicProfile(guest),
      sessionToken: session.token,
      workspace: null,
      gamification,
    });
  } catch (err) {
    console.error('[Guest Auth Error]', err);
    return res.status(500).json({ error: 'Unable to start guest session right now.' });
  }
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const user = getUserByEmail(email);
  let resetTokenPreview: string | undefined;
  if (user) {
    resetTokenPreview = issueAuthToken({
      userId: user.id,
      kind: 'reset_password',
      ttlMinutes: 20,
    }).rawToken;
  }

  return res.json({
    ok: true,
    message:
      'If an account exists for that email address, a password reset token has been generated.',
    resetTokenPreview,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { token, password, confirmPassword } = req.body ?? {};
  if (typeof token !== 'string' || !token.trim()) {
    return res.status(400).json({ error: 'Reset token is required.' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Password confirmation does not match.' });
  }

  const consumed = consumeAuthToken({ rawToken: token, kind: 'reset_password' });
  if (!consumed) {
    return res.status(400).json({ error: 'Invalid or expired password reset token.' });
  }

  updateUserPassword(consumed.userId, password);
  return res.json({
    ok: true,
    message: 'Password updated securely. Sign in with your new password.',
  });
});

app.post('/api/auth/verify-email', (req, res) => {
  const { token } = req.body ?? {};
  if (typeof token !== 'string' || !token.trim()) {
    return res.status(400).json({ error: 'Verification code is required.' });
  }

  const reqToken = extractRequestToken(req).token;
  const sessionUser = getSessionUser(reqToken);

  // Try verify_email first, then verify_email_change
  let consumed = consumeAuthToken({
    rawToken: token,
    kind: 'verify_email',
    userId: sessionUser?.id,
  });
  let isEmailChange = false;
  if (!consumed) {
    consumed = consumeAuthToken({
      rawToken: token,
      kind: 'verify_email_change',
      userId: sessionUser?.id,
    });
    isEmailChange = Boolean(consumed);
  }

  if (!consumed) {
    return res.status(400).json({ error: 'Invalid or expired verification code.' });
  }

  if (isEmailChange && consumed.targetEmail && getUserByEmail(consumed.targetEmail)) {
    return res.status(409).json({ error: 'That email address is already registered to another account.' });
  }

  const updated = markEmailVerified(consumed.userId, isEmailChange ? consumed.targetEmail : null);
  return res.json({
    ok: true,
    user: updated ? toPublicProfile(updated) : null,
  });
});

app.post('/api/auth/resend-verification', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const kind = user.pending_email ? 'verify_email_change' : 'verify_email';
  const issued = issueAuthToken({
    userId: user.id,
    kind,
    targetEmail: user.pending_email ?? undefined,
    ttlMinutes: 60,
  });
  return res.json({
    ok: true,
    verificationCodePreview: issued.rawToken,
  });
});

app.post('/api/auth/google', (_req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(501).json({
      error:
        'Google Sign-In requires Firebase or Google OAuth client configuration. Sign in with your email and password or create a new student account below.',
    });
  }
  return res.status(501).json({
    error: 'Google OAuth callback flow is not enabled on this preview endpoint.',
  });
});

// ==================== PROFILE & WORKSPACE ROUTES ====================

app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { fullName, bio, academicLevel, preferredLanguage, newEmail, currentPassword } = req.body ?? {};

  let pendingEmailUpdate: string | null | undefined = undefined;
  let emailVerificationPreview: string | undefined;

  if (typeof newEmail === 'string' && newEmail.trim()) {
    if (user.is_guest) {
      return res.status(403).json({
        error: 'Create a free student account to link and verify a permanent email address.',
      });
    }
    const normalizedNew = normalizeEmail(newEmail);
    if (!isValidEmail(normalizedNew)) {
      return res.status(400).json({ error: 'Please enter a valid new email address.' });
    }
    if (normalizedNew !== user.email) {
      if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.password_hash)) {
        return res.status(401).json({ error: 'Current password is required to change your email address.' });
      }
      if (getUserByEmail(normalizedNew)) {
        return res.status(409).json({ error: 'That email address is already in use.' });
      }
      pendingEmailUpdate = normalizedNew;
      emailVerificationPreview = issueAuthToken({
        userId: user.id,
        kind: 'verify_email_change',
        targetEmail: normalizedNew,
        ttlMinutes: 30,
      }).rawToken;
    }
  }

  const updated = updateUserProfile(user.id, {
    fullName: typeof fullName === 'string' ? fullName : undefined,
    bio: typeof bio === 'string' ? bio : undefined,
    academicLevel: typeof academicLevel === 'string' ? academicLevel : undefined,
    preferredLanguage: typeof preferredLanguage === 'string' ? preferredLanguage : undefined,
    pendingEmail: pendingEmailUpdate,
  });

  return res.json({
    user: updated ? toPublicProfile(updated) : toPublicProfile(user),
    emailVerificationPreview,
  });
});

app.post('/api/profile/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  if (user.is_guest) {
    return res.status(403).json({
      error: 'Create a free student account to upload a persistent profile photo.',
    });
  }
  const { avatarDataUri } = req.body ?? {};
  const check = validateAvatarDataUri(avatarDataUri);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }
  const updated = updateUserAvatar(user.id, check.value);
  return res.json({ user: updated ? toPublicProfile(updated) : toPublicProfile(user) });
});

app.delete('/api/profile/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  if (user.is_guest) {
    return res.status(403).json({
      error: 'Guest sessions use a temporary profile.',
    });
  }
  const updated = updateUserAvatar(user.id, null);
  return res.json({ user: updated ? toPublicProfile(updated) : toPublicProfile(user) });
});

app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const workspace = getUserWorkspace(user.id);
  const gamification = getOrCreateGamification(user.id);
  return res.json({ workspace, gamification });
});

app.put('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const payload = req.body?.workspace;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return res.status(400).json({ error: 'Invalid workspace payload.' });
  }
  const sanitized = { ...(payload as Record<string, unknown>) };
  delete sanitized.xp;
  delete sanitized.unlockedAchievements;
  delete sanitized.gamification;
  saveUserWorkspace(user.id, sanitized);
  return res.json({ ok: true });
});

app.get('/api/gamification', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const gamification = getOrCreateGamification(user.id);
  return res.json({ gamification });
});

const ALLOWED_GAMIFICATION_EVENTS: GamificationEventType[] = [
  'task_complete',
  'focus_session',
  'quiz_complete',
  'flashcard_review',
  'daily_goal_complete',
  'note_create',
  'analysis_complete',
  'podcast_create',
];

app.post('/api/gamification/event', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const {
    eventType,
    entityId,
    localDate,
    minutes,
    scorePercent,
    todayFocusMinutes,
    dailyGoalMinutes,
  } = req.body ?? {};

  if (typeof eventType !== 'string' || !ALLOWED_GAMIFICATION_EVENTS.includes(eventType as GamificationEventType)) {
    return res.status(400).json({ error: 'Invalid gamification event type.' });
  }
  if (typeof entityId !== 'string' || !entityId.trim() || entityId.length > 140) {
    return res.status(400).json({ error: 'A valid entityId is required.' });
  }
  const safeDate =
    typeof localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(localDate)
      ? localDate
      : formatIsoDate(new Date());

  const current = getOrCreateGamification(user.id, safeDate);
  const result = applyGamificationEvent(current, {
    type: eventType as GamificationEventType,
    entityId: entityId.trim(),
    localDate: safeDate,
    minutes: typeof minutes === 'number' && Number.isFinite(minutes) ? minutes : undefined,
    scorePercent: typeof scorePercent === 'number' && Number.isFinite(scorePercent) ? scorePercent : undefined,
    todayFocusMinutes:
      typeof todayFocusMinutes === 'number' && Number.isFinite(todayFocusMinutes) ? todayFocusMinutes : undefined,
    dailyGoalMinutes:
      typeof dailyGoalMinutes === 'number' && Number.isFinite(dailyGoalMinutes) ? dailyGoalMinutes : undefined,
  });

  if (!result.duplicate) {
    saveUserGamification(user.id, result.nextState);
  }

  return res.json({
    gamification: result.nextState,
    notification: result.notification,
    duplicate: result.duplicate,
  });
});

app.post('/api/gamification/reset', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const fresh = buildInitialGamification(formatIsoDate(new Date()));
  saveUserGamification(user.id, fresh);
  return res.json({ gamification: fresh });
});

// ==================== AI CONFIG, QUOTA & STREAMING ROUTES ====================

app.get('/api/ai/status', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const today = formatIsoDate(new Date());
  const config = getUserAiConfig(user.id);
  const usageToday = getUserAiUsage(user.id, today);
  return res.json({
    providers: {
      gemini: hasGeminiKey(),
      openai: getOpenAiConfig().enabled,
    },
    availableModels: getAvailableModels(),
    config,
    usageToday,
  });
});

app.patch('/api/ai/config', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { provider, model, dailyLimit, memoryEnabled, clearMemory, appendMemory } = req.body ?? {};

  if (clearMemory === true) {
    const config = clearUserAiMemory(user.id);
    const usageToday = getUserAiUsage(user.id, formatIsoDate(new Date()));
    return res.json({ config, usageToday });
  }

  let nextMemory = getUserAiConfig(user.id).learningMemory;
  if (appendMemory && typeof appendMemory.note === 'string' && appendMemory.note.trim()) {
    const existing = nextMemory;
    const item = {
      id: `mem-${Date.now()}`,
      subject: String(appendMemory.subject || 'General').slice(0, 80),
      note: appendMemory.note.trim().slice(0, 240),
      updatedAt: new Date().toISOString(),
    };
    nextMemory = [item, ...existing.filter((m) => m.note.toLowerCase() !== item.note.toLowerCase())].slice(0, 15);
  }

  const config = saveUserAiConfig(user.id, {
    ...(provider === 'gemini' || provider === 'openai' ? { provider } : {}),
    ...(typeof model === 'string' ? { model } : {}),
    ...(typeof dailyLimit === 'number' ? { dailyLimit } : {}),
    ...(typeof memoryEnabled === 'boolean' ? { memoryEnabled } : {}),
    learningMemory: nextMemory,
  });

  const usageToday = getUserAiUsage(user.id, formatIsoDate(new Date()));
  return res.json({ config, usageToday });
});

function buildStreamingPrompt(reqBody: Record<string, unknown>, studentName: string, memoryNotes: string[]) {
  const mode = String(reqBody.mode || 'doubt');
  const subject = String(reqBody.subject || 'General Studies');
  const difficulty = String(reqBody.difficulty || 'Intermediate');
  const language = String(reqBody.language || 'English');
  const prompt = String(reqBody.prompt || '').trim();
  const explainStyle = String(reqBody.explainStyle || 'balanced');
  const gradeLevel = String(reqBody.gradeLevel || 'Undergraduate Honours');
  const hintFirst = Boolean(reqBody.hintFirst);
  const taskMode = String(reqBody.taskMode || 'chat');
  const approach = String(reqBody.approach || 'step-by-step');
  const history = Array.isArray(reqBody.history) ? reqBody.history : [];

  const historyText = history
    .slice(-10)
    .map((m: { role?: string; content?: string }) =>
      `${m.role === 'user' ? 'Student' : 'Lumina'}: ${String(m.content || '')}`
    )
    .join('\n');

  const memoryBlock =
    memoryNotes.length > 0
      ? `\nPermissioned Student Learning Memory:\n${memoryNotes.map((n) => `- ${n}`).join('\n')}`
      : '';

  let citations: Array<{ id: string; label: string }> = [];
  let systemInstruction = '';
  let contents = '';

  if (mode === 'analyze-chat') {
    const rawChunks = Array.isArray(reqBody.chunks) ? (reqBody.chunks as DocumentChunk[]) : [];
    const retrieved = rawChunks.length > 0 ? retrieveRelevantChunks(prompt, rawChunks, 5) : [];
    citations = retrieved.map((c) => ({ id: c.id, label: c.label }));
    const ragContext =
      retrieved.length > 0
        ? retrieved.map((c) => `[${c.label}]\n${c.text}`).join('\n\n')
        : String(reqBody.documentContext || 'Uploaded Study Material');

    systemInstruction = `You are LUMINA FOCUS Study Material Assistant. Answer strictly grounded in the retrieved passages below. Always cite relevant sections like [Section 1] or [Slide 2] inline when referring to facts from the document. Reply in ${language}.`;
    contents = `Document Title: ${String(reqBody.documentTitle || 'Study Material')}\n\nRetrieved Passages:\n${ragContext}\n\n${historyText ? `Recent Dialogue:\n${historyText}\n\n` : ''}Student Question: ${prompt}`;
  } else if (mode === 'tutor') {
    let modeDirective = `Teach the underlying intuition cleanly for ${subject} (${gradeLevel}, ${difficulty}). End with one thoughtful check-for-understanding question.`;
    if (taskMode === 'summarize') {
      modeDirective = `Summarize these notes clearly for ${subject} (${gradeLevel}, ${difficulty}) with a 1-sentence core thesis, 4-6 structured key takeaways, and 1 high-yield exam tip.`;
    } else if (taskMode === 'practice') {
      modeDirective = `Generate 4 targeted practice questions for ${subject} (${gradeLevel}, ${difficulty}). ${hintFirst ? 'Give ONLY a short 1-line hint beneath each question without full solutions yet.' : 'Provide concise worked solutions at the bottom.'}`;
    } else if (hintFirst) {
      modeDirective = `Hints-First Mode ACTIVE: Do NOT reveal the final answer unless the student explicitly asks to reveal the solution. Offer 1-2 progressive conceptual hints and a guiding question.`;
    }
    systemInstruction = `You are LUMINA FOCUS Personal AI Tutor for ${studentName}. Subject: ${subject}. Level: ${gradeLevel} (${difficulty}). Approach: ${approach}. Language: ${language}.${memoryBlock}\n\n${modeDirective}`;
    contents = `${historyText ? `Prior Dialogue:\n${historyText}\n\n` : ''}Student Request: ${prompt}`;
  } else if (mode === 'explain-tech') {
    systemInstruction = `You are LUMINA FOCUS Technology & Engineering Explainer. Explain software, AI, algorithms, networking, hardware, robotics, or systems clearly for ${studentName} at ${difficulty} depth in ${language}. Structure your answer with:
1. Plain-language core intuition + real-world analogy
2. How the components work step by step
3. An ASCII/text architecture diagram inside a fenced code block
4. Next 3 practical skills or concepts to learn next.`;
    contents = prompt;
  } else {
    // 'doubt' (AI Doubt Solver)
    const styleHints: Record<string, string> = {
      simpler: 'Explain in ultra-simple everyday language avoiding heavy jargon while keeping science/math accurate.',
      analogy: 'Lead with a vivid real-world analogy before mapping every detail back to the academic concept.',
      'step-by-step': 'Break the explanation into numbered logical steps from first principles to final takeaway.',
      'real-world': 'Anchor the answer in concrete real-world applications, experiments, or engineering cases.',
      balanced: 'Provide a clear intuition first, followed by structured key points and a concise summary.',
    };
    systemInstruction = `You are LUMINA FOCUS AI Doubt Solver helping ${studentName}. Subject: ${subject}. Depth: ${difficulty}. Language: ${language}.${memoryBlock}\nStyle: ${styleHints[explainStyle] || styleHints.balanced}`;
    contents = `${historyText ? `Prior Context:\n${historyText}\n\n` : ''}Doubt / Question: ${prompt}`;
  }

  return { systemInstruction, contents, citations };
}

app.post('/api/ai/stream', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

  if (!prompt) {
    return res.status(400).json({ error: 'Please enter a question or prompt first.' });
  }

  const sendSse = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const resolved = resolveTextModelForUser(user.id);
    if (resolved.provider === 'gemini') {
      getGeminiClient();
    }
    const { usage } = enforceAndTrackAiUsage(user.id, Math.max(300, Math.round(prompt.length * 1.4)));
    const memoryNotes = resolved.config.memoryEnabled
      ? resolved.config.learningMemory.map((m) => `${m.subject}: ${m.note}`)
      : [];

    const { systemInstruction, contents, citations } = buildStreamingPrompt(
      body,
      user.full_name,
      memoryNotes
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    sendSse('meta', {
      provider: resolved.provider,
      model: resolved.model,
      citations,
      usageToday: usage,
      dailyLimit: resolved.config.dailyLimit,
    });

    if (resolved.provider === 'openai') {
      const openai = getOpenAiConfig();
      const upstream = await fetch(`${openai.baseUrl}/chat/completions`, {
        method: 'POST',
        signal: abortController.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openai.apiKey}`,
        },
        body: JSON.stringify({
          model: openai.model,
          stream: true,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: contents },
          ],
        }),
      });
      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text().catch(() => '');
        sendSse('error', {
          error: errText || `OpenAI-compatible upstream failed (${upstream.status}).`,
        });
        return res.end();
      }
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (payloadStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payloadStr) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) sendSse('chunk', { text: delta });
          } catch {
            // Skip malformed partial frame
          }
        }
      }
      sendSse('done', { ok: true });
      return res.end();
    }

    const ai = getGeminiClient();
    const stream = await ai.models.generateContentStream({
      model: resolved.model,
      contents,
      config: {
        systemInstruction,
      },
    });

    for await (const chunk of stream) {
      if (abortController.signal.aborted) break;
      const text = chunk.text;
      if (text) {
        sendSse('chunk', { text });
      }
    }

    sendSse('done', { ok: true });
    return res.end();
  } catch (error) {
    console.error('[LUMINA FOCUS Stream Error]', error);
    const errObj = error as { statusCode?: number; status?: number; message?: string; code?: string };
    if (!res.headersSent) {
      return handleApiError(res, error);
    }
    sendSse('error', {
      error: errObj?.message || 'AI stream interrupted. Please retry.',
      code: errObj?.code || 'STREAM_ERROR',
    });
    return res.end();
  }
});

// 1. ANALYZE AI — Multimodal / PDF / DOCX / PPTX / Text Academic Analysis Engine
app.post('/api/ai/analyze', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { text, fileBase64, mimeType, fileName, mode = 'deep' } = req.body ?? {};
    if (!text && !fileBase64) {
      return res.status(400).json({ error: 'Please provide study text or upload a file to analyze.' });
    }

    const ai = getGeminiClient();
    enforceAndTrackAiUsage(user.id, 900);

    const extracted = await extractDocumentChunks({
      text: typeof text === 'string' ? text : undefined,
      fileBase64: typeof fileBase64 === 'string' ? fileBase64 : undefined,
      mimeType: typeof mimeType === 'string' ? mimeType : undefined,
      fileName: typeof fileName === 'string' ? fileName : undefined,
    });

    const modeDirectives: Record<string, string> = {
      quick: 'Focus on a crisp executive overview, top 5 concepts, and rapid revision takeaways.',
      deep: 'Perform an exhaustive academic breakdown with conceptual depth, relationships, formulas, and chapter study guides.',
      exam: 'Prioritize high-yield exam topics, tricky edge cases, practice questions, and common revision gaps.',
      concepts: 'Break down difficult concepts with clear first-principles analogies, relationships, and step-by-step mental models.',
      questions: 'Generate comprehensive practice questions across difficulty tiers plus detailed model answers and flashcard drills.',
      chapters: 'Organize the material into structured chapter-by-chapter study guides with key points.',
      revision: 'Condense into active-recall revision notes, formulas, flashcards, and weak-area checks.',
    };

    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (extracted.isBinaryMedia && fileBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: fileBase64,
        },
      });
    }

    const materialBody = extracted.extractedText;
    const promptText = `You are LUMINA FOCUS Analyze AI, an elite academic analysis engine.
Analysis Mode: ${String(mode).toUpperCase()} — ${modeDirectives[String(mode)] || modeDirectives.deep}
${fileName ? `Uploaded Source File: ${fileName}` : ''}
${materialBody ? `\nStudy Material Content:\n${materialBody}` : '\nAnalyze the attached document/image thoroughly.'}

Return a complete, accurate academic analysis strictly matching the JSON schema. Include clear, student-friendly explanations, real formulas (if applicable to STEM/quantitative content, otherwise key frameworks/equations), concept relationships for mind mapping, practice questions, flashcards, and areas needing further revision.`;

    parts.push({ text: promptText });

    const resolved = resolveTextModelForUser(user.id);
    const geminiModel =
      resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subject: { type: Type.STRING },
            summary: { type: Type.STRING },
            simpleExplanation: { type: Type.STRING },
            stepByStep: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  importance: { type: Type.STRING },
                },
              },
            },
            definitions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  definition: { type: Type.STRING },
                },
              },
            },
            formulas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  expression: { type: Type.STRING },
                  meaning: { type: Type.STRING },
                },
              },
            },
            revisionNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
            relationships: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  from: { type: Type.STRING },
                  to: { type: Type.STRING },
                  relation: { type: Type.STRING },
                },
              },
            },
            chapterGuide: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  chapter: { type: Type.STRING },
                  takeaway: { type: Type.STRING },
                  keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
            practiceQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  answer: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                },
              },
            },
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                },
              },
            },
            revisionGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const fallbackChunks: DocumentChunk[] =
      extracted.chunks.length > 0
        ? extracted.chunks
        : Array.isArray(parsed.chapterGuide) && parsed.chapterGuide.length > 0
          ? parsed.chapterGuide.map((ch: { chapter?: string; takeaway?: string; keyPoints?: string[] }, idx: number) => ({
              id: `sec-${idx + 1}`,
              label: ch.chapter || `Section ${idx + 1}`,
              text: `${ch.takeaway || ''} ${(ch.keyPoints || []).join(' ')}`.trim(),
            }))
          : [
              {
                id: 'sec-1',
                label: 'Overview',
                text: `${parsed.summary || ''} ${parsed.simpleExplanation || ''}`.trim(),
              },
            ];

    res.json({ analysis: { ...parsed, chunks: fallbackChunks } });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 2. ANALYZE AI — RAG-grounded Document Q&A Chat
app.post('/api/ai/analyze-chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { documentContext, chunks = [], question, history = [] } = req.body ?? {};
    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }
    const resolved = resolveTextModelForUser(user.id);
    enforceAndTrackAiUsage(user.id, 400);

    const parsedChunks = Array.isArray(chunks) ? (chunks as DocumentChunk[]) : [];
    const retrieved = parsedChunks.length > 0 ? retrieveRelevantChunks(String(question), parsedChunks, 5) : [];
    const citations = retrieved.map((c) => ({ id: c.id, label: c.label }));
    const retrievedBlock =
      retrieved.length > 0
        ? `\n\nRetrieved Document Passages:\n${retrieved.map((c) => `[${c.label}]\n${c.text}`).join('\n\n')}`
        : '';

    const formattedHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m: { role: string; content: string }) => `${m.role === 'user' ? 'Student' : 'Lumina'}: ${m.content}`)
          .join('\n')
      : '';

    const sys =
      'You are LUMINA FOCUS Document Assistant. Answer strictly grounded in the uploaded study document and retrieved passages. Cite matching labels like [Section 1] or [Slide 2] inline when referring to passages, cite specific formulas, and explain clearly.';
    const prompt = `Document Context:\n${documentContext || 'General study session'}${retrievedBlock}\n\nRecent Conversation:\n${formattedHistory}\n\nStudent Question: ${question}`;

    if (resolved.provider === 'openai') {
      const reply = await generateOpenAiText({ systemInstruction: sys, userPrompt: prompt });
      return res.json({ reply: reply || 'I could not generate an answer from the document.', citations });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: resolved.model,
      contents: prompt,
      config: { systemInstruction: sys },
    });

    res.json({
      reply: response.text ?? 'I could not generate an answer from the document.',
      citations,
    });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 3. AI TUTOR — Pedagogical Socratic Learning Assistant
app.post('/api/ai/tutor', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      message,
      difficulty = 'Intermediate',
      approach = 'step-by-step',
      language = 'English',
      subject = 'General Studies',
      gradeLevel = 'Undergraduate Honours',
      hintFirst = false,
      taskMode = 'chat',
      history = [],
    } = req.body ?? {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Please enter an academic question or material.' });
    }

    const resolved = resolveTextModelForUser(user.id);
    enforceAndTrackAiUsage(user.id, 450);

    const memoryLines =
      resolved.config.memoryEnabled && resolved.config.learningMemory.length > 0
        ? `\nStudent Learning Memory:\n${resolved.config.learningMemory.map((m) => `- ${m.subject}: ${m.note}`).join('\n')}`
        : '';

    const conversation = Array.isArray(history)
      ? history
          .slice(-10)
          .map((m: { role: string; content: string }) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
          .join('\n')
      : '';

    let modeInstruction = `Pedagogical Rules:
1. Teach the underlying concept and intuition clearly tailored to ${subject} at a ${gradeLevel} / ${difficulty} level.
2. Include concrete examples or step-by-step reasoning when helpful.
3. End with one thoughtful check-for-understanding question.`;

    if (taskMode === 'summarize') {
      modeInstruction = `Task: SUMMARIZE NOTES clearly for a ${gradeLevel} (${difficulty}) student studying ${subject}.
Provide:
1. A crisp 1-sentence core thesis.
2. 4–6 structured bullet takeaways highlighting mechanisms, key definitions, or formulas.
3. One high-yield exam tip.`;
    } else if (taskMode === 'practice') {
      modeInstruction = `Task: GENERATE PRACTICE QUESTIONS for ${subject} (${gradeLevel}, ${difficulty}).
Provide 4 targeted practice questions ranging from conceptual check to application.
${hintFirst ? 'Give ONLY a short 1-line hint beneath each question and invite the student to reply with their attempts before revealing full answers.' : 'Include a clearly separated Answer Key at the bottom.'}`;
    } else if (hintFirst) {
      modeInstruction = `Pedagogical Hint-First Rule (ACTIVE):
1. DO NOT reveal the final answer yet unless the student explicitly writes "reveal full answer" or "show solution".
2. Give 1–2 progressive conceptual hints, point out the relevant principle or first step in ${subject}, and ask a guiding question so the student can reason toward the solution themselves.`;
    }

    const sys = `You are LUMINA FOCUS Personal AI Tutor.
Subject Focus: ${subject}.
Student Level: ${gradeLevel} · Depth: ${difficulty}.
Teaching Approach: ${approach}.
Response Language: ${language}.${memoryLines}

${modeInstruction}
Keep formatting crisp with clear headings and concise bullet points.`;

    const prompt = `${conversation ? `Prior Dialogue:\n${conversation}\n\n` : ''}Subject: ${subject}\nGrade/Level: ${gradeLevel}\nStudent Request: ${message}`;

    if (resolved.provider === 'openai') {
      const reply = await generateOpenAiText({ systemInstruction: sys, userPrompt: prompt });
      return res.json({ reply });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: resolved.model,
      contents: prompt,
      config: { systemInstruction: sys },
    });

    res.json({ reply: response.text ?? '' });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 4. SMART NOTES AI ASSIST
app.post('/api/ai/notes-assist', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { title, subject, content, action = 'summarize' } = req.body ?? {};
    if (!content) {
      return res.status(400).json({ error: 'Note content cannot be empty.' });
    }
    const ai = getGeminiClient();
    const resolved = resolveTextModelForUser(user.id);
    const model = resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';
    enforceAndTrackAiUsage(user.id, 350);

    if (action === 'summarize') {
      const response = await ai.models.generateContent({
        model,
        contents: `Note Title: ${title}\nSubject: ${subject}\n\nContent:\n${content}`,
        config: {
          systemInstruction:
            'Summarize these study notes into 3–5 concise, high-retention bullet takeaways plus one core thesis sentence.',
        },
      });
      return res.json({ summary: response.text ?? '' });
    }

    if (action === 'flashcards') {
      const response = await ai.models.generateContent({
        model,
        contents: `Generate 5 high-yield active-recall flashcards from this note.\nTitle: ${title}\nSubject: ${subject}\n\n${content}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                front: { type: Type.STRING },
                back: { type: Type.STRING },
              },
            },
          },
        },
      });
      return res.json({ flashcards: JSON.parse((response.text ?? '[]').trim()) });
    }

    res.status(400).json({ error: 'Unsupported note action.' });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 4B. AI NOTES GENERATOR (Short / Detailed / Exam-Oriented / Definitions / Formula Sheet)
app.post('/api/ai/notes-gen', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      topic,
      subject = 'General Studies',
      format = 'detailed',
      sourceText = '',
      language = 'English',
    } = req.body ?? {};

    if (!topic && !sourceText) {
      return res.status(400).json({ error: 'Provide a topic or source material to generate notes.' });
    }

    const ai = getGeminiClient();
    const resolved = resolveTextModelForUser(user.id);
    const model = resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';
    enforceAndTrackAiUsage(user.id, 550);

    const formatGuides: Record<string, string> = {
      short: 'Produce concise, scannable quick-review notes focusing strictly on core ideas (150–250 words).',
      detailed: 'Produce comprehensive, deeply structured study notes with intuition, mechanisms, and examples.',
      exam: 'Produce high-yield exam-oriented notes highlighting common traps, mark-scheme phrasing, and rapid self-checks.',
      definitions: 'Produce a crisp glossary-style set of essential terms, formal definitions, and distinguishing contrasts.',
      formulas: 'Produce a structured formula & law sheet explaining every variable, units, boundary conditions, and when to apply each.',
    };

    const response = await ai.models.generateContent({
      model,
      contents: `Generate structured study notes in ${language}.
Format: ${String(format).toUpperCase()} — ${formatGuides[String(format)] || formatGuides.detailed}
Subject: ${subject}
Topic: ${topic || 'Study Material Synthesis'}
${sourceText ? `Source Material:\n${String(sourceText).slice(0, 20000)}` : ''}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            content: { type: Type.STRING },
            equations: { type: Type.ARRAY, items: { type: Type.STRING } },
            highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ note: parsed });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 5. QUIZ STUDIO GENERATOR
app.post('/api/ai/generate-quiz', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      sourceText,
      subject = 'General Studies',
      difficulty = 'Intermediate',
      questionCount = 5,
      formats = ['mcq', 'true_false', 'short_answer', 'fill_blank'],
    } = req.body ?? {};

    if (!sourceText) {
      return res.status(400).json({ error: 'Provide a topic, note, or material to generate a quiz.' });
    }

    const ai = getGeminiClient();
    const resolved = resolveTextModelForUser(user.id);
    const model = resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';
    enforceAndTrackAiUsage(user.id, 600);

    const response = await ai.models.generateContent({
      model,
      contents: `Generate a ${questionCount}-question academic quiz.
Subject: ${subject}
Difficulty: ${difficulty}
Allowed Question Formats: ${Array.isArray(formats) ? formats.join(', ') : 'mcq, true_false'}
Source Material / Topic:\n${sourceText}

Rules:
- For 'mcq', provide 4 distinct options and set correctAnswer to the exact winning option text.
- For 'true_false', set options to ["True", "False"] and correctAnswer to "True" or "False".
- For 'fill_blank', include "_____" in prompt and set correctAnswer to the missing word/phrase.
- For 'short_answer', omit options and provide a concise model correctAnswer.
- Always provide a clear educational explanation for every question.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  format: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    handleApiError(res, error);
  }
});

// 6. SMART STUDY PLANNER — AI Schedule Generator
app.post('/api/ai/study-plan', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { subjects = [], dailyHours = 3, exams = [], focusGoal = '' } = req.body ?? {};
    const ai = getGeminiClient();
    enforceAndTrackAiUsage(user.id, 500);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a realistic 5-day academic study schedule.
Subjects: ${subjects.join(', ') || 'Quantum Physics, Cognitive Neuroscience, Linear Algebra'}
Daily Available Hours: ${dailyHours}
Upcoming Exams: ${JSON.stringify(exams)}
Student Goal: ${focusGoal || 'Balance concept review with active recall and spaced repetition'}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rationale: { type: Type.STRING },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  subject: { type: Type.STRING },
                  day: { type: Type.STRING },
                  timeSlot: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                  priority: { type: Type.STRING },
                  kind: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    handleApiError(res, error);
  }
});

// 6B. AI REVISION COACH — Exam & Weak-Topic Grounded Revision Strategy
app.post('/api/ai/revision-coach', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      subjects = [],
      exams = [],
      quizAttempts = [],
      flashcardsDueCount = 0,
      weakTopics = [],
      goalPrompt = '',
      todayIso = formatIsoDate(new Date()),
    } = req.body ?? {};

    const ai = getGeminiClient();
    const resolved = resolveTextModelForUser(user.id);
    const model = resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';
    enforceAndTrackAiUsage(user.id, 650);

    const response = await ai.models.generateContent({
      model,
      contents: `You are LUMINA AI Revision Coach for ${user.full_name} (today: ${todayIso}).
Subjects & Chapters: ${JSON.stringify(subjects)}
Upcoming Exams: ${JSON.stringify(exams)}
Recent Quiz Attempts: ${JSON.stringify(quizAttempts)}
Flashcards Currently Due: ${flashcardsDueCount}
Detected Weak Topics: ${JSON.stringify(weakTopics)}
Student Request: ${goalPrompt || 'Build a prioritized revision sprint addressing weak topics and the closest exam first.'}

Design a concrete revision diagnosis and propose 4 targeted revision tasks that the student can add to their planner.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            diagnosis: { type: Type.STRING },
            priorities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subject: { type: Type.STRING },
                  focusArea: { type: Type.STRING },
                  urgency: { type: Type.STRING },
                  strategy: { type: Type.STRING },
                },
              },
            },
            suggestedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  subject: { type: Type.STRING },
                  day: { type: Type.STRING },
                  timeSlot: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                  priority: { type: Type.STRING },
                  kind: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (error) {
    handleApiError(res, error);
  }
});

// 6C. EXPLAIN TECHNOLOGY — Structured Architecture Diagram + Learning Path
app.post('/api/ai/explain-tech', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { topic, depth = 'Intermediate', language = 'English' } = req.body ?? {};
    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ error: 'Enter a technology or engineering topic to explain.' });
    }

    const ai = getGeminiClient();
    const resolved = resolveTextModelForUser(user.id);
    const model = resolved.provider === 'gemini' ? resolved.model : 'gemini-4-hydrogen';
    enforceAndTrackAiUsage(user.id, 600);

    const response = await ai.models.generateContent({
      model,
      contents: `Explain this technology clearly in ${language} at ${depth} depth for student ${user.full_name}:
Topic: ${topic.trim()}

Include:
1. Summary and everyday real-world analogy
2. Visual system architecture nodes (4-5 nodes) & edges showing data/control flow, plus a crisp ASCII block diagram
3. 4-step progressive learning roadmap to master this technology
4. Real-world production examples.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            analogy: { type: Type.STRING },
            diagramAscii: { type: Type.STRING },
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  role: { type: Type.STRING },
                },
              },
            },
            links: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  from: { type: Type.STRING },
                  to: { type: Type.STRING },
                  label: { type: Type.STRING },
                },
              },
            },
            learningPath: { type: Type.ARRAY, items: { type: Type.STRING } },
            realWorldExamples: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ explanation: parsed });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 7. PODCAST LEARNING — Script + Multi-Speaker Gemini TTS
app.post('/api/ai/podcast', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const { topic, subject = 'Interdisciplinary', sourceText = '', synthesizeAudio = true } = req.body ?? {};
    if (!topic && !sourceText) {
      return res.status(400).json({ error: 'Provide a topic or study material for the podcast.' });
    }

    const ai = getGeminiClient();
    enforceAndTrackAiUsage(user.id, 750);

    const scriptResponse = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create an engaging, crisp 6-turn educational podcast dialogue between two hosts:
- Alex (curious, structured synthesizer)
- Maya (clear, insightful domain specialist)

Topic: ${topic || 'Study Material Deep Dive'}
Subject: ${subject}
Source Material: ${sourceText || topic}

Keep each turn conversational, natural, and packed with vivid learning insights (around 25-45 words per turn so the total episode is crisp and listenable).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            durationLabel: { type: Type.STRING },
            script: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  text: { type: Type.STRING },
                  timestamp: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const episodeData = JSON.parse((scriptResponse.text ?? '{}').trim());
    let audioBase64: string | undefined;

    if (synthesizeAudio && Array.isArray(episodeData.script) && episodeData.script.length > 0) {
      try {
        const ttsParts = episodeData.script.slice(0, 8).map((line: { speaker: string; text: string }) => ({
          text: `${line.speaker}: ${line.text}`,
          speechMetadata: {
            speaker: line.speaker === 'Maya' ? 'Maya' : 'Alex',
            style:
              line.speaker === 'Maya'
                ? 'Warm, articulate academic mentor'
                : 'Enthusiastic, curious study host',
          },
        }));

        const ttsResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts: ttsParts }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Alex',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                  },
                  {
                    speaker: 'Maya',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                  },
                ],
              },
            },
          },
        });

        audioBase64 = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      } catch (ttsErr) {
        console.warn('[LUMINA FOCUS TTS Warning] Audio synthesis skipped:', ttsErr);
      }
    }

    res.json({ episode: { ...episodeData, subject, audioBase64 } });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 8. LUMINA ADAPTIVE AI — Personalized Non-Destructive Study Optimization
app.post('/api/ai/adaptive-recommendations', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      subjects = [],
      exams = [],
      tasks = [],
      weeklySchedule = [],
      dailyStudyGoalMinutes = 180,
      studyStartTime = '08:30',
      studyEndTime = '21:00',
      focusSessionMinutes = 25,
      weakTopics = [],
      timezone = 'UTC',
    } = req.body ?? {};

    const ai = getGeminiClient();
    enforceAndTrackAiUsage(user.id, 550);
    const studentName = req.authUser?.full_name || 'Student';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are LUMINA ADAPTIVE AI for ${studentName} (timezone: ${timezone}).
Study Window: ${studyStartTime} – ${studyEndTime}. Preferred session length: ${focusSessionMinutes}m. Daily goal: ${dailyStudyGoalMinutes}m.
Subjects: ${JSON.stringify(subjects)}
Upcoming Exams: ${JSON.stringify(exams)}
Existing Weekly Schedule: ${JSON.stringify(weeklySchedule)}
Current Tasks: ${JSON.stringify(tasks)}
Weak Quiz Topics: ${JSON.stringify(weakTopics)}

Analyze overload risks, approaching exams, neglected subjects, rest days, and weak topics. Return 3 concrete, actionable recommendations that fit the student's preferred study window and help balance their week without forcing changes automatically.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  proposedActionLabel: { type: Type.STRING },
                  suggestedDailyMinutes: { type: Type.INTEGER },
                  suggestedTask: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      subject: { type: Type.STRING },
                      day: { type: Type.STRING },
                      timeSlot: { type: Type.STRING },
                      durationMinutes: { type: Type.INTEGER },
                      priority: { type: Type.STRING },
                      kind: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{"recommendations":[]}').trim());
    res.json(parsed);
  } catch (error) {
    handleApiError(res, error);
  }
});

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LUMINA FOCUS server listening on http://localhost:${PORT}`);
  });
}

startServer();
