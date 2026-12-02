import type {
  AchievementDefinition,
  AchievementId,
  AnalysisResult,
  DayScheduleConfig,
  ExamCountdown,
  ExamReadinessBreakdown,
  Flashcard,
  FocusSessionRecord,
  GamificationEventType,
  GamificationState,
  GamificationStats,
  QuizAttempt,
  QuizQuestion,
  ReviewRating,
  SmartNote,
  StudyTask,
  SubjectItem,
  TaskPriority,
  UnlockedAchievement,
  XpRewardNotification,
} from '../types/lumina';

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * SM-2 Spaced Repetition Scheduler
 */
export function calculateNextReview(
  card: Flashcard,
  rating: ReviewRating,
  todayIso: string
): Flashcard {
  const qualityMap: Record<ReviewRating, number> = {
    again: 1,
    hard: 3,
    medium: 4,
    good: 4,
    easy: 5,
  };
  const quality = qualityMap[rating];

  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor || 2.5;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    if (rating === 'hard') {
      intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
    } else if (rating === 'easy') {
      intervalDays = Math.max(2, Math.round(intervalDays * 1.3));
    }
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Number((easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2))
  );

  let difficultyLabel: Flashcard['difficultyLabel'] = 'Learning';
  if (repetitions === 0) {
    difficultyLabel = 'Learning';
  } else if (intervalDays >= 14 && easeFactor >= 2.2) {
    difficultyLabel = 'Mastered';
  } else if (repetitions >= 2) {
    difficultyLabel = 'Review';
  }

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    difficultyLabel,
    nextReviewDate: addDaysToIso(todayIso, intervalDays),
    lastReviewedAt: todayIso,
  };
}

export function getDueCards(cards: Flashcard[], todayIso: string): Flashcard[] {
  return cards.filter((c) => c.nextReviewDate <= todayIso);
}

export function getDeckStats(cards: Flashcard[], todayIso: string) {
  const total = cards.length;
  const due = getDueCards(cards, todayIso).length;
  const mastered = cards.filter((c) => c.difficultyLabel === 'Mastered').length;
  const retentionRate =
    total === 0 ? 0 : Math.round(((mastered + cards.filter((c) => c.repetitions >= 1).length * 0.5) / total) * 100);
  return {
    total,
    due,
    mastered,
    retentionRate: Math.min(100, retentionRate),
  };
}

export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ');
}

export function isQuestionAnswerCorrect(
  question: QuizQuestion,
  userAnswer: string
): boolean {
  const normUser = normalizeAnswer(userAnswer);
  const normCorrect = normalizeAnswer(question.correctAnswer);
  if (!normUser) return false;
  if (question.format === 'short_answer') {
    if (normUser === normCorrect) return true;
    const keywords = normCorrect.split(' ').filter((w) => w.length > 3);
    if (keywords.length === 0) return normUser.includes(normCorrect);
    const hits = keywords.filter((kw) => normUser.includes(kw)).length;
    return hits / keywords.length >= 0.6;
  }
  return normUser === normCorrect;
}

export function gradeQuizSubmission(
  questions: QuizQuestion[],
  answers: Record<string, string>
): {
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  results: Array<{ questionId: string; correct: boolean; userAnswer: string }>;
} {
  const results = questions.map((q) => {
    const userAnswer = answers[q.id] ?? '';
    return {
      questionId: q.id,
      correct: isQuestionAnswerCorrect(q, userAnswer),
      userAnswer,
    };
  });
  const correctCount = results.filter((r) => r.correct).length;
  const totalCount = questions.length;
  const scorePercent = totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * 100);
  return { correctCount, totalCount, scorePercent, results };
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

export function sortTasksByPriorityAndDeadline(tasks: StudyTask[]): StudyTask[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });
}

