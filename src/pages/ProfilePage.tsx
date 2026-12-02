import React, { useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  ImagePlus,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import { prepareAvatarImage } from '../utils/apiClient';
import { ACHIEVEMENT_CATALOG, getXpLevelInfo } from '../utils/studyEngine';
import { AchievementIconGlyph, ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

const LANGUAGES = ['English', 'Malay', 'Spanish', 'French', 'German', 'Mandarin', 'Japanese', 'Arabic'];

export function ProfilePage() {
  const {
    user,
    isGuest,
    exitGuestToSignUp,
    settings,
    xp,
    streakDays,
    longestStreak,
    studyDates,
    unlockedAchievements,
    setActivePage,
    updateProfile,
    updateSettings,
    uploadAvatar,
    removeAvatar,
    verifyEmail,
    resendVerification,
    pendingVerificationCodePreview,
  } = useLumina();

  const levelInfo = getXpLevelInfo(xp);
  const completionPct = Math.round(
    (unlockedAchievements.length / Math.max(1, ACHIEVEMENT_CATALOG.length)) * 100
  );

  const [fullName, setFullName] = useState(user?.fullName || settings.studentName);
  const [bio, setBio] = useState(user?.bio || '');
  const [academicLevel, setAcademicLevel] = useState(user?.academicLevel || settings.academicLevel);
  const [preferredLanguage, setPreferredLanguage] = useState(
    user?.preferredLanguage || settings.defaultLanguage
  );
  const [learningStyle, setLearningStyle] = useState(settings.learningPreferences.learningStyle);

  // Secure email update state
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const dataUri = await prepareAvatarImage(file);
      await uploadAvatar(dataUri);
      setNotice('Profile picture updated securely.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload profile picture.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setError(null);
    setBusy(true);
    try {
      await removeAvatar();
      setNotice('Profile picture removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove profile picture.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await updateProfile({
        fullName,
        bio,
        academicLevel,
        preferredLanguage,
      });
      updateSettings({
        learningPreferences: {
          ...settings.learningPreferences,
          learningStyle,
        },
      });
      setNotice('Personal profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await updateProfile({ newEmail, currentPassword });
      setCurrentPassword('');
      if (res.emailVerificationPreview) {
        setVerifyCode(res.emailVerificationPreview);
      }
      setNotice('Verification code sent to your new email address. Enter it below to confirm.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate email update.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPendingEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(verifyCode);
      setNewEmail('');
      setVerifyCode('');
      setNotice('Email address verified and updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/50 px-4 py-3 text-sm font-medium text-blue-900 dark:text-blue-200"
        >
          {notice}
        </div>
      )}

      {isGuest && (
        <LiquidGlassPanel className="p-5 flex flex-wrap items-center justify-between gap-4 border-blue-300/60 dark:border-blue-500/35">
          <div>
            <p className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              You are exploring in Guest Mode
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
              All AI tools, notes, flashcards, quizzes, and XP progression work right now. Create a free student account to permanently save your profile photo and email across devices.
            </p>
          </div>
          <MagneticButton type="button" onClick={exitGuestToSignUp}>
            <span>Create Student Account</span>
          </MagneticButton>
        </LiquidGlassPanel>
      )}

      {/* Floating Profile Card */}
      <LiquidGlassPanel tilt interactive className="p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-3xl border border-white/80 dark:border-white/15 bg-gradient-to-br from-blue-100 to-violet-100 dark:from-slate-800 dark:to-indigo-950 shadow-md">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-blue-700 dark:text-blue-300">
                  <User className="h-10 w-10" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  {isGuest
                    ? 'Guest Scholar Session'
                    : user?.emailVerified
                      ? 'Verified Student Account'
                      : 'Verification Pending'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{user?.authProvider === 'google' ? 'Google' : 'Email'}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-zinc-950 dark:text-white truncate">
                {user?.fullName || settings.studentName}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 truncate">
                {isGuest ? 'Temporary guest workspace' : user?.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarFile}
              className="hidden"
            />
            <MagneticButton
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              <span>{user?.avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
            </MagneticButton>
            {user?.avatarUrl && (
              <MagneticButton
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={handleRemoveAvatar}
              >
                <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span>Remove</span>
              </MagneticButton>
            )}
          </div>
        </div>
        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          Select PNG, JPEG, or WebP from your device gallery or files (max 5 MB). Camera access is never requested.
        </p>
      </LiquidGlassPanel>

      {/* Academic XP, Level Progression & Streak Summary */}
      <LiquidGlassPanel className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-500 text-white shadow-sm">
              <Award className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                Level {levelInfo.level} · {levelInfo.title}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                Total XP: <strong className="text-zinc-900 dark:text-white">{levelInfo.xp} XP</strong> ·{' '}
                {levelInfo.xpToNextLevel} XP needed for Level {levelInfo.level + 1}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/75 dark:bg-white/10 px-3 py-1.5 font-semibold text-zinc-800 dark:text-zinc-100 tabular-nums">
              <Flame className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{streakDays}d current · {longestStreak}d best</span>
            </span>
            <button
              type="button"
              onClick={() => setActivePage('analytics')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              View Achievements ({completionPct}%) →
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-all duration-500"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP this level</span>
            <span>{studyDates.length} total active study days</span>
          </div>
        </div>

        {unlockedAchievements.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {unlockedAchievements.map((ua) => {
              const def = ACHIEVEMENT_CATALOG.find((d) => d.id === ua.id);
              if (!def) return null;
              return (
                <div
                  key={ua.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 px-3 py-1.5 text-xs"
                >
                  <AchievementIconGlyph icon={def.icon} className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="font-medium text-zinc-900 dark:text-white">{def.title}</span>
                  <span className="font-mono text-[10px] text-blue-700 dark:text-blue-400">+{def.xpBonus} XP</span>
                </div>
              );
            })}
          </div>
        )}
      </LiquidGlassPanel>

      {/* Personal Information & Learning Style */}
      <LiquidGlassPanel className="p-6 sm:p-8">
        <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
          Personal Identity & Academic Profile
        </h3>
        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-level" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Academic Level / Track
              </label>
              <input
                id="prof-level"
                type="text"
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value)}
                placeholder="e.g., Undergraduate Computer Science"
                className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-lang" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Preferred Language
              </label>
              <select
                id="prof-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-style" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Preferred Learning Approach
              </label>
              <select
                id="prof-style"
                value={learningStyle}
                onChange={(e) =>
                  setLearningStyle(
                    e.target.value as typeof settings.learningPreferences.learningStyle
                  )
                }
                className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
              >
                <option value="Visual & Spatial">Visual & Spatial</option>
                <option value="First-Principles">First-Principles</option>
                <option value="Practice-Heavy">Practice-Heavy</option>
                <option value="Audio & Synthesis">Audio & Synthesis</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Personal Introduction
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your study focus, goals, or upcoming academic milestones..."
              className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <MagneticButton type="submit" disabled={busy}>
              <Save className="h-4 w-4" />
              <span>Save Profile Changes</span>
            </MagneticButton>
          </div>
        </form>
      </LiquidGlassPanel>

      {/* Secure Email Update with Verification */}
      <LiquidGlassPanel className="p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Email Address & Account Verification
            </h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Changing your email requires your current password and verification of the new address.
            </p>
          </div>
          {user?.emailVerified && !user?.pendingEmail && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>Verified</span>
            </span>
          )}
        </div>

        <form onSubmit={handleRequestEmailChange} className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
          <div>
            <label htmlFor="prof-new-email" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              New Email Address
            </label>
            <input
              id="prof-new-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new-email@university.edu"
              className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-cur-pass" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Current Password
            </label>
            <input
              id="prof-cur-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Verify password"
              className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
            />
          </div>
          <MagneticButton type="submit" variant="secondary" disabled={busy}>
            <Mail className="h-4 w-4" />
            <span>Request Email Change</span>
          </MagneticButton>
        </form>

        {(user?.pendingEmail || pendingVerificationCodePreview) && (
          <form
            onSubmit={handleConfirmPendingEmail}
            className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/75 dark:bg-blue-950/40 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900 dark:text-blue-200">
              <span>
                Pending verification for <strong>{user?.pendingEmail || user?.email}</strong>
                {pendingVerificationCodePreview && (
                  <> · Code: <strong className="font-mono">{pendingVerificationCodePreview}</strong></>
                )}
              </span>
              <button
                type="button"
                onClick={resendVerification}
                className="font-semibold underline cursor-pointer"
              >
                Resend Code
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <input
                aria-label="Email verification code"
                type="text"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                placeholder="Enter 8-character code"
                className="flex-1 min-w-[180px] rounded-xl border border-blue-300 dark:border-blue-500/40 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-mono uppercase"
              />
              <MagneticButton type="submit" disabled={busy}>
                <ShieldCheck className="h-4 w-4" />
                <span>Verify Email</span>
              </MagneticButton>
            </div>
          </form>
        )}
      </LiquidGlassPanel>
    </div>
  );
}
