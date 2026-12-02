import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Flame,
  Lock,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLumina } from '../context/LuminaContext';
import { WEEKLY_PROGRESS_DATA } from '../data/seedData';
import {
  ACHIEVEMENT_CATALOG,
  buildStudyCalendar,
  calculateAverageQuizScore,
  detectWeakTopics,
  getAchievementMetricValue,
  getDeckStats,
  getXpLevelInfo,
} from '../utils/studyEngine';
import {
  AchievementIconGlyph,
  LiquidGlassPanel,
  ProgressRing,
  SubjectIconGlyph,
} from '../components/LiquidGlass';

export function ProgressAnalyticsPage() {
  const {
    subjects,
    focusSessions,
    quizAttempts,
    flashcards,
    notes,
    streakDays,
    longestStreak,
    studyDates,
    xp,
    unlockedAchievements,
    gamificationStats,
    todayIso,
    tasks,
    settings,
    setActivePage,
    openTopicInTutor,
  } = useLumina();

  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const totalFocusMinutes = focusSessions.reduce((s, f) => s + f.minutes, 0);
  const avgQuiz = calculateAverageQuizScore(quizAttempts);
  const deckStats = getDeckStats(flashcards, todayIso);
  const completedTasks = tasks.filter((t) => t.completed).length;
  const levelInfo = getXpLevelInfo(xp);

  const calendar28 = useMemo(
    () => buildStudyCalendar(studyDates, todayIso, 28),
    [studyDates, todayIso]
  );

  const weakReport = useMemo(
    () => detectWeakTopics(quizAttempts, flashcards, subjects),
    [quizAttempts, flashcards, subjects]
  );

  const unlockedMap = useMemo(
    () => new Map(unlockedAchievements.map((u) => [u.id, u])),
    [unlockedAchievements]
  );

  const filteredBadges = useMemo(() => {
    return ACHIEVEMENT_CATALOG.filter((def) => {
      const isUnlocked = unlockedMap.has(def.id);
      if (badgeFilter === 'unlocked') return isUnlocked;
      if (badgeFilter === 'locked') return !isUnlocked;
      return true;
    });
  }, [badgeFilter, unlockedMap]);

  const subjectBreakdown = subjects.map((sub) => {
    const subMinutes = focusSessions
      .filter((fs) => fs.subject.toLowerCase() === sub.name.toLowerCase())
      .reduce((acc, fs) => acc + fs.minutes, 0);
    const doneChapters = sub.chapters.filter((c) => c.completed).length;
    const chapterPct =
      sub.chapters.length > 0 ? Math.round((doneChapters / sub.chapters.length) * 100) : 60;
    const subCards = flashcards.filter((c) => c.subject.toLowerCase() === sub.name.toLowerCase());
    const cardStats = getDeckStats(subCards, todayIso);
    const mastery =
      subCards.length > 0
        ? Math.round((chapterPct + cardStats.retentionRate) / 2)
        : chapterPct;
    return {
      id: sub.id,
      subject: sub.name,
      icon: sub.icon,
      color: sub.color,
      mastery: Math.max(18, Math.min(100, mastery)),
      hours: Number(((subMinutes || Math.round(sub.weeklyGoalMinutes * 0.45)) / 60).toFixed(1)),
    };
  });

  const overallReadiness =
    subjectBreakdown.length > 0
      ? Math.round(
          subjectBreakdown.reduce((acc, s) => acc + s.mastery, 0) / subjectBreakdown.length
        )
      : 81;

  const badgeCompletionPct = Math.round(
    (unlockedAchievements.length / ACHIEVEMENT_CATALOG.length) * 100
  );

  const handleWeakTopicAction = (
    action: 'quiz' | 'flashcards' | 'tutor',
    topic: string,
    subject: string
  ) => {
    if (action === 'tutor') {
      openTopicInTutor(`Explain "${topic}" simply with step-by-step intuition and an example.`, subject);
    } else if (action === 'flashcards') {
      setActivePage('flashcards');
    } else {
      setActivePage('quiz');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LiquidGlassPanel className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Focus Time Logged</span>
            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
            {(totalFocusMinutes / 60).toFixed(1)} hrs
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {focusSessions.length} deep work sessions
          </p>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Quiz Accuracy</span>
            <Award className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
            {avgQuiz}%
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Across {quizAttempts.length} assessments
          </p>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Flashcard Retention</span>
            <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
            {deckStats.retentionRate}%
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {deckStats.mastered}/{deckStats.total} cards mastered
          </p>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
            {streakDays} days
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Best: {longestStreak}d · {completedTasks} tasks · {notes.length} notes
          </p>
        </LiquidGlassPanel>
      </div>

      {/* Subject Mastery & Consistency Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LiquidGlassPanel className="lg:col-span-7 p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Subject Mastery & Time Allocation
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Live rollup across your personalized subjects, chapters, SM-2 recall, and focus sessions
            </p>
          </div>

          <div className="space-y-4">
            {subjectBreakdown.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-zinc-900 dark:text-white">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: item.color }}
                    >
                      <SubjectIconGlyph icon={item.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span>{item.subject}</span>
                  </span>
                  <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
                    {item.mastery}% mastery · {item.hours}h
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-900/6 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${item.mastery}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>28-Day Study Activity Calendar</span>
              </h3>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {studyDates.length} active study days recorded
              </span>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-2">
              {calendar28.map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.date} · ${cell.active ? 'Study activity logged' : 'Rest day'}`}
                  className={`flex h-9 flex-col items-center justify-center rounded-xl border text-[10px] font-mono transition-colors tabular-nums ${
                    cell.active
                      ? 'border-blue-500/40 bg-gradient-to-br from-blue-600/85 to-violet-600/85 text-white shadow-sm'
                      : 'border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/6 text-zinc-500 dark:text-zinc-400'
                  } ${cell.isToday ? 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-slate-900' : ''}`}
                >
                  <span>{cell.dayLabel}</span>
                </div>
              ))}
            </div>
          </div>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="lg:col-span-5 p-6 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                Overall Readiness
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Weighted across {subjects.length} active subjects
              </p>
            </div>
            <ProgressRing percent={overallReadiness} size={92} label={`${overallReadiness}%`} />
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Recent Quiz History
            </h4>
            <ul className="mt-3 divide-y divide-zinc-900/8 dark:divide-white/10">
              {quizAttempts.slice(0, 4).map((qa) => (
                <li key={qa.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900 dark:text-white truncate">{qa.title}</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      {qa.subject} · {qa.completedAt}
                    </p>
                  </div>
                  <span className="ml-3 shrink-0 font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    {qa.scorePercent}%
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-zinc-900/8 dark:border-white/10 pt-3 text-xs text-zinc-600 dark:text-zinc-300">
            Weekly peak day:{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">
              Saturday ({Math.max(...WEEKLY_PROGRESS_DATA.map((d) => d.hours))}h)
            </span>
            .
          </div>
        </LiquidGlassPanel>
      </div>

      {/* Weak Topic Detector & Personalized Revision Activities */}
      <LiquidGlassPanel className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-zinc-900 dark:text-white">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <span>Weak Topic Detector & Targeted Revision</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Analyzes quiz performance and spaced-repetition card ease factors to highlight topics needing reinforcement
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Subject Diagnostic Status
            </h3>
            {weakReport.weakSubjects.map((ws) => (
              <div
                key={ws.subject}
                className="flex items-center justify-between rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/65 dark:bg-white/6 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900 dark:text-white truncate">{ws.subject}</p>
                  <p className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {ws.attempts > 0 ? `${ws.avgScore}% avg quiz` : 'No quiz attempts yet'} ·{' '}
                    {ws.weakCards} learning cards
                  </p>
                </div>
                <span
                  className={`ml-3 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    ws.status === 'Needs Focus'
                      ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                      : ws.status === 'Developing'
                      ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {ws.status}
                </span>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Detected Weak Topics & 1-Click Actions
            </h3>
            {weakReport.weakTopics.length === 0 ? (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/8 p-4 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>No critical weak topics detected across your recent quizzes or flashcards.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {weakReport.weakTopics.map((wt, idx) => (
                  <div
                    key={`${wt.subject}-${wt.topic}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {wt.subject}
                        </span>
                        <span className="text-zinc-400">·</span>
                        <span className="font-medium text-zinc-900 dark:text-white truncate">
                          {wt.topic}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{wt.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleWeakTopicAction(wt.recommendedAction, wt.topic, wt.subject)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{wt.actionLabel}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </LiquidGlassPanel>

      {/* XP Level & Full Achievement Badges Collection */}
      <LiquidGlassPanel className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-900/8 dark:border-white/10 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Level {levelInfo.level} · {levelInfo.title}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {levelInfo.xp} total XP · {levelInfo.xpToNextLevel} XP to Level {levelInfo.level + 1} ·{' '}
              {unlockedAchievements.length}/{ACHIEVEMENT_CATALOG.length} badges unlocked ({badgeCompletionPct}%)
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter achievement badges"
            className="flex items-center gap-1 rounded-xl bg-zinc-900/5 dark:bg-white/8 p-1"
          >
            {(
              [
                ['all', `All (${ACHIEVEMENT_CATALOG.length})`],
                ['unlocked', `Unlocked (${unlockedAchievements.length})`],
                ['locked', `Locked (${ACHIEVEMENT_CATALOG.length - unlockedAchievements.length})`],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={badgeFilter === tabId}
                onClick={() => setBadgeFilter(tabId)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  badgeFilter === tabId
                    ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* XP Level Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
            <span>
              Level {levelInfo.level} Progress ({levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP)
            </span>
            <span>{levelInfo.progressPct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-700"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* Achievement Badges Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBadges.map((badge, index) => {
            const unlockRecord = unlockedMap.get(badge.id);
            const isUnlocked = Boolean(unlockRecord);
            const currentVal = getAchievementMetricValue(
              badge.id,
              gamificationStats,
              studyDates.length
            );
            const pct = isUnlocked
              ? 100
              : Math.min(100, Math.round((currentVal / badge.targetCount) * 100));

            return (
              <motion.div
                key={badge.id}
                initial={settings.reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: settings.reducedMotion ? 0 : index * 0.03 }}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                  isUnlocked
                    ? 'border-blue-500/30 bg-gradient-to-br from-white/90 to-blue-50/75 dark:from-white/12 dark:to-blue-950/35 shadow-sm'
                    : 'border-zinc-900/8 dark:border-white/10 bg-white/45 dark:bg-white/5 opacity-85'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isUnlocked
                        ? 'bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm'
                        : 'bg-zinc-900/8 dark:bg-white/10 text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <AchievementIconGlyph icon={badge.icon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {badge.title}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                        +{badge.xpBonus} XP
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {badge.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium">
                      {isUnlocked ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-300">
                            Unlocked {unlockRecord?.unlockedAt}
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                    <span>
                      {Math.min(currentVal, badge.targetCount)}/{badge.targetCount} {badge.unitLabel}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isUnlocked
                          ? 'bg-gradient-to-r from-blue-600 to-violet-600'
                          : 'bg-zinc-400 dark:bg-zinc-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </LiquidGlassPanel>
    </div>
  );
}