export function daysUntilDate(targetIso: string, todayIso: string): number {
  const [y1, m1, d1] = todayIso.split('-').map(Number);
  const [y2, m2, d2] = targetIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function calculateAverageQuizScore(attempts: QuizAttempt[]): number {
  if (attempts.length === 0) return 0;
  const sum = attempts.reduce((acc, item) => acc + item.scorePercent, 0);
  return Math.round(sum / attempts.length);
}

export function formatTimePreference(time24: string, clockFormat: '12h' | '24h'): string {
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  const hh = Number(parts[0]);
  const mm = parts[1];
  if (!Number.isFinite(hh)) return time24;
  if (clockFormat === '24h') {
    return `${String(hh).padStart(2, '0')}:${mm}`;
  }
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${period}`;
}

export function getZonedDateParts(timezone: string, date: Date = new Date()): {
  isoDate: string;
  hour: number;
  dayShort: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  time24: string;
} {
  const safeTz = timezone || 'UTC';
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    });
    const parts = formatter.formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hourRaw = Number(get('hour')) % 24;
    const minute = get('minute');
    const wd = get('weekday').slice(0, 3);
    const validDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayShort = (validDays.includes(wd) ? wd : 'Mon') as
      | 'Mon'
      | 'Tue'
      | 'Wed'
      | 'Thu'
      | 'Fri'
      | 'Sat'
      | 'Sun';
    return {
      isoDate: `${year}-${month}-${day}`,
      hour: hourRaw,
      dayShort,
      time24: `${String(hourRaw).padStart(2, '0')}:${minute}`,
    };
  } catch {
    return {
      isoDate: formatIsoDate(date),
      hour: date.getHours(),
      dayShort: 'Mon',
      time24: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    };
  }
}

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getDailyFocusMinutes(
  sessions: FocusSessionRecord[],
  todayIso: string
): number {
  return sessions
    .filter((s) => (s.completedAt || '').slice(0, 10) === todayIso)
    .reduce((sum, s) => sum + s.minutes, 0);
}

const SHORT_DAYS_UTC: Array<DayScheduleConfig['day']> = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
];

function getUtcDayShort(isoDate: string): DayScheduleConfig['day'] {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return SHORT_DAYS_UTC[dt.getUTCDay()] || 'Mon';
}

export function rescheduleUnfinishedTasks(
  tasks: StudyTask[],
  weeklySchedule: DayScheduleConfig[],
  todayIso: string
): { updatedTasks: StudyTask[]; movedCount: number } {
  const candidateSlots: Array<{ dueDate: string; day: DayScheduleConfig['day'] }> = [];
  for (let offset = 0; offset < 7; offset++) {
    const candidateDate = addDaysToIso(todayIso, offset);
    const dayShort = getUtcDayShort(candidateDate);
    const cfg = weeklySchedule.find((d) => d.day === dayShort);
    if (!cfg || cfg.isStudyDay) {
      candidateSlots.push({ dueDate: candidateDate, day: dayShort });
    }
  }
  if (candidateSlots.length === 0) {
    candidateSlots.push({ dueDate: todayIso, day: getUtcDayShort(todayIso) });
  }

  let movedCount = 0;
  let slotCursor = 0;
  const updatedTasks = tasks.map((task) => {
    if (task.completed || task.dueDate >= todayIso) {
      return task;
    }
    const target = candidateSlots[slotCursor % candidateSlots.length];
    slotCursor += 1;
    movedCount += 1;
    return {
      ...task,
      dueDate: target.dueDate,
      day: target.day,
    };
  });

  return { updatedTasks, movedCount };
}

export interface WeakSubjectSummary {
  subject: string;
  avgScore: number;
  attempts: number;
  weakCards: number;
  status: 'Needs Focus' | 'Developing' | 'Strong';
}

export interface WeakTopicRecommendation {
  topic: string;
  subject: string;
  severityCount: number;
  reason: string;
  recommendedAction: 'quiz' | 'flashcards' | 'tutor';
  actionLabel: string;
}

export function detectWeakTopics(
  quizAttempts: QuizAttempt[],
  flashcards: Flashcard[],
  subjects: SubjectItem[]
): {
  weakSubjects: WeakSubjectSummary[];
  weakTopics: WeakTopicRecommendation[];
} {
  const allSubjectNames = Array.from(
    new Set([
      ...subjects.map((s) => s.name),
      ...quizAttempts.map((q) => q.subject),
      ...flashcards.map((f) => f.subject),
    ])
  ).filter(Boolean);

  const weakSubjects: WeakSubjectSummary[] = allSubjectNames
    .map((subj) => {
      const subAttempts = quizAttempts.filter(
        (qa) => qa.subject.toLowerCase() === subj.toLowerCase()
      );
      const subCards = flashcards.filter(
        (fc) => fc.subject.toLowerCase() === subj.toLowerCase()
      );
      const avgScore =
        subAttempts.length > 0
          ? Math.round(subAttempts.reduce((acc, q) => acc + q.scorePercent, 0) / subAttempts.length)
          : 0;
      const weakCards = subCards.filter(
        (c) => c.difficultyLabel === 'Learning' || c.easeFactor < 2.35
      ).length;

      let status: WeakSubjectSummary['status'] = 'Strong';
      if ((subAttempts.length > 0 && avgScore < 75) || weakCards >= 2) {
        status = 'Needs Focus';
      } else if ((subAttempts.length > 0 && avgScore < 88) || weakCards >= 1) {
        status = 'Developing';
      }

      return {
        subject: subj,
        avgScore,
        attempts: subAttempts.length,
        weakCards,
        status,
      };
    })
    .sort((a, b) => {
      const rank = { 'Needs Focus': 0, Developing: 1, Strong: 2 };
      return rank[a.status] - rank[b.status] || a.avgScore - b.avgScore;
    });

  const topicMap = new Map<
    string,
    { topic: string; subject: string; count: number; source: 'quiz' | 'card' }
  >();

  for (const attempt of quizAttempts) {
    for (const wt of attempt.weakTopics || []) {
      const clean = wt.trim();
      if (!clean) continue;
      const key = `${attempt.subject.toLowerCase()}::${clean.toLowerCase()}`;
      const existing = topicMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        topicMap.set(key, {
          topic: clean,
          subject: attempt.subject,
          count: attempt.scorePercent < 80 ? 2 : 1,
          source: 'quiz',
        });
      }
    }
    for (const miss of attempt.missedQuestions || []) {
      const label = (miss.topic || miss.prompt.slice(0, 48)).trim();
      if (!label) continue;
      const key = `${attempt.subject.toLowerCase()}::${label.toLowerCase()}`;
      const existing = topicMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        topicMap.set(key, {
          topic: label,
          subject: attempt.subject,
          count: 1,
          source: 'quiz',
        });
      }
    }
  }

  for (const card of flashcards) {
    if (card.difficultyLabel === 'Learning' || card.easeFactor < 2.35) {
      const label = `${card.deck}: ${card.front.slice(0, 42)}`;
      const key = `${card.subject.toLowerCase()}::${card.deck.toLowerCase()}`;
      const existing = topicMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        topicMap.set(key, {
          topic: label,
          subject: card.subject,
          count: 1,
          source: 'card',
        });
      }
    }
  }

  const weakTopics: WeakTopicRecommendation[] = Array.from(topicMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => {
      if (entry.source === 'card') {
        return {
          topic: entry.topic,
          subject: entry.subject,
          severityCount: entry.count,
          reason: 'Low ease factor or repeated lapses during spaced recall.',
          recommendedAction: 'flashcards',
          actionLabel: 'Drill Flashcards',
        };
      }
      if (entry.count >= 2) {
        return {
          topic: entry.topic,
          subject: entry.subject,
          severityCount: entry.count,
          reason: `Missed across ${entry.count} quiz checks — strengthen first principles first.`,
          recommendedAction: 'tutor',
          actionLabel: 'Explain in AI Tutor',
        };
      }
      return {
        topic: entry.topic,
        subject: entry.subject,
        severityCount: entry.count,
        reason: 'Recent quiz gap detected — reinforce with targeted timed practice.',
        recommendedAction: 'quiz',
        actionLabel: 'Practice Quiz',
      };
    });

  return { weakSubjects, weakTopics };
}

const LEVEL_TITLES = [
  'Initiate Scholar',
  'Focus Apprentice',
  'Analytical Thinker',
  'Cognitive Researcher',
  'Lumina Fellow',
  'Grand Polymath',
];

export function getXpLevelInfo(xp: number): {
  xp: number;
  level: number;
  title: string;
  xpPerLevel: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpToNextLevel: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const xpPerLevel = 250;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelXp = safeXp % xpPerLevel;
  const xpToNextLevel = xpPerLevel - currentLevelXp;
  const progressPct = Math.round((currentLevelXp / xpPerLevel) * 100);
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return {
    xp: safeXp,
    level,
    title,
    xpPerLevel,
    currentLevelXp,
    nextLevelXp: xpPerLevel,
    xpToNextLevel,
    progressPct,
  };
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_steps',
    title: 'First Steps',
    description: 'Complete your first study task in your planner or dashboard.',
    xpBonus: 35,
    icon: 'footprints',
    targetCount: 1,
    unitLabel: 'tasks',
  },
  {
    id: 'focus_starter',
    title: 'Focus Starter',
    description: 'Complete your first timed focus session in the Focus Room.',
    xpBonus: 50,
    icon: 'timer',
    targetCount: 1,
    unitLabel: 'sessions',
  },
  {
    id: 'quiz_master',
    title: 'Quiz Master',
    description: 'Complete 10 practice quizzes across your study subjects.',
    xpBonus: 125,
    icon: 'trophy',
    targetCount: 10,
    unitLabel: 'quizzes',
  },
  {
    id: 'knowledge_seeker',
    title: 'Knowledge Seeker',
    description: 'Review 50 flashcards with spaced repetition recall.',
    xpBonus: 110,
    icon: 'layers',
    targetCount: 50,
    unitLabel: 'reviews',
  },
  {
    id: 'consistent_learner',
    title: 'Consistent Learner',
    description: 'Record meaningful study activity on 7 different days.',
    xpBonus: 120,
    icon: 'calendar',
    targetCount: 7,
    unitLabel: 'days',
  },
  {
    id: 'goal_crusher',
    title: 'Goal Crusher',
    description: 'Complete 25 study goals or scheduled tasks.',
    xpBonus: 150,
    icon: 'target',
    targetCount: 25,
    unitLabel: 'goals & tasks',
  },
  {
    id: 'perfect_score',
    title: 'Perfect Score',
    description: 'Achieve 100% accuracy on a Quiz Studio assessment.',
    xpBonus: 100,
    icon: 'crown',
    targetCount: 1,
    unitLabel: 'perfect quizzes',
  },
  {
    id: 'deep_scholar_120',
    title: 'Deep Focus Architect',
    description: 'Accumulate 120+ total minutes in Focus Room sessions.',
    xpBonus: 90,
    icon: 'flame',
    targetCount: 120,
    unitLabel: 'minutes',
  },
  {
    id: 'note_architect',
    title: 'Knowledge Synthesizer',
    description: 'Create and organize 4+ Lumina Smart Notes.',
    xpBonus: 60,
    icon: 'notes',
    targetCount: 4,
    unitLabel: 'notes',
  },
  {
    id: 'pdf_analyst',
    title: 'Deep Document Scholar',
    description: 'Analyze 2+ PDFs or study documents in Analyze AI.',
    xpBonus: 80,
    icon: 'document',
    targetCount: 2,
    unitLabel: 'documents',
  },
];

export function computeStudyStreaks(
  studyDates: string[],
  todayIso: string
): { currentStreak: number; longestStreak: number } {
  const cleanDates = Array.from(
    new Set(studyDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort();
  if (cleanDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < cleanDates.length; i++) {
    const diff = daysUntilDate(cleanDates[i], cleanDates[i - 1]);
    if (diff === 1) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const dateSet = new Set(cleanDates);
  const yesterdayIso = addDaysToIso(todayIso, -1);
  let anchor = dateSet.has(todayIso) ? todayIso : dateSet.has(yesterdayIso) ? yesterdayIso : null;

  let currentStreak = 0;
  while (anchor && dateSet.has(anchor)) {
    currentStreak += 1;
    anchor = addDaysToIso(anchor, -1);
  }

  return { currentStreak, longestStreak: Math.max(longestStreak, currentStreak) };
}

export function buildStudyCalendar(
  studyDates: string[],
  todayIso: string,
  days = 28
): Array<{ date: string; active: boolean; isToday: boolean; dayLabel: string }> {
  const activeSet = new Set(studyDates);
  const cells: Array<{ date: string; active: boolean; isToday: boolean; dayLabel: string }> = [];
  for (let offset = -(days - 1); offset <= 0; offset++) {
    const date = addDaysToIso(todayIso, offset);
    cells.push({
      date,
      active: activeSet.has(date),
      isToday: date === todayIso,
      dayLabel: date.slice(5),
    });
  }
  return cells;
}

export function getAchievementMetricValue(
  id: AchievementId,
  stats: GamificationStats,
  uniqueStudyDays: number
): number {
  switch (id) {
    case 'first_steps':
      return stats.tasksCompleted;
    case 'focus_starter':
      return stats.focusSessionsCompleted;
    case 'quiz_master':
      return stats.quizzesCompleted;
    case 'knowledge_seeker':
      return stats.flashcardsReviewed;
    case 'consistent_learner':
      return uniqueStudyDays;
    case 'goal_crusher':
      return stats.tasksCompleted + stats.dailyGoalsCompleted;
    case 'perfect_score':
      return stats.perfectQuizzes;
    case 'deep_scholar_120':
      return stats.totalFocusMinutes;
    case 'note_architect':
      return stats.notesCreated;
    case 'pdf_analyst':
      return stats.analysesCompleted;
  }
}

export function evaluateAchievementsFromStats(params: {
  stats: GamificationStats;
  uniqueStudyDays: number;
  existing: UnlockedAchievement[];
  todayIso: string;
}): {
  unlocked: UnlockedAchievement[];
  newlyUnlocked: AchievementDefinition[];
  bonusXpEarned: number;
} {
  const existingMap = new Map(params.existing.map((a) => [a.id, a]));
  const unlocked: UnlockedAchievement[] = [...params.existing];
  const newlyUnlocked: AchievementDefinition[] = [];
  let bonusXpEarned = 0;

  for (const def of ACHIEVEMENT_CATALOG) {
    const val = getAchievementMetricValue(def.id, params.stats, params.uniqueStudyDays);
    if (val >= def.targetCount && !existingMap.has(def.id)) {
      unlocked.push({ id: def.id, unlockedAt: params.todayIso });
      newlyUnlocked.push(def);
      bonusXpEarned += def.xpBonus;
    }
  }

  return { unlocked, newlyUnlocked, bonusXpEarned };
}

export function evaluateAchievements(params: {
  focusSessions: FocusSessionRecord[];
  streakDays: number;
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  tasks: StudyTask[];
  notes: SmartNote[];
  analyses: AnalysisResult[];
  existing: UnlockedAchievement[];
  todayIso: string;
}): {
  unlocked: UnlockedAchievement[];
  newlyUnlockedIds: AchievementId[];
  bonusXpEarned: number;
} {
  const stats: GamificationStats = {
    tasksCompleted: params.tasks.filter((t) => t.completed).length,
    focusSessionsCompleted: params.focusSessions.length,
    totalFocusMinutes: params.focusSessions.reduce((acc, s) => acc + s.minutes, 0),
    quizzesCompleted: params.quizAttempts.length,
    perfectQuizzes: params.quizAttempts.filter((q) => q.scorePercent >= 100).length,
    flashcardsReviewed: params.flashcards.reduce((acc, c) => acc + Math.max(0, c.repetitions), 0),
    dailyGoalsCompleted: 0,
    notesCreated: params.notes.length,
    analysesCompleted: params.analyses.length,
  };
  const res = evaluateAchievementsFromStats({
    stats,
    uniqueStudyDays: params.streakDays,
    existing: params.existing,
    todayIso: params.todayIso,
  });
  return {
    unlocked: res.unlocked,
    newlyUnlockedIds: res.newlyUnlocked.map((b) => b.id),
    bonusXpEarned: res.bonusXpEarned,
  };
}

export function applyGamificationEvent(
  current: GamificationState,
  event: {
    type: GamificationEventType;
    entityId: string;
    localDate: string;
    minutes?: number;
    scorePercent?: number;
    todayFocusMinutes?: number;
    dailyGoalMinutes?: number;
  }
): {
  nextState: GamificationState;
  notification: XpRewardNotification | null;
  duplicate: boolean;
} {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(event.localDate)
    ? event.localDate
    : formatIsoDate(new Date());

  const eventKeyMap: Record<GamificationEventType, string> = {
    task_complete: `task:${event.entityId}`,
    focus_session: `focus:${event.entityId}`,
    quiz_complete: `quiz:${event.entityId}`,
    flashcard_review: `fc:${event.entityId}`,
    daily_goal_complete: `daily_goal:${safeDate}`,
    note_create: `note:${event.entityId}`,
    analysis_complete: `analysis:${event.entityId}`,
    podcast_create: `podcast:${event.entityId}`,
  };

  const eventKey = eventKeyMap[event.type];
  if (current.awardedEventKeys.includes(eventKey)) {
    return { nextState: current, notification: null, duplicate: true };
  }

  let baseXp = 0;
  let reason = 'Study Progress';
  const nextStats: GamificationStats = { ...current.stats };

  switch (event.type) {
    case 'task_complete':
      baseXp = 15;
      reason = 'Study Task Completed';
      nextStats.tasksCompleted += 1;
      break;
    case 'focus_session':
      baseXp = 25;
      reason = 'Focus Session Completed';
      nextStats.focusSessionsCompleted += 1;
      nextStats.totalFocusMinutes += Math.max(1, Math.min(240, Math.round(event.minutes ?? 25)));
      break;
    case 'quiz_complete': {
      const score = Math.max(0, Math.min(100, Math.round(event.scorePercent ?? 0)));
      baseXp = score === 100 ? 60 : score >= 80 ? 45 : 30;
      reason = score === 100 ? 'Perfect Quiz Completed' : 'Quiz Completed';
      nextStats.quizzesCompleted += 1;
      if (score === 100) nextStats.perfectQuizzes += 1;
      break;
    }
    case 'flashcard_review':
      baseXp = 5;
      reason = 'Flashcard Reviewed';
      nextStats.flashcardsReviewed += 1;
      break;
    case 'daily_goal_complete':
      baseXp = 40;
      reason = 'Daily Study Goal Reached';
      nextStats.dailyGoalsCompleted += 1;
      break;
    case 'note_create':
      baseXp = 10;
      reason = 'Smart Note Created';
      nextStats.notesCreated += 1;
      break;
    case 'analysis_complete':
      baseXp = 20;
      reason = 'Document Analyzed';
      nextStats.analysesCompleted += 1;
      break;
    case 'podcast_create':
      baseXp = 15;
      reason = 'Podcast Episode Created';
      break;
  }

  const nextAwardedKeys = [...current.awardedEventKeys, eventKey];

  // Auto-check daily study goal completion inside focus_session or explicit check
  let dailyGoalCompletedNow = event.type === 'daily_goal_complete';
  const dailyGoalKey = `daily_goal:${safeDate}`;
  if (
    event.type !== 'daily_goal_complete' &&
    typeof event.todayFocusMinutes === 'number' &&
    typeof event.dailyGoalMinutes === 'number' &&
    event.dailyGoalMinutes > 0 &&
    event.todayFocusMinutes >= event.dailyGoalMinutes &&
    !nextAwardedKeys.includes(dailyGoalKey)
  ) {
    nextAwardedKeys.push(dailyGoalKey);
    baseXp += 40;
    nextStats.dailyGoalsCompleted += 1;
    dailyGoalCompletedNow = true;
  }

  // Record study date and check streak milestone consistency bonus
  const nextStudyDates = current.studyDates.includes(safeDate)
    ? current.studyDates
    : [...current.studyDates, safeDate].sort();
  const streakInfo = computeStudyStreaks(nextStudyDates, safeDate);
  const longestStreak = Math.max(current.longestStreak, streakInfo.longestStreak);

  // First activity of a new day adds +10 consistency XP (deduplicated by streak_day:date)
  const dailyHabitKey = `habit_day:${safeDate}`;
  if (!nextAwardedKeys.includes(dailyHabitKey)) {
    nextAwardedKeys.push(dailyHabitKey);
    baseXp += 10;
  }

  const achResult = evaluateAchievementsFromStats({
    stats: nextStats,
    uniqueStudyDays: nextStudyDates.length,
    existing: current.unlockedAchievements,
    todayIso: safeDate,
  });

  const totalDelta = baseXp + achResult.bonusXpEarned;
  const prevLv = getXpLevelInfo(current.xp);
  const nextXp = current.xp + totalDelta;
  const nextLv = getXpLevelInfo(nextXp);

  const nextState: GamificationState = {
    xp: nextXp,
    currentStreak: streakInfo.currentStreak,
    longestStreak,
    studyDates: nextStudyDates,
    unlockedAchievements: achResult.unlocked,
    awardedEventKeys: nextAwardedKeys.slice(-500),
    stats: nextStats,
  };

  const notification: XpRewardNotification = {
    id: `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    xpDelta: totalDelta,
    reason,
    leveledUp:
      nextLv.level > prevLv.level
        ? { fromLevel: prevLv.level, toLevel: nextLv.level, title: nextLv.title }
        : undefined,
    unlockedAchievements: achResult.newlyUnlocked,
    dailyGoalCompleted: dailyGoalCompletedNow,
  };

  return { nextState, notification, duplicate: false };
}

