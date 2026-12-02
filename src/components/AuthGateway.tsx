import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import { ASSETS } from '../data/seedData';
import { apiRequest, prepareAvatarImage } from '../utils/apiClient';
import {
  CrystalBackdropOrbs,
  ErrorBanner,
  LiquidGlassPanel,
  MagneticButton,
} from './LiquidGlass';
import { SpatialGlassScene } from './SpatialGlassScene';

const STUDY_LANGUAGES = [
  'English',
  'Malay',
  'Spanish',
  'French',
  'German',
  'Mandarin',
  'Japanese',
  'Arabic',
];

export function AuthGateway() {
  const {
    user,
    authView,
    setAuthView,
    googleAuthEnabled,
    pendingVerificationCodePreview,
    pendingResetTokenPreview,
    signUp,
    login,
    enterGuestMode,
    logout,
    forgotPassword,
    resetPassword,
    verifyEmail,
    resendVerification,
  } = useLumina();

  // Sign up fields
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [avatarDataUri, setAvatarDataUri] = useState<string | null>(null);
  const [rememberSignup, setRememberSignup] = useState(true);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberLogin, setRememberLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Forgot / Reset / Verify fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const switchView = (next: typeof authView) => {
    setError(null);
    setNotice(null);
    setAuthView(next);
  };

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const processed = await prepareAvatarImage(file);
      setAvatarDataUri(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (signupPassword !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      await signUp({
        fullName,
        email: signupEmail,
        password: signupPassword,
        confirmPassword,
        preferredLanguage,
        avatarDataUri,
        rememberSession: rememberSignup,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await login({
        email: loginEmail,
        password: loginPassword,
        rememberSession: rememberLogin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await apiRequest('/api/auth/google', { method: 'POST' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In is unavailable until configured on the server.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGuestMode = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await enterGuestMode(preferredLanguage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const preview = await forgotPassword(forgotEmail);
      if (preview) {
        setResetToken(preview);
      }
      setNotice('Reset instructions issued. Enter your token and new password below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await resetPassword(resetToken || pendingResetTokenPreview || '', newPassword, confirmNewPassword);
      setNotice('Password updated securely. Sign in with your new credentials.');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyEmail(verifyCode || pendingVerificationCodePreview || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    try {
      await resendVerification();
      setNotice('A fresh verification code has been generated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    }
  };

  // Top Header inside Auth Gateway
  const renderTopNav = () => (
    <header className="liquid-glass-topbar sticky top-0 z-30 flex items-center justify-between gap-8 px-6 py-4 sm:px-10">
      <button
        type="button"
        onClick={() => switchView('welcome')}
        className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
          <Compass className="h-4 w-4" />
        </span>
        <span className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
          LUMINA FOCUS
        </span>
      </button>

      <nav aria-label="Authentication navigation" className="hidden sm:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-300">
        <button
          type="button"
          onClick={() => switchView('welcome')}
          className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => switchView('login')}
          className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchView('forgot')}
          className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Reset Access
        </button>
      </nav>

      <div className="shrink-0">
        {user ? (
          <MagneticButton type="button" variant="secondary" onClick={logout}>
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </MagneticButton>
        ) : (
          <MagneticButton
            type="button"
            onClick={() => switchView(authView === 'signup' ? 'login' : 'signup')}
          >
            <span>{authView === 'signup' ? 'Sign In' : 'Get Started'}</span>
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        )}
      </div>
    </header>
  );

  return (
    <div className="lumina-ambient-bg min-h-screen text-zinc-900 dark:text-zinc-100">
      <CrystalBackdropOrbs ambientOpacity={0.8} />
      {renderTopNav()}

      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-73px)] max-w-[1220px] items-center justify-center px-4 py-10 sm:px-8">
        <AnimatePresence mode="wait">
          {authView === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid w-full grid-cols-1 gap-8 lg:grid-cols-12 items-stretch"
            >
              <LiquidGlassPanel tilt interactive className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
                <div className="space-y-6">
                  <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
                    <span>LUMINA FOCUS</span>
                    <span aria-hidden="true">·</span>
                    <span>Three Powerful Hubs · One Connected AI Brain</span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance leading-[1.12]">
                    Your Learning. Your Space. Your Intelligence.
                  </h1>

                  <p className="max-w-xl text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
                    Enter your obsidian Liquid Glass study ecosystem — featuring streaming AI Doubt
                    Solver, Socratic AI Tutor, Ask-Your-PDF/DOCX/PPTX RAG Analyser, Exam Readiness
                    Intelligence, Knowledge Graph, Focus Sanctuary, and Adaptive AI calibrated strictly to you.
                  </p>

                  <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3 border-t border-zinc-900/8 dark:border-white/10">
                    <div>
                      <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        AI Learning Studio
                      </p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Doubt Solver, Notes Gen, Quiz & Revision Coach powered by live streaming AI.
                      </p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Exam & Gap Radar
                      </p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Transparent readiness scoring, Knowledge Graph & SM-2 spaced recall.
                      </p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Focus & Podcasts
                      </p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Distraction-free Pomodoro sanctuary & two-host audio briefings.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <MagneticButton type="button" onClick={() => switchView('signup')} className="px-6 py-3">
                    <Sparkles className="h-4 w-4" />
                    <span>Get Started — Create Account</span>
                  </MagneticButton>
                  <MagneticButton
                    type="button"
                    variant="secondary"
                    onClick={() => switchView('login')}
                    className="px-6 py-3"
                  >
                    <span>Sign In to Workspace</span>
                  </MagneticButton>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGuestMode}
                    className="rounded-2xl border border-zinc-900/12 dark:border-white/15 bg-white/60 dark:bg-white/8 px-5 py-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Opening Workspace...' : 'Continue as Guest'}
                  </button>
                </div>
              </LiquidGlassPanel>

              <LiquidGlassPanel tilt interactive className="lg:col-span-5 overflow-hidden p-4 flex flex-col justify-between">
                <div className="h-64 lg:h-full min-h-[300px] overflow-hidden rounded-2xl border border-white/70 dark:border-white/15">
                  <SpatialGlassScene className="h-full w-full" />
                </div>
                <div className="mt-4 flex items-center justify-between px-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Interactive 3D Liquid Glass Core</span>
                  <span className="font-mono text-cyan-500 dark:text-cyan-300">visionOS 3.0</span>
                </div>
              </LiquidGlassPanel>
            </motion.div>
          )}

          {authView === 'signup' && (
            <motion.div
              key="signup"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-xl"
            >
              <LiquidGlassPanel tilt interactive className="p-6 sm:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                      Create Your Student Account
                    </h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                      Set up your private workspace, language, and optional profile photo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('welcome')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back</span>
                  </button>
                </div>

                <ErrorBanner message={error} onDismiss={() => setError(null)} />

                <form onSubmit={handleSignUpSubmit} className="space-y-4">
                  {/* Device Gallery Profile Photo Upload (No camera permissions) */}
                  <div className="flex items-center gap-4 rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/5 p-3.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/80 dark:border-white/15 bg-zinc-100 dark:bg-slate-800">
                      {avatarDataUri ? (
                        <img src={avatarDataUri} alt="Profile preview" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-400">
                          <ImagePlus className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Profile Picture (Optional)
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Choose a PNG, JPEG, or WebP from your device files (max 5 MB).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleAvatarSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                      >
                        {avatarDataUri ? 'Change' : 'Choose File'}
                      </button>
                      {avatarDataUri && (
                        <button
                          type="button"
                          aria-label="Remove selected avatar"
                          onClick={() => setAvatarDataUri(null)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="su-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Full Name
                      </label>
                      <input
                        id="su-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Shuhail"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="su-lang" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Preferred Study Language
                      </label>
                      <select
                        id="su-lang"
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                      >
                        {STUDY_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="su-email" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Email Address
                    </label>
                    <input
                      id="su-email"
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="su-pass" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Password (min 8 chars)
                      </label>
                      <input
                        id="su-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="su-confirm" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Confirm Password
                      </label>
                      <input
                        id="su-confirm"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberSignup}
                        onChange={(e) => setRememberSignup(e.target.checked)}
                        className="h-4 w-4 rounded border-zinc-300 text-blue-600"
                      />
                      <span>Remember my session on this device</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showPassword ? 'Hide passwords' : 'Show passwords'}</span>
                    </button>
                  </div>

                  <MagneticButton type="submit" disabled={loading} className="w-full justify-center py-3">
                    <UserCheck className="h-4 w-4" />
                    <span>{loading ? 'Creating Account...' : 'Create Account & Continue'}</span>
                  </MagneticButton>
                </form>

                <p className="text-center text-xs text-zinc-600 dark:text-zinc-400">
                  Already have a LUMINA FOCUS account?{' '}
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </LiquidGlassPanel>
            </motion.div>
          )}

          {authView === 'login' && (
            <motion.div
              key="login"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md"
            >
              <LiquidGlassPanel tilt interactive className="p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                      Sign In
                    </h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                      Access your personalized dashboard and study intelligence.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('welcome')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Home</span>
                  </button>
                </div>

                <ErrorBanner message={error} onDismiss={() => setError(null)} />
                {notice && (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                    {notice}
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="li-email" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Email Address
                    </label>
                    <input
                      id="li-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="li-pass" className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => switchView('forgot')}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="li-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 pr-10 text-sm text-zinc-900 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberLogin}
                      onChange={(e) => setRememberLogin(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600"
                    />
                    <span>Remember session for 30 days</span>
                  </label>

                  <MagneticButton type="submit" disabled={loading} className="w-full justify-center py-3">
                    <Lock className="h-4 w-4" />
                    <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                  </MagneticButton>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-zinc-900/10 dark:border-white/10" />
                  <span className="mx-3 text-[11px] font-medium text-zinc-400">or</span>
                  <div className="flex-grow border-t border-zinc-900/10 dark:border-white/10" />
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <MagneticButton
                    type="button"
                    variant="secondary"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="w-full justify-center"
                  >
                    <span>
                      {googleAuthEnabled ? 'Continue with Google' : 'Continue with Google (Setup Required)'}
                    </span>
                  </MagneticButton>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGuestMode}
                    className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/65 dark:bg-white/8 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Continue as Guest (Instant Workspace)
                  </button>
                </div>

                <p className="text-center text-xs text-zinc-600 dark:text-zinc-400">
                  New to LUMINA FOCUS?{' '}
                  <button
                    type="button"
                    onClick={() => switchView('signup')}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Create Account
                  </button>
                </p>
              </LiquidGlassPanel>
            </motion.div>
          )}

          {authView === 'forgot' && (
            <motion.div
              key="forgot"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
            >
              <LiquidGlassPanel tilt interactive className="p-6 sm:p-8 space-y-5">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                    Forgot Password
                  </h1>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                    Enter your registered email address to request a single-use password reset token.
                  </p>
                </div>

                <ErrorBanner message={error} onDismiss={() => setError(null)} />

                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="fp-email" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Registered Email
                    </label>
                    <input
                      id="fp-email"
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <MagneticButton type="submit" disabled={loading} className="w-full justify-center py-3">
                    <Mail className="h-4 w-4" />
                    <span>{loading ? 'Generating Token...' : 'Request Reset Token'}</span>
                  </MagneticButton>
                </form>
              </LiquidGlassPanel>
            </motion.div>
          )}

          {authView === 'reset' && (
            <motion.div
              key="reset"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
            >
              <LiquidGlassPanel tilt interactive className="p-6 sm:p-8 space-y-5">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                    Reset Password
                  </h1>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                    Provide your reset token and choose a new password (at least 8 characters).
                  </p>
                </div>

                {pendingResetTokenPreview && (
                  <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 p-3.5 text-xs text-blue-900 dark:text-blue-200">
                    <p className="font-semibold">Reset Token Dispatched</p>
                    <p className="mt-1 font-mono break-all select-all">{pendingResetTokenPreview}</p>
                  </div>
                )}

                <ErrorBanner message={error} onDismiss={() => setError(null)} />

                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="rp-token" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Reset Token
                    </label>
                    <input
                      id="rp-token"
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste reset token"
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm font-mono text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="rp-pass" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      New Password
                    </label>
                    <input
                      id="rp-pass"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="rp-confirm" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Confirm New Password
                    </label>
                    <input
                      id="rp-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <MagneticButton type="submit" disabled={loading} className="w-full justify-center py-3">
                    <KeyRound className="h-4 w-4" />
                    <span>{loading ? 'Updating Password...' : 'Update Password'}</span>
                  </MagneticButton>
                </form>
              </LiquidGlassPanel>
            </motion.div>
          )}

          {authView === 'verify' && (
            <motion.div
              key="verify"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
            >
              <LiquidGlassPanel tilt interactive className="p-6 sm:p-8 space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
                  <ShieldCheck className="h-6 w-6" />
                </div>

                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                    Verify Your Email
                  </h1>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                    Confirm <span className="font-semibold text-zinc-900 dark:text-white">{user?.pendingEmail || user?.email}</span> to
                    unlock your personalized dashboard.
                  </p>
                </div>

                {pendingVerificationCodePreview && (
                  <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 p-3.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">Verification Code Ready</p>
                      <p className="mt-0.5 font-mono text-sm font-bold tracking-wider">
                        {pendingVerificationCodePreview}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVerifyCode(pendingVerificationCodePreview)}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Auto-Fill
                    </button>
                  </div>
                )}

                <ErrorBanner message={error} onDismiss={() => setError(null)} />
                {notice && (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                    {notice}
                  </div>
                )}

                <form onSubmit={handleVerifySubmit} className="space-y-4">
                  <div>
                    <label htmlFor="vf-code" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      8-Character Verification Code
                    </label>
                    <input
                      id="vf-code"
                      type="text"
                      required
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                      placeholder="e.g. A1B2C3D4"
                      className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm font-mono tracking-widest uppercase text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <MagneticButton type="submit" disabled={loading} className="w-full justify-center py-3">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{loading ? 'Verifying...' : 'Verify & Enter Workspace'}</span>
                  </MagneticButton>
                </form>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Resend verification code
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    Switch account
                  </button>
                </div>
              </LiquidGlassPanel>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
