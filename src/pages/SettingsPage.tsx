import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  RotateCcw,
  Shield,
  Sliders,
  UserCheck,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { TutorDifficulty, UserSettings } from '../types/lumina';
import { ErrorBanner, GlassSwitch, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

export function SettingsPage() {
  const {
    user,
    settings,
    updateSettings,
    resetWorkspace,
    logout,
    forgotPassword,
    setActivePage,
    notes,
    flashcards,
    quizAttempts,
    subjects,
    exams,
  } = useLumina();

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExportWorkspace = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: { email: user?.email, fullName: user?.fullName },
      settings,
      subjects,
      exams,
      notesCount: notes.length,
      flashcardsCount: flashcards.length,
      quizAttempts,
      notes,
      flashcards,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lumina-focus-workspace.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTriggerPasswordReset = async () => {
    if (!user?.email) return;
    setError(null);
    try {
      const token = await forgotPassword(user.email);
      setSavedNotice(
        token
          ? `Password reset token issued (${token}). Sign out to enter it on the Reset Password screen.`
          : 'Password reset token generated.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start password reset.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {savedNotice && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/50 px-4 py-3 text-sm font-medium text-blue-900 dark:text-blue-200"
        >
          {savedNotice}
        </div>
      )}

      {/* Account Security Overview */}
      <LiquidGlassPanel className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-white [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
                Account & Security Settings
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Signed in as {user?.email} · {user?.emailVerified ? 'Verified' : 'Unverified'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <MagneticButton type="button" variant="secondary" onClick={() => setActivePage('profile')}>
              <UserCheck className="h-4 w-4" />
              <span>Edit Profile</span>
            </MagneticButton>
            <MagneticButton type="button" variant="secondary" onClick={() => setActivePage('personalization')}>
              <Sliders className="h-4 w-4" />
              <span>Personalization Centre</span>
            </MagneticButton>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-zinc-900/8 dark:border-white/10 pt-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/60 dark:bg-white/5 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Password & Credentials</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Generate a single-use reset token for your account.
              </p>
            </div>
            <MagneticButton type="button" variant="secondary" onClick={handleTriggerPasswordReset}>
              <KeyRound className="h-4 w-4" />
              <span>Reset</span>
            </MagneticButton>
          </div>

          <div className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/60 dark:bg-white/5 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Session Access</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Private session isolated to your account</span>
              </p>
            </div>
            <MagneticButton type="button" variant="secondary" onClick={logout}>
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </MagneticButton>
          </div>
        </div>
      </LiquidGlassPanel>

      {/* Core Calibration & Accessibility */}
      <LiquidGlassPanel className="p-6 space-y-6">
        <div>
          <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            Quick Study & Glass Calibration
          </h3>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Core study defaults synchronized with your Personalization Centre.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-diff" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Default Tutor Depth
            </label>
            <select
              id="set-diff"
              value={settings.defaultDifficulty}
              onChange={(e) => {
                updateSettings({ defaultDifficulty: e.target.value as TutorDifficulty });
                setSavedNotice('Tutor depth updated.');
              }}
              className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-glass" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Liquid Glass Refraction
            </label>
            <select
              id="set-glass"
              value={settings.glassIntensity}
              onChange={(e) => {
                updateSettings({ glassIntensity: e.target.value as UserSettings['glassIntensity'] });
                setSavedNotice('Glass refraction intensity updated.');
              }}
              className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2 text-sm"
            >
              <option value="Subtle">Subtle Frost</option>
              <option value="Balanced">Balanced Optical</option>
              <option value="Ultra">Ultra Refraction</option>
            </select>
          </div>
        </div>

        <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
          <GlassSwitch
            id="set-reduced-motion"
            checked={settings.reducedMotion}
            onChange={(next) => {
              updateSettings({ reducedMotion: next });
              setSavedNotice('Accessibility preference saved.');
            }}
            label="Reduced Motion Mode"
            description="Disables 3D card tilt and caustic orb motion for motion sensitivity."
          />
        </div>
      </LiquidGlassPanel>

      {/* Data Export & Reset */}
      <LiquidGlassPanel className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
            Workspace Data Management
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Export your subjects, notes, exams, and spaced-repetition history or restore starter templates.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MagneticButton type="button" variant="secondary" onClick={handleExportWorkspace}>
            <Download className="h-4 w-4" />
            <span>Export JSON</span>
          </MagneticButton>
          <MagneticButton type="button" variant="secondary" onClick={resetWorkspace}>
            <RotateCcw className="h-4 w-4" />
            <span>Reset Study Data</span>
          </MagneticButton>
        </div>
      </LiquidGlassPanel>
    </div>
  );
}