export function computeExamReadiness(
  exam: ExamCountdown,
  subjects: SubjectItem[],
  quizAttempts: QuizAttempt[],
  flashcards: Flashcard[],
  focusSessions: FocusSessionRecord[],
  todayIso: string
): ExamReadinessBreakdown {
  const subjLower = exam.subject.toLowerCase();
  const matchedSubj = subjects.find((s) => s.name.toLowerCase() === subjLower);
  const totalChapters = matchedSubj?.chapters.length || 0;
  const doneChapters = matchedSubj?.chapters.filter((c) => c.completed).length || 0;
  const chapterCompletionScore =
    totalChapters > 0 ? Math.round((doneChapters / totalChapters) * 100) : exam.readinessPercent;

  const subjAttempts = quizAttempts.filter((qa) => qa.subject.toLowerCase() === subjLower);
  const quizAccuracyScore =
    subjAttempts.length > 0
      ? Math.round(subjAttempts.reduce((acc, q) => acc + q.scorePercent, 0) / subjAttempts.length)
      : exam.readinessPercent;

  const subjCards = flashcards.filter((c) => c.subject.toLowerCase() === subjLower);
  const flashcardRetentionScore =
    subjCards.length > 0 ? getDeckStats(subjCards, todayIso).retentionRate : exam.readinessPercent;

  const focusMinutes = focusSessions
    .filter((f) => f.subject.toLowerCase() === subjLower)
    .reduce((sum, f) => sum + f.minutes, 0);
  const targetMinutes = Math.max(60, (exam.revisionTargetHours || 8) * 60);
  const focusBalanceScore = Math.min(100, Math.round((focusMinutes / targetMinutes) * 100));

  const overallScore = Math.round(
    quizAccuracyScore * 0.35 +
      chapterCompletionScore * 0.3 +
      flashcardRetentionScore * 0.2 +
      focusBalanceScore * 0.15
  );

  const daysLeft = daysUntilDate(exam.examDate, todayIso);
  const statusLabel: ExamReadinessBreakdown['statusLabel'] =
    overallScore >= 80 ? 'Exam Ready' : overallScore >= 58 ? 'On Track' : 'Needs Sprint';

  return {
    examId: exam.id,
    title: exam.title,
    subject: exam.subject,
    daysLeft,
    overallScore,
    quizAccuracyScore,
    chapterCompletionScore,
    flashcardRetentionScore,
    focusBalanceScore,
    statusLabel,
  };
}

