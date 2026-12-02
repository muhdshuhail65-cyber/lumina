import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  ImagePlus,
  Monitor,
  Moon,
  Palette,
  Plus,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type {
  AccentColorId,
  AnimationIntensity,
  DayScheduleConfig,
  DaySessionBlock,
  InterfaceDensity,
  SubjectIconKey,
  TaskPriority,
  ThemeMode,
  UserSettings,
} from '../types/lumina';
import { prepareAvatarImage } from '../utils/apiClient';
import { daysUntilDate, formatTimePreference } from '../utils/studyEngine';
import {
  ErrorBanner,
  GlassSlider,
  GlassSwitch,
  LiquidGlassPanel,
  MagneticButton,
  ProgressRing,
  SubjectIconGlyph,
} from '../components/LiquidGlass';

type CategoryId =
  | 'personal'
  | 'subjects'
  | 'time'
  | 'schedule'
  | 'exams'
  | 'appearance'
  | 'notifications';

const CATEGORIES: Array<{
  id: CategoryId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'personal', label: 'Personal Information', subtitle: 'Identity & learning style', icon: User },
  { id: 'subjects', label: 'Subjects & Chapters', subtitle: 'Unlimited courses & goals', icon: BookOpen },
  { id: 'time', label: 'Time & Focus Rhythm', subtitle: 'Timezone, clock & sessions', icon: Clock },
  { id: 'schedule', label: 'Day & Week Schedule', subtitle: 'Mon–Sun blocks & rest days', icon: CalendarDays },
  { id: 'exams', label: 'Examinations', subtitle: 'Dates, chapters & countdowns', icon: GraduationCap },
  { id: 'appearance', label: 'Appearance & Glass', subtitle: 'Theme, refraction & preview', icon: Palette },
  { id: 'notifications', label: 'Notifications', subtitle: 'Study & exam alerts', icon: Bell },
];

const SUBJECT_ICONS: SubjectIconKey[] = [
  'atom',
  'brain',
  'sigma',
  'code',
  'book',
  'globe',
  'flask',
  'compass',
  'music',
  'palette',
];

const SUBJECT_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#0284C7',
  '#059669',
  '#D97706',
  '#E11D48',
  '#4F46E5',
];

