import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BrainCircuit,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  GraduationCap,
  Headphones,
  Layers,
  Loader2,
  MessageSquareText,
  Pencil,
  Sliders,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import { ASSETS, WEEKLY_PROGRESS_DATA } from '../data/seedData';
import type { AdaptiveRecommendation } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import {
  ACHIEVEMENT_CATALOG,
  buildStudyCalendar,
  daysUntilDate,
  detectWeakTopics,
  formatTimePreference,
  getDailyFocusMinutes,
  getDeckStats,
  getGreetingForHour,
  getXpLevelInfo,
  sortTasksByPriorityAndDeadline,
} from '../utils/studyEngine';
import {
  AchievementIconGlyph,
  ErrorBanner,
  LiquidGlassPanel,
  MagneticButton,
  ProgressRing,
  SafeImage,
  SubjectIconGlyph,
} from '../components/LiquidGlass';

export function DashboardPage() {
  const {
    user,
    settings,
    subjects,
    exams,
    streakDays,
    longestStreak,
    studyDates,
    xp,
    unlockedAchievements,
    tasks,
    toggleTask,
    notes,
    flashcards,
    focusSessions,
    quizAttempts,
    library,
    recommendations,
    setRecommendations,
    acceptRecommendation,
    rejectRecommendation,
    todayIso,
    zonedHour,
    zonedDayShort,
    setActivePage,
    openMaterialInAnalyze,
  } = useLumina();

  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDay, setEditDay] = useState<string>('Mon');
  const [editTimeSlot, setEditTimeSlot] = useState('16:00');
  const [editDuration, setEditDuration] = useState(45);

  const focusMinutesToday = getDailyFocusMinutes(focusSessions, todayIso);
  const totalFocusMinutes = focusSessions.reduce((sum, s) => sum + s.minutes, 0);
  const dailyGoalPct = Math.min(
    100,
    Math.round((focusMinutesToday / Math.max(1, settings.dailyStudyGoalMinutes)) * 100)
  );
  const deckStats = getDeckStats(flashcards, todayIso);
  const orderedTasks = sortTasksByPriorityAndDeadline(tasks).slice(0, 4);
  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const levelInfo = getXpLevelInfo(xp);
  const achievementCompletionPct = Math.round(
    (unlockedAchievements.length / Math.max(1, ACHIEVEMENT_CATALOG.length)) * 100
  );
  const recentStudyCalendar = buildStudyCalendar(studyDates, todayIso, 14);
  const recentUnlocked = [...unlockedAchievements]
    .reverse()
    .slice(0, 3)
    .map((ua) => ({
      ...ua,
      def: ACHIEVEMENT_CATALOG.find((d) => d.id === ua.id),
    }))
    .filter((entry) => Boolean(entry.def));
  const weakSummary = detectWeakTopics(quizAttempts, flashcards, subjects);
  const topWeakTopic = weakSummary.weakTopics[0] ?? null;

  const greeting = getGreetingForHour(zonedHour);
  const displayName = user?.fullName || settings.studentName || 'Student';
  const firstName = displayName.split(' ')[0] || 'Student';
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'L';

  // Nearest upcoming exam countdown
  const upcomingExams = [...exams]
    .map((ex) => ({ ...ex, daysLeft: daysUntilDate(ex.examDate, todayIso) }))
    .filter((ex) => ex.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const nextExam = upcomingExams[0] ?? null;

  // Today's scheduled sessions (Personalization schedule blocks + matching active tasks)
  const todaySchedule = settings.weeklySchedule.find((d) => d.day === zonedDayShort);
  const todayRecurringBlocks = todaySchedule?.isStudyDay ? todaySchedule.sessions.length : 0;
  const todayTasksCount = tasks.filter(
    (t) => !t.completed && (t.day.toLowerCase().startsWith(zonedDayShort.toLowerCase()) || t.dueDate === todayIso)
  ).length;
  const scheduledTodayCount = todayRecurringBlocks + todayTasksCount;

  // Recommended next topic from highest-priority subject with incomplete chapters
  const priorityScore = { High: 3, Medium: 2, Low: 1 } as const;
  const sortedSubjects = [...subjects].sort((a, b) => priorityScore[b.priority] - priorityScore[a.priority]);
  const nextChapterMatch = sortedSubjects
    .map((s) => ({
      subject: s,
      chapter: s.chapters.find((c) => !c.completed) || s.chapters[0],
    }))
    .find((entry) => entry.chapter);

  const nextTopicSubject = nextChapterMatch?.subject.name || sortedSubjects[0]?.name || 'Core Studies';
  const nextTopicTitle =
    nextChapterMatch?.chapter?.title || orderedTasks.find((t) => !t.completed)?.title || 'Spaced Recall Block';

  const pendingRecommendations = recommendations.filter((r) => r.status === 'pending');
  const maxChartHours = Math.max(...WEEKLY_PROGRESS_DATA.map((d) => d.hours), 4);

  const handleRefreshAdaptiveAI = async () => {
    setAiBusy(true);
    setAiError(null);
    try {
      const weakTopics = Array.from(new Set(quizAttempts.flatMap((qa) => qa.weakTopics || [])));
      const res = await postJson<
        Record<string, unknown>,
        {
          recommendations: Array<{
            category: AdaptiveRecommendation['category'];
            title: string;
            reason: string;
            proposedActionLabel: string;
            suggestedDailyMinutes?: number;
            suggestedTask?: AdaptiveRecommendation['suggestedTask'];
          }>;
        }
      >('/api/ai/adaptive-recommendations', {
        subjects,
        exams,
        tasks,
        weeklySchedule: settings.weeklySchedule,
        dailyStudyGoalMinutes: settings.dailyStudyGoalMinutes,
        studyStartTime: settings.studyStartTime,
        studyEndTime: settings.studyEndTime,
        focusSessionMinutes: settings.focusSessionMinutes,
        weakTopics,
        timezone: settings.timezone,
      });

      const hydrated: AdaptiveRecommendation[] = (res.recommendations || []).map((rec, idx) => ({
        id: `rec-ai-${Date.now()}-${idx}`,
        category: rec.category || 'slot',
        title: rec.title,
        reason: rec.reason,
        proposedActionLabel: rec.proposedActionLabel || 'Add Study Block',
        status: 'pending',
        suggestedDailyMinutes: rec.suggestedDailyMinutes,
        suggestedTask: rec.suggestedTask,
      }));
      if (hydrated.length > 0) {
        setRecommendations(hydrated);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch adaptive AI suggestions.');
    } finally {
      setAiBusy(false);
    }
  };

  const startEditingRec = (rec: AdaptiveRecommendation) => {
    setEditingRecId(rec.id);
    setEditTitle(rec.suggestedTask?.title || rec.title);
    setEditDay(rec.suggestedTask?.day || zonedDayShort);
    setEditTimeSlot(rec.suggestedTask?.timeSlot || settings.studyStartTime || '16:00');
    setEditDuration(rec.suggestedTask?.durationMinutes || settings.focusSessionMinutes || 45);
  };

  const commitEditedRec = (rec: AdaptiveRecommendation) => {
    acceptRecommendation(rec.id, {
      title: editTitle.trim() || rec.title,
      day: editDay,
      timeSlot: editTimeSlot,
      durationMinutes: Math.max(10, editDuration),
      subject: rec.suggestedTask?.subject || nextTopicSubject,
      priority: rec.suggestedTask?.priority || 'High',
      kind: rec.suggestedTask?.kind || 'Revision',
    });
    setEditingRecId(null);
  };

  return (
    <div className="space-y-8">
      {/* Hero Greeting & Personalized Study Engine */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <LiquidGlassPanel tilt interactive className="lg:col-span-8 p-6 sm:p-8">
          <div className="grid h-full grid-cols-1 gap-6 md:grid-cols-12 items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={displayName}
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-white/80 dark:ring-white/20 shadow-md"
                  />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-md [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
                    {initials}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    <span>{user?.academicLevel || settings.academicLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{zonedDayShort} {todayIso}</span>
                    <span aria-hidden="true">·</span>
                    <span>{settings.timezone}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white text-balance">
                    {greeting}, {firstName}.
                  </h2>
                </div>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-zinc-900/6 dark:border-white/10 bg-white/55 dark:bg-white/6 p-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                <p>
                  {nextExam ? (
                    <>
                      Your next examination (<span className="font-semibold text-zinc-950 dark:text-white">{nextExam.title}</span>) is in{' '}
                      <span className="font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                        {nextExam.daysLeft} {nextExam.daysLeft === 1 ? 'day' : 'days'}
                      </span>
                      .
                    </>
                  ) : (
                    <>No upcoming examinations scheduled yet — add one in Personalization.</>
                  )}
                </p>
                <p>
                  {todaySchedule?.isStudyDay === false ? (
                    <>
                      Today ({zonedDayShort}) is configured as a <span className="font-semibold text-emerald-700 dark:text-emerald-400">Rest Day</span> with{' '}
                      <span className="font-semibold tabular-nums">{todayTasksCount}</span> flexible review items.
                    </>
                  ) : (
                    <>
                      You have <span className="font-semibold text-zinc-950 dark:text-white tabular-nums">{scheduledTodayCount}</span> study{' '}
                      {scheduledTodayCount === 1 ? 'session' : 'sessions'} scheduled today ({formatTimePreference(settings.studyStartTime, settings.clockFormat)} –{' '}
                      {formatTimePreference(settings.studyEndTime, settings.clockFormat)}).
                    </>
                  )}
                </p>
                <p>
                  Your next recommended topic is{' '}
                  <span className="font-semibold text-zinc-950 dark:text-white">
                    {nextTopicSubject} — {nextTopicTitle}
                  </span>
                  .
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MagneticButton type="button" onClick={() => setActivePage('focus')}>
                  <Timer className="h-4 w-4" />
                  <span>Start {settings.focusSessionMinutes}m Focus</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  variant="secondary"
                  onClick={() => setActivePage('personalization')}
                >
                  <Sliders className="h-4 w-4" />
                  <span>Personalization</span>
                </MagneticButton>
              </div>
            </div>

            <div className="md:col-span-5 h-44 md:h-full min-h-[190px] overflow-hidden rounded-2xl border border-white/80 dark:border-white/15">
              <SafeImage
                src={ASSETS.heroPrism}
                alt="Refracted liquid glass crystal prisms"
                className="h-full w-full object-cover"
                fallbackTitle="LUMINA FOCUS Workspace"
              />
            </div>
          </div>
        </LiquidGlassPanel>

        {/* Daily Goals & Streak */}
        <LiquidGlassPanel interactive className="lg:col-span-4 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                Daily Goals
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Target {settings.dailyStudyGoalMinutes} min · {settings.learningPreferences.preferredSessionMode}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              <Flame className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{streakDays}d streak</span>
            </div>
          </div>

          <div className="my-4 flex items-center justify-around gap-4">
            <ProgressRing
              percent={dailyGoalPct}
              size={104}
              label={`${focusMinutesToday}m`}
              sublabel="Today"
            />
            <div className="space-y-2.5 text-sm">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Completed Tasks</p>
                <p className="font-display font-semibold text-zinc-900 dark:text-white tabular-nums">
                  {completedTasksCount} / {tasks.length} done
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Due Cards</p>
                <p className="font-display font-semibold text-zinc-900 dark:text-white tabular-nums">
                  {deckStats.due} / {settings.dailyFlashcardGoal} goal
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Total Focus Logged</p>
                <p className="font-display font-semibold text-zinc-900 dark:text-white tabular-nums">
                  {totalFocusMinutes}m · {deckStats.retentionRate}% recall
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-zinc-900/6 dark:border-white/10 pt-3">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setActivePage('analytics')}
                className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
              >
                <Award className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>
                  Lv {levelInfo.level} · {levelInfo.title}
                </span>
              </button>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {levelInfo.xp} XP · {levelInfo.xpToNextLevel} to next
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-all duration-500"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
            {topWeakTopic && (
              <button
                type="button"
                onClick={() => setActivePage('analytics')}
                className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl bg-amber-50/85 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-500/30 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100/75 cursor-pointer text-left"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="truncate">Weak Topic: {topWeakTopic.topic}</span>
                </span>
                <span className="shrink-0 font-semibold">Review →</span>
              </button>
            )}
          </div>
        </LiquidGlassPanel>
      </div>

      {/* XP, Level Progression, Study Streak Calendar & Achievements */}
      <LiquidGlassPanel interactive className="p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Learning Level & Experience
                </p>
                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  Level {levelInfo.level} — {levelInfo.title}
                </h3>
              </div>
              <span className="font-mono text-base font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                {levelInfo.xp} XP
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500 transition-all duration-500"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>
                  {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP in Level {levelInfo.level}
                </span>
                <span className="font-medium text-zinc-700 dark:text-zinc-200">
                  {levelInfo.xpToNextLevel} XP to Level {levelInfo.level + 1}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums">
                <Flame className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Current streak: {streakDays}d</span>
              </span>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                Longest streak: <strong className="text-zinc-800 dark:text-zinc-200">{longestStreak}d</strong>
              </span>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                Badges: <strong className="text-zinc-800 dark:text-zinc-200">{achievementCompletionPct}%</strong> ({unlockedAchievements.length}/{ACHIEVEMENT_CATALOG.length})
              </span>
            </div>
          </div>

          {/* 14-Day Study Activity Strip */}
          <div className="lg:col-span-3 space-y-2 border-y border-zinc-900/6 dark:border-white/10 py-3 lg:border-y-0 lg:border-x lg:px-5 lg:py-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">14-Day Study Activity</span>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                {studyDates.length} active days
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {recentStudyCalendar.map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.active ? 'Active study day' : 'Rest / no logged activity'}`}
                  className={`flex h-7 items-center justify-center rounded-lg text-[10px] font-mono tabular-nums transition-colors ${
                    cell.active
                      ? 'bg-gradient-to-br from-blue-600 to-violet-500 text-white font-semibold shadow-xs'
                      : 'bg-zinc-900/6 dark:bg-white/8 text-zinc-400 dark:text-zinc-500'
                  } ${cell.isToday ? 'ring-2 ring-blue-500/60 dark:ring-blue-400/60' : ''}`}
                >
                  {cell.date.slice(8)}
                </div>
              ))}
            </div>
          </div>

          {/* Recently Unlocked Achievements */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                Recent Achievements
              </span>
              <button
                type="button"
                onClick={() => setActivePage('analytics')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <span>All {ACHIEVEMENT_CATALOG.length} Badges</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {recentUnlocked.map(({ id, unlockedAt, def }) => (
                <div
                  key={id}
                  className="rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 p-2.5 flex items-center gap-2.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-500 text-white shadow-xs">
                    <AchievementIconGlyph icon={def!.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                      {def!.title}
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      +{def!.xpBonus} XP · {unlockedAt.slice(5)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </LiquidGlassPanel>

      {/* Personalized Subject Portfolio Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
              Your Study Subjects ({subjects.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('personalization')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
          >
            <span>Customize Subjects & Goals</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.slice(0, 6).map((sub) => {
            const doneChapters = sub.chapters.filter((c) => c.completed).length;
            const totalChapters = sub.chapters.length;
            const pct = totalChapters === 0 ? 0 : Math.round((doneChapters / totalChapters) * 100);
            return (
              <LiquidGlassPanel key={sub.id} interactive className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: sub.color }}
                    >
                      <SubjectIconGlyph icon={sub.icon} className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-zinc-900 dark:text-white">
                        {sub.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {sub.priority} Priority · {Math.round(sub.weeklyGoalMinutes / 60)}h/wk
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                    {doneChapters}/{totalChapters} ch
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: sub.color }}
                  />
                </div>
              </LiquidGlassPanel>
            );
          })}
        </div>
      </div>

      {/* Continue Learning & LUMINA ADAPTIVE AI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
              Continue Learning
            </h3>
            <button
              type="button"
              onClick={() => setActivePage('library')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <span>View Library</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {library.slice(0, 3).map((item) => (
              <LiquidGlassPanel
                key={item.id}
                tilt
                interactive
                className="flex flex-col justify-between p-4"
              >
                <div>
                  <div className="mb-3 h-28 overflow-hidden rounded-xl border border-white/70 dark:border-white/10">
                    <SafeImage
                      src={item.coverImage}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      fallbackTitle={item.subject}
                    />
                  </div>
                  <div className="mb-1 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="truncate">{item.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.pageCount}p</span>
                  </div>
                  <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white line-clamp-2">
                    {item.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => openMaterialInAnalyze(item.content, item.title, item.subject)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>Analyze in Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </LiquidGlassPanel>
            ))}
          </div>
        </div>

        {/* LUMINA ADAPTIVE AI — Permissioned Recommendations (Accept / Edit / Reject) */}
        <LiquidGlassPanel interactive className="lg:col-span-5 p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                  LUMINA ADAPTIVE AI
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Actionable suggestions — only applied when you accept or edit
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefreshAdaptiveAI}
              disabled={aiBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BrainCircuit className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />}
              <span>{aiBusy ? 'Analyzing...' : 'Refresh AI'}</span>
            </button>
          </div>

          <ErrorBanner message={aiError} onDismiss={() => setAiError(null)} />

          {pendingRecommendations.length === 0 ? (
            <div className="rounded-2xl border border-zinc-900/8 dark:border-white/10 bg-white/50 dark:bg-white/5 p-4 text-xs text-zinc-600 dark:text-zinc-300">
              All current adaptive suggestions have been reviewed. Click <strong>Refresh AI</strong> anytime to re-evaluate your schedule and exam readiness.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRecommendations.slice(0, 3).map((rec) => {
                const isEditing = editingRecId === rec.id;
                return (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/65 dark:bg-white/6 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                        {rec.title}
                      </p>
                      {rec.suggestedTask && (
                        <span className="shrink-0 font-mono text-[11px] text-blue-700 dark:text-blue-400 tabular-nums">
                          {rec.suggestedTask.day} {formatTimePreference(rec.suggestedTask.timeSlot, settings.clockFormat)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {rec.reason}
                    </p>

                    {isEditing ? (
                      <div className="space-y-2 rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/80 dark:bg-slate-900/70 p-2.5">
                        <input
                          type="text"
                          aria-label="Edit suggestion title"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            aria-label="Edit suggestion day"
                            value={editDay}
                            onChange={(e) => setEditDay(e.target.value)}
                            className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-zinc-900 dark:text-white"
                          >
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                          <input
                            type="time"
                            aria-label="Edit suggestion time"
                            value={editTimeSlot}
                            onChange={(e) => setEditTimeSlot(e.target.value)}
                            className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-zinc-900 dark:text-white"
                          />
                          <input
                            type="number"
                            aria-label="Edit suggestion duration minutes"
                            min={10}
                            max={180}
                            value={editDuration}
                            onChange={(e) => setEditDuration(Number(e.target.value))}
                            className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-zinc-900 dark:text-white"
                          />
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => commitEditedRec(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            <span>Save & Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRecId(null)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => acceptRecommendation(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditingRec(rec)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/20 cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectRecommendation(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 border-t border-zinc-900/6 dark:border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setActivePage('tutor')}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/65 dark:bg-white/8 px-2 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <MessageSquareText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>AI Tutor</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('flashcards')}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/65 dark:bg-white/8 px-2 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <Layers className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('podcast')}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/65 dark:bg-white/8 px-2 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <Headphones className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Podcast</span>
            </button>
          </div>
        </LiquidGlassPanel>
      </div>

      {/* Weekly Progress Graph, Today's Schedule & Recent Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Progress Chart */}
        <LiquidGlassPanel className="lg:col-span-5 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                Weekly Study Momentum
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Weekly Goal {settings.weeklyGoalHours}h · {settings.clockFormat.toUpperCase()} clock active
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('analytics')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Full Analytics
            </button>
          </div>

          <div className="mt-6 flex h-44 items-end justify-between gap-3">
            {WEEKLY_PROGRESS_DATA.map((bar) => {
              const heightPct = Math.round((bar.hours / maxChartHours) * 100);
              const metTarget = bar.hours >= bar.target;
              return (
                <div key={bar.day} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {bar.hours.toFixed(1)}h
                  </span>
                  <div className="relative flex w-full max-w-[34px] flex-1 items-end rounded-xl bg-zinc-900/5 dark:bg-white/10 p-1">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${
                        metTarget
                          ? 'bg-gradient-to-t from-blue-600 to-violet-500'
                          : 'bg-blue-500/45'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    {bar.day}
                  </span>
                </div>
              );
            })}
          </div>
        </LiquidGlassPanel>

        {/* Today's Schedule & Upcoming Tasks */}
        <LiquidGlassPanel className="lg:col-span-4 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Today’s Schedule & Tasks
            </h3>
            <button
              type="button"
              onClick={() => setActivePage('planner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Planner</span>
            </button>
          </div>

          <ul className="mt-4 divide-y divide-zinc-900/6 dark:divide-white/10">
            {orderedTasks.map((task) => (
              <li key={task.id} className="py-3 first:pt-1 last:pb-0">
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  className="flex w-full items-start gap-3 text-left cursor-pointer"
                >
                  {task.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'text-zinc-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {task.subject} · {task.day} {formatTimePreference(task.timeSlot, settings.clockFormat)} ·{' '}
                      {task.durationMinutes}m
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </LiquidGlassPanel>

        {/* Recent Notes & Active Exams */}
        <LiquidGlassPanel className="lg:col-span-3 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Recent Notes
            </h3>
            <button
              type="button"
              onClick={() => setActivePage('notes')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Open Notes
            </button>
          </div>

          <ul className="mt-4 divide-y divide-zinc-900/6 dark:divide-white/10">
            {notes.slice(0, 3).map((note) => (
              <li key={note.id} className="py-3 first:pt-1 last:pb-0">
                <button
                  type="button"
                  onClick={() => setActivePage('notes')}
                  className="block w-full text-left hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                >
                  <p className="text-sm font-medium text-zinc-900 dark:text-white line-clamp-1">
                    {note.title}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {note.subject} · {note.tags.slice(0, 2).join(', ')}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-5 border-t border-zinc-900/6 dark:border-white/10 pt-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Examination Readiness
            </p>
            {nextExam ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">
                  {nextExam.title} · {nextExam.daysLeft}d left ({nextExam.readinessPercent}%)
                </span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                Add exams in Personalization Centre
              </p>
            )}
          </div>
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