export function deriveDailyAiInsight(params: {
  studentName: string;
  todayIso: string;
  dailyFocusMinutes: number;
  dailyGoalMinutes: number;
  dueCardsCount: number;
  exams: ExamCountdown[];
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  subjects: SubjectItem[];
  focusSessions: FocusSessionRecord[];
}): {
  headline: string;
  summary: string;
  recommendedActionLabel: string;
  recommendedTargetPage: 'ai-studio' | 'flashcards' | 'focus' | 'quiz';
} {
  const upcomingExams = [...params.exams]
    .map((ex) => ({
      exam: ex,
      breakdown: computeExamReadiness(
        ex,
        params.subjects,
        params.quizAttempts,
        params.flashcards,
        params.focusSessions,
        params.todayIso
      ),
    }))
    .filter((x) => x.breakdown.daysLeft >= 0)
    .sort((a, b) => a.breakdown.daysLeft - b.breakdown.daysLeft);

  const weakInfo = detectWeakTopics(params.quizAttempts, params.flashcards, params.subjects);
  const topWeakTopic = weakInfo.weakTopics[0];
  const firstName = params.studentName.trim().split(/\s+/)[0] || 'Scholar';

  if (upcomingExams[0] && upcomingExams[0].breakdown.daysLeft <= 10) {
    const { exam, breakdown } = upcomingExams[0];
    return {
      headline: `${exam.title} in ${breakdown.daysLeft}d (${breakdown.overallScore}% readiness)`,
      summary: `${firstName}, your ${exam.subject} readiness blends ${breakdown.quizAccuracyScore}% quiz accuracy and ${breakdown.chapterCompletionScore}% chapter completion. ${
        topWeakTopic ? `Prioritize "${topWeakTopic.topic}" in AI Studio before your next timed check.` : 'Run a short active-recall sprint today.'
      }`,
      recommendedActionLabel: 'Launch Revision Coach',
      recommendedTargetPage: 'ai-studio',
    };
  }

  if (params.dueCardsCount >= 5) {
    return {
      headline: `${params.dueCardsCount} spaced-repetition cards ready for memory reinforcement`,
      summary: `Clearing your due flashcards today keeps long-term retention high without adding extra study hours later this week.`,
      recommendedActionLabel: 'Review Due Cards',
      recommendedTargetPage: 'flashcards',
    };
  }

  if (topWeakTopic) {
    return {
      headline: `Targeted focus opportunity: ${topWeakTopic.topic}`,
      summary: `${topWeakTopic.subject} shows a small recall gap (${topWeakTopic.reason}). A 10-minute AI Doubt Solver breakdown can lock in the intuition.`,
      recommendedActionLabel: 'Clarify in AI Studio',
      recommendedTargetPage: 'ai-studio',
    };
  }

  const remainingMins = Math.max(0, params.dailyGoalMinutes - params.dailyFocusMinutes);
  return {
    headline:
      remainingMins === 0
        ? `Daily focus goal achieved (${params.dailyFocusMinutes}m logged)`
        : `${remainingMins}m remaining toward your ${params.dailyGoalMinutes}m daily focus target`,
    summary: `Steady momentum builds retention. Lock in one uninterrupted Focus Room block or synthesize a smart note from today's reading.`,
    recommendedActionLabel: remainingMins === 0 ? 'Explore AI Studio' : 'Start Focus Block',
    recommendedTargetPage: remainingMins === 0 ? 'ai-studio' : 'focus',
  };
}