const ACCENT_OPTIONS: Array<{ id: AccentColorId; label: string; swatch: string }> = [
  { id: 'electric-blue', label: 'Electric Blue', swatch: '#2563EB' },
  { id: 'lavender', label: 'Lavender Prism', swatch: '#7C3AED' },
  { id: 'glacier-cyan', label: 'Glacier Cyan', swatch: '#0284C7' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#059669' },
  { id: 'amber', label: 'Solar Amber', swatch: '#D97706' },
];

const TIMEZONES = [
  'UTC',
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

const LANGUAGES = ['English', 'Malay', 'Spanish', 'French', 'German', 'Mandarin', 'Japanese', 'Arabic'];

export function PersonalizationPage() {
  const {
    user,
    settings,
    subjects,
    exams,
    todayIso,
    updateSettings,
    updateProfile,
    uploadAvatar,
    removeAvatar,
    addSubject,
    updateSubject,
    deleteSubject,
    moveSubject,
    addSubjectChapter,
    toggleSubjectChapter,
    deleteSubjectChapter,
    updateWeeklyScheduleDay,
    addExam,
    updateExam,
    deleteExam,
    setActivePage,
  } = useLumina();

  const [activeCategory, setActiveCategory] = useState<CategoryId>('personal');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Subject Creator State
  const [newSubName, setNewSubName] = useState('');
  const [newSubIcon, setNewSubIcon] = useState<SubjectIconKey>('book');
  const [newSubColor, setNewSubColor] = useState('#2563EB');
  const [newSubPriority, setNewSubPriority] = useState<TaskPriority>('High');
  const [newSubGoal, setNewSubGoal] = useState(240);
  const [chapterDrafts, setChapterDrafts] = useState<Record<string, string>>({});

  // Weekly Day Session Creator State
  const [selectedDay, setSelectedDay] = useState<DayScheduleConfig['day']>('Mon');
  const [sessionPeriod, setSessionPeriod] = useState<DaySessionBlock['period']>('Morning');
  const [sessionTime, setSessionTime] = useState('09:00');
  const [sessionDuration, setSessionDuration] = useState(45);
  const [sessionSubject, setSessionSubject] = useState(subjects[0]?.name || 'Quantum Physics');
  const [sessionLabel, setSessionLabel] = useState('');

  // Exam Creator State
  const [examName, setExamName] = useState('');
  const [examSubject, setExamSubject] = useState(subjects[0]?.name || 'Quantum Physics');
  const [examDate, setExamDate] = useState('2026-12-20');
  const [examPriority, setExamPriority] = useState<TaskPriority>('High');
  const [examChaptersInput, setExamChaptersInput] = useState('');
  const [examTargetHours, setExamTargetHours] = useState(10);

  const detectedTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC';
  const timezoneChoices = Array.from(new Set([detectedTz, settings.timezone, ...TIMEZONES]));

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const processed = await prepareAvatarImage(file);
      await uploadAvatar(processed);
      setNotice('Profile photo updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    addSubject({
      name: newSubName.trim(),
      icon: newSubIcon,
      color: newSubColor,
      priority: newSubPriority,
      weeklyGoalMinutes: newSubGoal,
      chapters: [],
    });
    setNewSubName('');
    setNotice(`Added subject "${newSubName.trim()}". Dashboard and Study Planner updated.`);
  };

  const activeDayConfig =
    settings.weeklySchedule.find((d) => d.day === selectedDay) || settings.weeklySchedule[0];

  const handleAddDaySession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionLabel.trim() || !activeDayConfig) return;
    const nextSession: DaySessionBlock = {
      id: `ws-${selectedDay.toLowerCase()}-${Date.now()}`,
      period: sessionPeriod,
      startTime: sessionTime,
      durationMinutes: sessionDuration,
      subject: sessionSubject,
      label: sessionLabel.trim(),
    };
    updateWeeklyScheduleDay(selectedDay, {
      isStudyDay: true,
      sessions: [...activeDayConfig.sessions, nextSession],
    });
    setSessionLabel('');
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) return;
    addExam({
      title: examName.trim(),
      subject: examSubject,
      examDate,
      priority: examPriority,
      chapters: examChaptersInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      revisionTargetHours: examTargetHours,
      readinessPercent: 55,
    });
    setExamName('');
    setExamChaptersInput('');
    setNotice('Examination added to live countdowns.');
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/50 px-4 py-2.5 text-sm font-medium text-blue-900 dark:text-blue-200"
        >
          {notice}
        </div>
      )}

      {/* Top Spatial Header */}
      <LiquidGlassPanel className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
              Personalization Control Centre
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Configure your spatial appearance, subjects, schedule, exams, and study clock.
            </p>
          </div>
        </div>
        <MagneticButton type="button" variant="secondary" onClick={() => setActivePage('dashboard')}>
          <Sparkles className="h-4 w-4" />
          <span>Preview on Dashboard</span>
        </MagneticButton>
      </LiquidGlassPanel>

      {/* visionOS Spatial Two-Column Control Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Spatial Category Rail + Floating Mini Profile Card */}
        <div className="lg:col-span-4 space-y-4">
          <LiquidGlassPanel tilt interactive className="p-4 flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-white/80 dark:border-white/15 bg-gradient-to-br from-blue-100 to-violet-100 dark:from-slate-800 dark:to-indigo-950">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-blue-700 dark:text-blue-300">
                  <User className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-zinc-950 dark:text-white">
                {settings.studentName}
              </p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {subjects.length} subjects · {exams.length} exams
              </p>
            </div>
          </LiquidGlassPanel>

          <LiquidGlassPanel className="p-2.5 space-y-1">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`relative flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-white/50 dark:hover:bg-white/5'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="spatial-cat-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-2xl border border-white dark:border-white/15 bg-white/90 dark:bg-white/10 shadow-sm"
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? 'text-white [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]'
                        : 'bg-zinc-900/5 dark:bg-white/5 text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="relative z-10 min-w-0">
                    <p className="truncate text-sm font-semibold">{cat.label}</p>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {cat.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </LiquidGlassPanel>
        </div>

        {/* Right Spatial Control Panels */}
        <div className="lg:col-span-8">
          <AnimatePresence mode="wait">
            {/* A. PERSONAL INFORMATION */}
            {activeCategory === 'personal' && (
              <motion.div
                key="personal"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <LiquidGlassPanel className="p-6 space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      A. Personal Information & Preferences
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Synchronized immediately with your sidebar, dashboard greeting, and AI Tutor.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/50 dark:bg-white/5 p-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/80 dark:border-white/15 bg-zinc-100 dark:bg-slate-800">
                      {user?.avatarUrl ? (
                        <img src={user.avatarUrl} alt={settings.studentName} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-400">
                          <User className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Profile Picture</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Upload PNG, JPEG, or WebP from your device files.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                      <MagneticButton
                        type="button"
                        variant="secondary"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <ImagePlus className="h-4 w-4" />
                        <span>{user?.avatarUrl ? 'Change' : 'Upload'}</span>
                      </MagneticButton>
                      {user?.avatarUrl && (
                        <button
                          type="button"
                          onClick={removeAvatar}
                          className="rounded-xl p-2 text-zinc-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Remove profile photo"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pz-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Display Name
                      </label>
                      <input
                        id="pz-name"
                        type="text"
                        value={settings.studentName}
                        onChange={(e) => {
                          updateSettings({ studentName: e.target.value });
                        }}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="pz-level" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Academic Level
                      </label>
                      <input
                        id="pz-level"
                        type="text"
                        value={settings.academicLevel}
                        onChange={(e) => updateSettings({ academicLevel: e.target.value })}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="pz-lang" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Preferred Language
                      </label>
                      <select
                        id="pz-lang"
                        value={settings.defaultLanguage}
                        onChange={(e) => updateSettings({ defaultLanguage: e.target.value })}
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
                      <label htmlFor="pz-style" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Study Preference Style
                      </label>
                      <select
                        id="pz-style"
                        value={settings.learningPreferences.learningStyle}
                        onChange={(e) =>
                          updateSettings({
                            learningPreferences: {
                              ...settings.learningPreferences,
                              learningStyle: e.target.value as typeof settings.learningPreferences.learningStyle,
                            },
                          })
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

                  <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
                    <GlassSwitch
                      id="pz-auto-fc"
                      checked={settings.learningPreferences.autoFlashcardsFromNotes}
                      onChange={(next) =>
                        updateSettings({
                          learningPreferences: {
                            ...settings.learningPreferences,
                            autoFlashcardsFromNotes: next,
                          },
                        })
                      }
                      label="Suggest flashcards automatically when saving Smart Notes"
                      description="Keeps your spaced-repetition queue aligned with lecture notes."
                    />
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* B. SUBJECT PERSONALIZATION */}
            {activeCategory === 'subjects' && (
              <motion.div
                key="subjects"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <LiquidGlassPanel className="p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      B. Subject & Chapter Personalization
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Add unlimited subjects, customize colors and icons, set priorities, and track chapters.
                    </p>
                  </div>

                  <form onSubmit={handleAddSubject} className="grid grid-cols-1 gap-3 rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/5 p-4 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-5">
                      <label htmlFor="sub-new-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Subject Name
                      </label>
                      <input
                        id="sub-new-name"
                        type="text"
                        value={newSubName}
                        onChange={(e) => setNewSubName(e.target.value)}
                        placeholder="e.g., Organic Chemistry"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="sub-new-prio" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Priority
                      </label>
                      <select
                        id="sub-new-prio"
                        value={newSubPriority}
                        onChange={(e) => setNewSubPriority(e.target.value as TaskPriority)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="sub-new-goal" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Weekly Min
                      </label>
                      <input
                        id="sub-new-goal"
                        type="number"
                        min={30}
                        max={2000}
                        step={30}
                        value={newSubGoal}
                        onChange={(e) => setNewSubGoal(Number(e.target.value) || 180)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <MagneticButton type="submit" className="w-full justify-center py-2 text-xs">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Subject</span>
                      </MagneticButton>
                    </div>

                    <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5">
                        {SUBJECT_ICONS.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => setNewSubIcon(ic)}
                            aria-label={`Select icon ${ic}`}
                            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              newSubIcon === ic
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                : 'border-zinc-900/10 dark:border-white/10 text-zinc-500'
                            }`}
                          >
                            <SubjectIconGlyph icon={ic} className="h-3.5 w-3.5" />
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {SUBJECT_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            aria-label={`Select color ${col}`}
                            onClick={() => setNewSubColor(col)}
                            className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                              newSubColor === col ? 'border-zinc-900 dark:border-white scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>
                  </form>

                  <div className="space-y-4">
                    {subjects.map((sub, idx) => (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/60 dark:bg-white/5 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                              style={{ backgroundColor: sub.color }}
                            >
                              <SubjectIconGlyph icon={sub.icon} className="h-4 w-4" />
                            </span>
                            <input
                              aria-label={`Rename ${sub.name}`}
                              type="text"
                              value={sub.name}
                              onChange={(e) => updateSubject(sub.id, { name: e.target.value })}
                              className="min-w-[140px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-sm font-semibold text-zinc-950 dark:text-white hover:border-zinc-900/10 dark:hover:border-white/15 focus:border-blue-500 focus:bg-white/80 dark:focus:bg-slate-900"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Priority for ${sub.name}`}
                              value={sub.priority}
                              onChange={(e) =>
                                updateSubject(sub.id, { priority: e.target.value as TaskPriority })
                              }
                              className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-1 text-xs"
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>

                            <input
                              aria-label={`Weekly minutes goal for ${sub.name}`}
                              type="number"
                              min={30}
                              max={2000}
                              step={30}
                              value={sub.weeklyGoalMinutes}
                              onChange={(e) =>
                                updateSubject(sub.id, { weeklyGoalMinutes: Number(e.target.value) || 60 })
                              }
                              className="w-20 rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-1 text-xs tabular-nums"
                            />

                            <button
                              type="button"
                              aria-label={`Move ${sub.name} up`}
                              disabled={idx === 0}
                              onClick={() => moveSubject(sub.id, 'up')}
                              className="rounded-lg p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${sub.name} down`}
                              disabled={idx === subjects.length - 1}
                              onClick={() => moveSubject(sub.id, 'down')}
                              className="rounded-lg p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${sub.name}`}
                              onClick={() => deleteSubject(sub.id)}
                              className="rounded-lg p-1 text-zinc-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Chapters & Targets */}
                        <div className="space-y-1.5 border-t border-zinc-900/6 dark:border-white/10 pt-2.5">
                          {sub.chapters.map((ch) => (
                            <div key={ch.id} className="flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => toggleSubjectChapter(sub.id, ch.id)}
                                className="flex items-center gap-2 text-left cursor-pointer"
                              >
                                {ch.completed ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="h-3.5 w-3.5 text-zinc-400" />
                                )}
                                <span
                                  className={
                                    ch.completed
                                      ? 'line-through text-zinc-400'
                                      : 'text-zinc-800 dark:text-zinc-200'
                                  }
                                >
                                  {ch.title}
                                </span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove chapter ${ch.title}`}
                                onClick={() => deleteSubjectChapter(sub.id, ch.id)}
                                className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}

                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={chapterDrafts[sub.id] || ''}
                              onChange={(e) =>
                                setChapterDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Add chapter or milestone target..."
                              className="flex-1 rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const val = (chapterDrafts[sub.id] || '').trim();
                                if (!val) return;
                                addSubjectChapter(sub.id, val);
                                setChapterDrafts((prev) => ({ ...prev, [sub.id]: '' }));
                              }}
                              className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                            >
                              Add Chapter
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* C. TIME PERSONALIZATION */}
            {activeCategory === 'time' && (
              <motion.div
                key="time"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <LiquidGlassPanel className="p-6 space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      C. Time, Timezone & Study Window
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Schedules, Focus Room timers, and greeting times adapt automatically to your local zone.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="tm-tz" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Local Timezone
                      </label>
                      <select
                        id="tm-tz"
                        value={settings.timezone}
                        onChange={(e) => updateSettings({ timezone: e.target.value })}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm"
                      >
                        {timezoneChoices.map((tz) => (
                          <option key={tz} value={tz}>
                            {tz}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Clock Display Format
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-900/5 dark:bg-white/10 p-1">
                        {(['12h', '24h'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => updateSettings({ clockFormat: fmt })}
                            className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              settings.clockFormat === fmt
                                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
                                : 'text-zinc-600 dark:text-zinc-300'
                            }`}
                          >
                            {fmt === '12h' ? '12-Hour (AM/PM)' : '24-Hour'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="tm-wake" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Preferred Wake-Up Time
                      </label>
                      <input
                        id="tm-wake"
                        type="time"
                        value={settings.wakeUpTime}
                        onChange={(e) => updateSettings({ wakeUpTime: e.target.value })}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2 text-sm tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="tm-start" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          Study Start
                        </label>
                        <input
                          id="tm-start"
                          type="time"
                          value={settings.studyStartTime}
                          onChange={(e) => updateSettings({ studyStartTime: e.target.value })}
                          className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="tm-end" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          Study End
                        </label>
                        <input
                          id="tm-end"
                          type="time"
                          value={settings.studyEndTime}
                          onChange={(e) => updateSettings({ studyEndTime: e.target.value })}
                          className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 border-t border-zinc-900/8 dark:border-white/10 pt-5 sm:grid-cols-3">
                    <GlassSlider
                      id="tm-daily"
                      label="Daily Study Duration"
                      value={settings.dailyStudyGoalMinutes}
                      min={30}
                      max={480}
                      step={15}
                      unit=" min"
                      onChange={(val) => updateSettings({ dailyStudyGoalMinutes: val })}
                    />
                    <GlassSlider
                      id="tm-focus"
                      label="Focus Session Length"
                      value={settings.focusSessionMinutes}
                      min={15}
                      max={90}
                      step={5}
                      unit=" min"
                      onChange={(val) => updateSettings({ focusSessionMinutes: val })}
                    />
                    <GlassSlider
                      id="tm-break"
                      label="Break Duration"
                      value={settings.breakDurationMinutes}
                      min={5}
                      max={30}
                      step={5}
                      unit=" min"
                      onChange={(val) => updateSettings({ breakDurationMinutes: val })}
                    />
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* D. DAY AND WEEK PERSONALIZATION */}
            {activeCategory === 'schedule' && (
              <motion.div
                key="schedule"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <LiquidGlassPanel className="p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                        D. Interactive Weekly Schedule (Mon – Sun)
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Designate active study days, rest days, daily hour targets, and time-of-day blocks.
                      </p>
                    </div>
                    <div className="w-44">
                      <GlassSlider
                        id="wk-goal"
                        label="Weekly Goal"
                        value={settings.weeklyGoalHours}
                        min={5}
                        max={60}
                        unit="h"
                        onChange={(val) => updateSettings({ weeklyGoalHours: val })}
                      />
                    </div>
                  </div>

                  {/* Mon-Sun Selector Cards */}
                  <div className="grid grid-cols-7 gap-2">
                    {settings.weeklySchedule.map((dayCfg) => {
                      const isSelected = dayCfg.day === selectedDay;
                      return (
                        <button
                          key={dayCfg.day}
                          type="button"
                          onClick={() => setSelectedDay(dayCfg.day)}
                          className={`rounded-2xl border p-2.5 text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50/90 dark:bg-blue-950/60 shadow-sm'
                              : 'border-zinc-900/10 dark:border-white/10 bg-white/55 dark:bg-white/5'
                          }`}
                        >
                          <p className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {dayCfg.day}
                          </p>
                          <p className="mt-1 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            {dayCfg.isStudyDay ? `${dayCfg.targetHours}h` : 'Rest'}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Editor */}
                  {activeDayConfig && (
                    <div className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/5 p-5 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h4 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                            {activeDayConfig.day} Configuration
                          </h4>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {activeDayConfig.isStudyDay ? 'Active Study Day' : 'Designated Rest Day'}
                          </p>
                        </div>

                        <div className="flex items-center gap-4">
                          <GlassSwitch
                            id={`day-active-${activeDayConfig.day}`}
                            checked={activeDayConfig.isStudyDay}
                            onChange={(val) =>
                              updateWeeklyScheduleDay(activeDayConfig.day, { isStudyDay: val })
                            }
                            label={activeDayConfig.isStudyDay ? 'Study Day' : 'Rest Day'}
                          />
                        </div>
                      </div>

                      <GlassSlider
                        id={`day-hours-${activeDayConfig.day}`}
                        label={`${activeDayConfig.day} Target Study Hours`}
                        value={activeDayConfig.targetHours}
                        min={0}
                        max={10}
                        step={0.5}
                        unit=" hrs"
                        onChange={(val) =>
                          updateWeeklyScheduleDay(activeDayConfig.day, { targetHours: val })
                        }
                      />

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                          Morning / Afternoon / Evening Sessions ({activeDayConfig.sessions.length})
                        </p>
                        {activeDayConfig.sessions.map((ses) => (
                          <div
                            key={ses.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-xs border border-zinc-900/6 dark:border-white/10"
                          >
                            <div>
                              <span className="font-semibold text-blue-700 dark:text-blue-300">
                                {ses.period} · {formatTimePreference(ses.startTime, settings.clockFormat)}
                              </span>
                              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                                {ses.label} ({ses.subject} · {ses.durationMinutes}m)
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateWeeklyScheduleDay(activeDayConfig.day, {
                                  sessions: activeDayConfig.sessions.filter((s) => s.id !== ses.id),
                                })
                              }
                              className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <form onSubmit={handleAddDaySession} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end pt-2">
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-[11px] text-zinc-500">Period</label>
                          <select
                            value={sessionPeriod}
                            onChange={(e) => setSessionPeriod(e.target.value as DaySessionBlock['period'])}
                            className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                          >
                            <option value="Morning">Morning</option>
                            <option value="Afternoon">Afternoon</option>
                            <option value="Evening">Evening</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] text-zinc-500">Time</label>
                          <input
                            type="time"
                            value={sessionTime}
                            onChange={(e) => setSessionTime(e.target.value)}
                            className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-[11px] text-zinc-500">Subject</label>
                          <select
                            value={sessionSubject}
                            onChange={(e) => setSessionSubject(e.target.value)}
                            className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                          >
                            {subjects.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-4">
                          <label className="mb-1 block text-[11px] text-zinc-500">Session Focus</label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={sessionLabel}
                              onChange={(e) => setSessionLabel(e.target.value)}
                              placeholder="Topic..."
                              className="flex-1 min-w-0 rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                            />
                            <button
                              type="submit"
                              className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </form>
                    </div>
                  )}
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* E. EXAM PERSONALIZATION */}
            {activeCategory === 'exams' && (
              <motion.div
                key="exams"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <LiquidGlassPanel className="p-6 space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      E. Examination Countdowns & Targets
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Live countdowns automatically adjust Dashboard reminders and Adaptive AI pacing.
                    </p>
                  </div>

                  <form onSubmit={handleAddExam} className="grid grid-cols-1 gap-3 rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/5 p-4 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-4">
                      <label htmlFor="ex-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Examination Name
                      </label>
                      <input
                        id="ex-name"
                        type="text"
                        value={examName}
                        onChange={(e) => setExamName(e.target.value)}
                        placeholder="e.g., Calculus Final"
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="ex-sub" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Subject
                      </label>
                      <select
                        id="ex-sub"
                        value={examSubject}
                        onChange={(e) => setExamSubject(e.target.value)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="ex-date" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Exam Date
                      </label>
                      <input
                        id="ex-date"
                        type="date"
                        value={examDate}
                        onChange={(e) => setExamDate(e.target.value)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="ex-prio" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Priority
                      </label>
                      <select
                        id="ex-prio"
                        value={examPriority}
                        onChange={(e) => setExamPriority(e.target.value as TaskPriority)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2 py-2 text-xs"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        aria-label="Exam Chapters"
                        type="text"
                        value={examChaptersInput}
                        onChange={(e) => setExamChaptersInput(e.target.value)}
                        placeholder="Chapters covered (comma-separated)..."
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        aria-label="Target Revision Hours"
                        type="number"
                        min={1}
                        max={200}
                        value={examTargetHours}
                        onChange={(e) => setExamTargetHours(Number(e.target.value) || 8)}
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <MagneticButton type="submit" className="w-full justify-center py-2 text-xs">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Exam</span>
                      </MagneticButton>
                    </div>
                  </form>

                  <div className="space-y-3">
                    {exams.map((ex) => {
                      const daysLeft = daysUntilDate(ex.examDate, todayIso);
                      return (
                        <div
                          key={ex.id}
                          className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/60 dark:bg-white/5 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                {ex.subject} · {ex.priority || 'High'} Priority · {ex.examDate}
                              </p>
                              <h4 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                                {ex.title}
                              </h4>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-base font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                                {daysLeft >= 0 ? `${daysLeft} days left` : 'Completed'}
                              </span>
                              <button
                                type="button"
                                aria-label={`Delete exam ${ex.title}`}
                                onClick={() => deleteExam(ex.id)}
                                className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <GlassSlider
                            id={`ex-ready-${ex.id}`}
                            label="Preparation Readiness"
                            value={ex.readinessPercent}
                            min={0}
                            max={100}
                            unit="%"
                            onChange={(val) => updateExam(ex.id, { readinessPercent: val })}
                          />
                        </div>
                      );
                    })}
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* F. APPEARANCE PERSONALIZATION + LIVE INTERFACE PREVIEW */}
            {activeCategory === 'appearance' && (
              <motion.div
                key="appearance"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <LiquidGlassPanel className="p-6 space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      F. Appearance & Liquid Glass 3.0 Optics
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Every visual change applies globally across all LUMINA FOCUS pages in real time.
                    </p>
                  </div>

                  {/* Theme Mode */}
                  <div>
                    <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Theme Mode
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'light', label: 'Light Pearl', icon: Sun },
                          { id: 'dark', label: 'Obsidian Dark', icon: Moon },
                          { id: 'auto', label: 'Automatic', icon: Monitor },
                        ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                      ).map((mode) => {
                        const Icon = mode.icon;
                        const active = settings.themeMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => updateSettings({ themeMode: mode.id })}
                            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? 'border-blue-600 bg-blue-50/90 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 shadow-xs'
                                : 'border-zinc-900/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{mode.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Accent Color Selector */}
                  <div>
                    <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Spatial Accent Colour
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {ACCENT_OPTIONS.map((acc) => {
                        const active = settings.accentColor === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => updateSettings({ accentColor: acc.id })}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                              active
                                ? 'border-zinc-900 dark:border-white bg-white dark:bg-white/15 shadow-sm'
                                : 'border-zinc-900/10 dark:border-white/10 bg-white/55 dark:bg-white/5'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full"
                              style={{ backgroundColor: acc.swatch }}
                            />
                            <span>{acc.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Glass Intensity, Animation Intensity, Interface Density */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="app-glass" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Glass Refraction
                      </label>
                      <select
                        id="app-glass"
                        value={settings.glassIntensity}
                        onChange={(e) =>
                          updateSettings({ glassIntensity: e.target.value as UserSettings['glassIntensity'] })
                        }
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs"
                      >
                        <option value="Subtle">Subtle Frost</option>
                        <option value="Balanced">Balanced Optical</option>
                        <option value="Ultra">Ultra Refraction</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="app-anim" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Animation Intensity
                      </label>
                      <select
                        id="app-anim"
                        value={settings.animationIntensity}
                        onChange={(e) =>
                          updateSettings({
                            animationIntensity: e.target.value as AnimationIntensity,
                            reducedMotion: e.target.value === 'Minimal',
                          })
                        }
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs"
                      >
                        <option value="Minimal">Minimal</option>
                        <option value="Fluid">Fluid 60fps</option>
                        <option value="Extreme">Extreme Spatial</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="app-dens" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Interface Density
                      </label>
                      <select
                        id="app-dens"
                        value={settings.interfaceDensity}
                        onChange={(e) =>
                          updateSettings({ interfaceDensity: e.target.value as InterfaceDensity })
                        }
                        className="w-full rounded-xl border border-zinc-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs"
                      >
                        <option value="Compact">Compact</option>
                        <option value="Balanced">Balanced</option>
                        <option value="Spacious">Spacious</option>
                      </select>
                    </div>
                  </div>

                  <GlassSlider
                    id="app-ambient"
                    label="Ambient Caustic Lighting Intensity"
                    value={settings.ambientLighting}
                    min={10}
                    max={100}
                    unit="%"
                    onChange={(val) => updateSettings({ ambientLighting: val })}
                  />
                </LiquidGlassPanel>

                {/* Live Spatial Interface Preview */}
                <LiquidGlassPanel tilt interactive className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Live Interface Preview
                      </p>
                      <h4 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                        {settings.themeMode.toUpperCase()} · {settings.glassIntensity} Glass · {settings.interfaceDensity}
                      </h4>
                    </div>
                    <ProgressRing percent={82} size={64} strokeWidth={6} label="82%" />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    Move your cursor or touch across this preview surface to feel your configured Fresnel
                    refraction, caustic dispersion, and accent glow.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <MagneticButton type="button" onClick={() => setActivePage('dashboard')}>
                      <span>Apply & Open Dashboard</span>
                    </MagneticButton>
                    <MagneticButton type="button" variant="secondary" onClick={() => setActivePage('focus')}>
                      <span>Preview Focus Sanctuary</span>
                    </MagneticButton>
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}

            {/* G. NOTIFICATION PERSONALIZATION */}
            {activeCategory === 'notifications' && (
              <motion.div
                key="notifications"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <LiquidGlassPanel className="p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      G. Notification Personalization
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Control which academic reminders and progress digests stay active.
                    </p>
                  </div>

                  <div className="space-y-4 divide-y divide-zinc-900/6 dark:divide-white/10">
                    <div className="pt-2">
                      <GlassSwitch
                        id="nt-study"
                        checked={settings.notifications.studyReminders}
                        onChange={(next) =>
                          updateSettings({
                            notifications: { ...settings.notifications, studyReminders: next },
                          })
                        }
                        label="Study Session Reminders"
                        description="Gentle prompt ahead of scheduled morning, afternoon, or evening blocks."
                      />
                    </div>
                    <div className="pt-4">
                      <GlassSwitch
                        id="nt-exam"
                        checked={settings.notifications.examReminders}
                        onChange={(next) =>
                          updateSettings({
                            notifications: { ...settings.notifications, examReminders: next },
                          })
                        }
                        label="Examination Countdowns"
                        description="Milestones when an exam enters 14-day, 7-day, and 48-hour windows."
                      />
                    </div>
                    <div className="pt-4">
                      <GlassSwitch
                        id="nt-rev"
                        checked={settings.notifications.revisionReminders}
                        onChange={(next) =>
                          updateSettings({
                            notifications: { ...settings.notifications, revisionReminders: next },
                          })
                        }
                        label="Spaced Revision Reminders"
                        description="Alerts when flashcards or weak quiz topics become due."
                      />
                    </div>
                    <div className="pt-4">
                      <GlassSwitch
                        id="nt-goal"
                        checked={settings.notifications.dailyGoalReminders}
                        onChange={(next) =>
                          updateSettings({
                            notifications: { ...settings.notifications, dailyGoalReminders: next },
                          })
                        }
                        label="Daily Goal Reminders"
                        description="Evening nudge if daily study duration target is still open."
                      />
                    </div>
                    <div className="pt-4">
                      <GlassSwitch
                        id="nt-week"
                        checked={settings.notifications.weeklySummaries}
                        onChange={(next) =>
                          updateSettings({
                            notifications: { ...settings.notifications, weeklySummaries: next },
                          })
                        }
                        label="Weekly Progress Summaries"
                        description="End-of-week synthesis of mastery gains and hours logged."
                      />
                    </div>
                  </div>

                  <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
                    <GlassSlider
                      id="nt-lead"
                      label="Reminder Lead Time Before Study Block"
                      value={settings.notifications.leadMinutes}
                      min={5}
                      max={60}
                      step={5}
                      unit=" min"
                      onChange={(val) =>
                        updateSettings({
                          notifications: { ...settings.notifications, leadMinutes: val },
                        })
                      }
                    />
                  </div>
                </LiquidGlassPanel>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
