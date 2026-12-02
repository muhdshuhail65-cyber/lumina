import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToIso,
  applyGamificationEvent,
  buildStudyCalendar,
  calculateAverageQuizScore,
  calculateNextReview,
  computeStudyStreaks,
  daysUntilDate,
  detectWeakTopics,
  evaluateAchievements,
  formatTimePreference,
  getDailyFocusMinutes,
  getDeckStats,
  getDueCards,
  getGreetingForHour,
  getXpLevelInfo,
  getZonedDateParts,
  gradeQuizSubmission,
  rescheduleUnfinishedTasks,
  sortTasksByPriorityAndDeadline,
} from './studyEngine';
import type {
  DayScheduleConfig,
  Flashcard,
  GamificationState,
  QuizAttempt,
  QuizQuestion,
  StudyTask,
  SubjectItem,
} from '../types/lumina';

test('SM-2 spaced repetition schedules intervals accurately for Again, Medium, Good, and Easy', () => {
  const baseCard: Flashcard = {
    id: 'c1',
    subject: 'Physics',
    deck: 'Quantum',
    front: 'What is Planck’s constant?',
    back: '6.626 × 10^-34 J·s',
    difficultyLabel: 'New',
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: '2026-11-30',
  };

  const firstGood = calculateNextReview(baseCard, 'good', '2026-11-30');
  assert.equal(firstGood.repetitions, 1);
  assert.equal(firstGood.intervalDays, 1);
  assert.equal(firstGood.nextReviewDate, '2026-12-01');

  const secondMedium = calculateNextReview(firstGood, 'medium', '2026-12-01');
  assert.equal(secondMedium.repetitions, 2);
  assert.equal(secondMedium.intervalDays, 6);
  assert.equal(secondMedium.difficultyLabel, 'Review');

  const thirdEasy = calculateNextReview(secondMedium, 'easy', '2026-12-07');
  assert.equal(thirdEasy.repetitions, 3);
  assert.ok(thirdEasy.intervalDays >= 15);
  assert.equal(thirdEasy.difficultyLabel, 'Mastered');

  const lapsed = calculateNextReview(thirdEasy, 'again', '2026-12-22');
  assert.equal(lapsed.repetitions, 0);
  assert.equal(lapsed.intervalDays, 1);
  assert.equal(lapsed.difficultyLabel, 'Learning');
});

test('getDueCards and getDeckStats compute due count and mastery', () => {
  const cards: Flashcard[] = [
    {
      id: '1',
      subject: 'Math',
      deck: 'Linear Algebra',
      front: 'Eigenvalue equation',
      back: 'Av = λv',
      difficultyLabel: 'Mastered',
      repetitions: 4,
      intervalDays: 18,
      easeFactor: 2.6,
      nextReviewDate: '2026-12-10',
    },
    {
      id: '2',
      subject: 'Math',
      deck: 'Linear Algebra',
      front: 'Determinant of identity',
      back: '1',
      difficultyLabel: 'Learning',
      repetitions: 1,
      intervalDays: 1,
      easeFactor: 2.3,
      nextReviewDate: '2026-11-30',
    },
  ];

  const due = getDueCards(cards, '2026-11-30');
  assert.equal(due.length, 1);
  assert.equal(due[0].id, '2');

  const stats = getDeckStats(cards, '2026-11-30');
  assert.equal(stats.total, 2);
  assert.equal(stats.due, 1);
  assert.equal(stats.mastered, 1);
});

test('gradeQuizSubmission evaluates MCQ, True/False, Fill-in-Blank, and Short Answer', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      format: 'mcq',
      prompt: 'Unit of energy?',
      options: ['Joule', 'Watt', 'Newton', 'Tesla'],
      correctAnswer: 'Joule',
      explanation: 'Energy is measured in Joules.',
    },
    {
      id: 'q2',
      format: 'true_false',
      prompt: 'Photons have rest mass.',
      options: ['True', 'False'],
      correctAnswer: 'False',
      explanation: 'Photons are massless.',
    },
    {
      id: 'q3',
      format: 'fill_blank',
      prompt: 'DNA replication is _____-conservative.',
      correctAnswer: 'semi',
      explanation: 'Each daughter duplex keeps one parent strand.',
    },
    {
      id: 'q4',
      format: 'short_answer',
      prompt: 'Explain action potential depolarization.',
      correctAnswer: 'Voltage-gated sodium channels open causing rapid influx',
      explanation: 'Sodium influx depolarizes the membrane.',
    },
  ];

  const graded = gradeQuizSubmission(questions, {
    q1: 'Joule',
    q2: 'False',
    q3: 'Semi!',
    q4: 'Sodium channels open and rapid influx happens',
  });

  assert.equal(graded.correctCount, 4);
  assert.equal(graded.totalCount, 4);
  assert.equal(graded.scorePercent, 100);
});

test('sortTasksByPriorityAndDeadline orders incomplete tasks by due date then priority', () => {
  const tasks: StudyTask[] = [
    {
      id: 't1',
      title: 'Done task',
      subject: 'Physics',
      day: 'Mon',
      timeSlot: '09:00',
      dueDate: '2026-11-29',
      durationMinutes: 30,
      priority: 'High',
      completed: true,
      kind: 'Study',
    },
    {
      id: 't2',
      title: 'Low later',
      subject: 'History',
      day: 'Wed',
      timeSlot: '14:00',
      dueDate: '2026-12-02',
      durationMinutes: 45,
      priority: 'Low',
      completed: false,
      kind: 'Assignment',
    },
    {
      id: 't3',
      title: 'High sooner',
      subject: 'Neuroscience',
      day: 'Tue',
      timeSlot: '10:00',
      dueDate: '2026-12-01',
      durationMinutes: 60,
      priority: 'High',
      completed: false,
      kind: 'Revision',
    },
  ];

  const sorted = sortTasksByPriorityAndDeadline(tasks);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t3', 't2', 't1']
  );
  assert.equal(daysUntilDate('2026-12-05', '2026-11-30'), 5);
  assert.equal(addDaysToIso('2026-11-30', 2), '2026-12-02');
});

test('calculateAverageQuizScore averages attempt percentages', () => {
  const attempts: QuizAttempt[] = [
    {
      id: 'a1',
      title: 'Quiz 1',
      subject: 'Physics',
      difficulty: 'Intermediate',
      scorePercent: 80,
      correctCount: 4,
      totalCount: 5,
      durationSeconds: 120,
      completedAt: '2026-11-29',
      weakTopics: [],
    },
    {
      id: 'a2',
      title: 'Quiz 2',
      subject: 'Physics',
      difficulty: 'Advanced',
      scorePercent: 90,
      correctCount: 9,
      totalCount: 10,
      durationSeconds: 240,
      completedAt: '2026-11-30',
      weakTopics: [],
    },
  ];
  assert.equal(calculateAverageQuizScore(attempts), 85);
});

test('formatTimePreference, getZonedDateParts, and getGreetingForHour handle 12h/24h clocks and timezones', () => {
  assert.equal(formatTimePreference('00:05', '12h'), '12:05 AM');
  assert.equal(formatTimePreference('09:30', '12h'), '9:30 AM');
  assert.equal(formatTimePreference('12:00', '12h'), '12:00 PM');
  assert.equal(formatTimePreference('16:45', '12h'), '4:45 PM');
  assert.equal(formatTimePreference('16:45', '24h'), '16:45');
  assert.equal(formatTimePreference('9:30', '24h'), '09:30');

  assert.equal(getGreetingForHour(8), 'Good morning');
  assert.equal(getGreetingForHour(14), 'Good afternoon');
  assert.equal(getGreetingForHour(20), 'Good evening');

  const fixedDate = new Date('2026-12-01T15:30:00Z');
  const ny = getZonedDateParts('America/New_York', fixedDate);
  assert.equal(ny.isoDate, '2026-12-01');
  assert.equal(ny.hour, 10);
  assert.equal(ny.dayShort, 'Tue');
  assert.equal(ny.time24, '10:30');

  const tokyo = getZonedDateParts('Asia/Tokyo', fixedDate);
  assert.equal(tokyo.isoDate, '2026-12-02');
  assert.equal(tokyo.hour, 0);
  assert.equal(tokyo.dayShort, 'Wed');
});

test('getDailyFocusMinutes, rescheduleUnfinishedTasks, detectWeakTopics, and XP progression work reliably', () => {
  const dailyMins = getDailyFocusMinutes(
    [
      { id: 'f1', subject: 'Physics', taskLabel: 'Ch 1', minutes: 25, completedAt: '2026-12-01T08:00:00Z', soundscape: 'Rain' },
      { id: 'f2', subject: 'Math', taskLabel: 'Ch 2', minutes: 30, completedAt: '2026-12-01T10:00:00Z', soundscape: 'Silent' },
      { id: 'f3', subject: 'Math', taskLabel: 'Old', minutes: 45, completedAt: '2026-11-30T10:00:00Z', soundscape: 'Silent' },
    ],
    '2026-12-01'
  );
  assert.equal(dailyMins, 55);

  const schedule: DayScheduleConfig[] = [
    { day: 'Tue', isStudyDay: true, targetHours: 3, sessions: [] },
    { day: 'Wed', isStudyDay: false, targetHours: 0, sessions: [] },
    { day: 'Thu', isStudyDay: true, targetHours: 3, sessions: [] },
  ];
  const tasks: StudyTask[] = [
    { id: 't1', title: 'Overdue Task', subject: 'Physics', day: 'Mon', timeSlot: '09:00', dueDate: '2026-11-30', durationMinutes: 30, priority: 'High', completed: false, kind: 'Study' },
    { id: 't2', title: 'Done Overdue', subject: 'Physics', day: 'Mon', timeSlot: '10:00', dueDate: '2026-11-29', durationMinutes: 30, priority: 'Medium', completed: true, kind: 'Revision' },
  ];
  const resched = rescheduleUnfinishedTasks(tasks, schedule, '2026-12-01');
  assert.equal(resched.movedCount, 1);
  assert.equal(resched.updatedTasks[0].dueDate, '2026-12-01');
  assert.equal(resched.updatedTasks[1].dueDate, '2026-11-29');

  const subjects: SubjectItem[] = [
    { id: 's1', name: 'Physics', icon: 'atom', color: '#2563EB', priority: 'High', weeklyGoalMinutes: 300, chapters: [] },
  ];
  const detected = detectWeakTopics(
    [
      {
        id: 'qa1',
        title: 'Wave Check',
        subject: 'Physics',
        difficulty: 'Intermediate',
        scorePercent: 60,
        correctCount: 3,
        totalCount: 5,
        durationSeconds: 120,
        completedAt: '2026-12-01',
        weakTopics: ['Harmonic Oscillator'],
      },
    ],
    [],
    subjects
  );
  assert.equal(detected.weakSubjects[0].status, 'Needs Focus');
  assert.equal(detected.weakTopics[0].topic, 'Harmonic Oscillator');

  const lv = getXpLevelInfo(550);
  assert.equal(lv.level, 3);
  assert.equal(lv.currentLevelXp, 50);
  assert.equal(lv.xpToNextLevel, 200);

  const ach = evaluateAchievements({
    focusSessions: [{ id: '1', subject: 'Physics', taskLabel: 'T', minutes: 25, completedAt: '2026-12-01', soundscape: 'Rain' }],
    streakDays: 8,
    quizAttempts: [{ id: 'q1', title: 'Q', subject: 'Physics', difficulty: 'Intermediate', scorePercent: 100, correctCount: 10, totalCount: 10, durationSeconds: 100, completedAt: '2026-12-01', weakTopics: [] }],
    flashcards: [],
    tasks: [],
    notes: [],
    analyses: [],
    existing: [],
    todayIso: '2026-12-01',
  });
  assert.ok(ach.newlyUnlockedIds.includes('focus_starter'));
  assert.ok(ach.newlyUnlockedIds.includes('consistent_learner'));
  assert.ok(ach.newlyUnlockedIds.includes('perfect_score'));

  const streaks = computeStudyStreaks(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'], '2026-12-01');
  assert.equal(streaks.currentStreak, 4);
  assert.equal(streaks.longestStreak, 4);

  const cal = buildStudyCalendar(['2026-11-30', '2026-12-01'], '2026-12-01', 7);
  assert.equal(cal.length, 7);
  assert.equal(cal[cal.length - 1].active, true);
  assert.equal(cal[cal.length - 1].isToday, true);

  const initialGamification: GamificationState = {
    xp: 220,
    currentStreak: 1,
    longestStreak: 1,
    studyDates: ['2026-11-30'],
    unlockedAchievements: [],
    awardedEventKeys: [],
    stats: {
      tasksCompleted: 0,
      focusSessionsCompleted: 0,
      totalFocusMinutes: 0,
      quizzesCompleted: 0,
      perfectQuizzes: 0,
      flashcardsReviewed: 0,
      dailyGoalsCompleted: 0,
      notesCreated: 0,
      analysesCompleted: 0,
    },
  };

  const firstTask = applyGamificationEvent(initialGamification, {
    type: 'task_complete',
    entityId: 'task-99',
    localDate: '2026-12-01',
  });
  assert.equal(firstTask.duplicate, false);
  assert.ok(firstTask.nextState.xp > 250);
  assert.equal(firstTask.notification?.leveledUp?.toLevel, 2);
  assert.ok(firstTask.notification?.unlockedAchievements.some((b) => b.id === 'first_steps'));

  // Re-triggering the exact same task ID must not award duplicate XP
  const duplicateTask = applyGamificationEvent(firstTask.nextState, {
    type: 'task_complete',
    entityId: 'task-99',
    localDate: '2026-12-01',
  });
  assert.equal(duplicateTask.duplicate, true);
  assert.equal(duplicateTask.nextState.xp, firstTask.nextState.xp);
});

