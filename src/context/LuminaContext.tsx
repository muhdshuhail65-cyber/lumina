import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdaptiveRecommendation,
  AiProviderStatus,
  AiStudioToolId,
  AnalysisResult,
  AuthView,
  DayScheduleConfig,
  ExamCountdown,
  Flashcard,
  FocusSessionRecord,
  GamificationEventType,
  GamificationState,
  GamificationStats,
  LibraryItem,
  MainHubId,
  MyLearningTabId,
  PageId,
  PodcastEpisode,
  QuizAttempt,
  QuizQuestion,
  ReviewRating,
  SavedTutorSession,
  SmartNote,
  StudyTask,
  SubjectChapter,
  SubjectItem,
  TutorDifficulty,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
  XpRewardNotification,
} from '../types/lumina';
import {
  buildInitialGamification,
  INITIAL_ACHIEVEMENTS,
  INITIAL_ADAPTIVE_RECOMMENDATIONS,
  INITIAL_ANALYSIS,
  INITIAL_EXAMS,
  INITIAL_FLASHCARDS,
  INITIAL_FOCUS_SESSIONS,
  INITIAL_LIBRARY,
  INITIAL_NOTES,
  INITIAL_PODCASTS,
  INITIAL_QUIZ_ATTEMPTS,
  INITIAL_QUIZ_QUESTIONS,
  INITIAL_SETTINGS,
  INITIAL_SUBJECTS,
  INITIAL_TASKS,
  INITIAL_TUTOR_SESSIONS,
  INITIAL_XP,
} from '../data/seedData';
import { apiRequest, setAuthBearerToken } from '../utils/apiClient';
import {
  applyGamificationEvent,
  calculateNextReview,
  getDailyFocusMinutes,
  getZonedDateParts,
  rescheduleUnfinishedTasks,
} from '../utils/studyEngine';

interface PersistedState {
  settings: UserSettings;
  subjects: SubjectItem[];
  analyses: AnalysisResult[];
  activeAnalysisId: string;
  notes: SmartNote[];
  flashcards: Flashcard[];
  quizQuestions: QuizQuestion[];
  quizSubject: string;
  quizTitle: string;
  quizAttempts: QuizAttempt[];
  tasks: StudyTask[];
  exams: ExamCountdown[];
  focusSessions: FocusSessionRecord[];
  podcasts: PodcastEpisode[];
  library: LibraryItem[];
  streakDays: number;
  xp: number;
  unlockedAchievements: UnlockedAchievement[];
  tutorSessions: SavedTutorSession[];
  recommendations: AdaptiveRecommendation[];
}

function getDefaultState(overrides?: Partial<UserSettings>): PersistedState {
  const detectedTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';

  return {
    settings: {
      ...INITIAL_SETTINGS,
      timezone: detectedTz,
      ...overrides,
    },
    subjects: INITIAL_SUBJECTS,
    analyses: [INITIAL_ANALYSIS],
    activeAnalysisId: INITIAL_ANALYSIS.id,
    notes: INITIAL_NOTES,
    flashcards: INITIAL_FLASHCARDS,
    quizQuestions: INITIAL_QUIZ_QUESTIONS,
    quizSubject: 'Quantum Physics & Neuroscience',
    quizTitle: 'Interdisciplinary Mastery Check',
    quizAttempts: INITIAL_QUIZ_ATTEMPTS,
    tasks: INITIAL_TASKS,
    exams: INITIAL_EXAMS,
    focusSessions: INITIAL_FOCUS_SESSIONS,
    podcasts: INITIAL_PODCASTS,
    library: INITIAL_LIBRARY,
    streakDays: 14,
    xp: INITIAL_XP,
    unlockedAchievements: INITIAL_ACHIEVEMENTS,
    tutorSessions: INITIAL_TUTOR_SESSIONS,
    recommendations: INITIAL_ADAPTIVE_RECOMMENDATIONS,
  };
}

function mergeWorkspaceState(
  raw: Record<string, unknown> | null | undefined,
  user: UserProfile
): PersistedState {
  const defaults = getDefaultState({
    studentName: user.fullName,
    academicLevel: user.academicLevel,
    defaultLanguage: user.preferredLanguage,
  });
  if (!raw || typeof raw !== 'object') return defaults;
  const parsed = raw as Partial<PersistedState>;
  return {
    ...defaults,
    ...parsed,
    settings: {
      ...defaults.settings,
      ...(parsed.settings || {}),
      studentName: user.fullName,
      academicLevel: user.academicLevel,
      defaultLanguage: user.preferredLanguage,
      notifications: {
        ...defaults.settings.notifications,
        ...(parsed.settings?.notifications || {}),
      },
      learningPreferences: {
        ...defaults.settings.learningPreferences,
        ...(parsed.settings?.learningPreferences || {}),
      },
      weeklySchedule:
        Array.isArray(parsed.settings?.weeklySchedule) && parsed.settings.weeklySchedule.length === 7
          ? parsed.settings.weeklySchedule
          : defaults.settings.weeklySchedule,
    },
    subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0 ? parsed.subjects : defaults.subjects,
    xp: typeof parsed.xp === 'number' ? parsed.xp : defaults.xp,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements
      : defaults.unlockedAchievements,
    tutorSessions: Array.isArray(parsed.tutorSessions)
      ? parsed.tutorSessions
      : defaults.tutorSessions,
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations
      : defaults.recommendations,
  };
}

interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  preferredLanguage: string;
  avatarDataUri?: string | null;
  rememberSession: boolean;
}

interface LoginPayload {
  email: string;
  password: string;
  rememberSession: boolean;
}

interface LuminaContextValue extends PersistedState {
  // Auth state
  authLoading: boolean;
  user: UserProfile | null;
  isGuest: boolean;
  authView: AuthView;
  setAuthView: (view: AuthView) => void;
  googleAuthEnabled: boolean;
  pendingVerificationCodePreview: string | null;
  pendingResetTokenPreview: string | null;
  signUp: (payload: SignUpPayload) => Promise<void>;
  login: (payload: LoginPayload) => Promise<void>;
  enterGuestMode: (preferredLanguage?: string) => Promise<void>;
  exitGuestToSignUp: () => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string | null>;
  resetPassword: (token: string, password: string, confirmPassword: string) => Promise<void>;
  verifyEmail: (token: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateProfile: (patch: {
    fullName?: string;
    bio?: string;
    academicLevel?: string;
    preferredLanguage?: string;
    newEmail?: string;
    currentPassword?: string;
  }) => Promise<{ emailVerificationPreview?: string }>;
  uploadAvatar: (avatarDataUri: string) => Promise<void>;
  removeAvatar: () => Promise<void>;

  // Navigation & time
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  activeHub: MainHubId;
  setActiveHub: (hub: MainHubId) => void;
  aiStudioTool: AiStudioToolId;
  setAiStudioTool: (tool: AiStudioToolId) => void;
  openAiStudioTool: (tool: AiStudioToolId) => void;
  myLearningTab: MyLearningTabId;
  setMyLearningTab: (tab: MyLearningTabId) => void;
  openMyLearningTab: (tab: MyLearningTabId) => void;
  smartSearchOpen: boolean;
  setSmartSearchOpen: (open: boolean) => void;
  todayIso: string;
  zonedHour: number;
  zonedDayShort: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

  // AI Engine status, model selection, quota & learning memory
  aiStatus: AiProviderStatus | null;
  refreshAiStatus: () => Promise<void>;
  updateAiConfig: (patch: {
    provider?: 'gemini' | 'openai';
    model?: string;
    dailyLimit?: number;
    memoryEnabled?: boolean;
    clearMemory?: boolean;
    appendMemory?: { subject: string; note: string };
  }) => Promise<void>;
  recordAiMemoryNote: (subject: string, note: string) => Promise<void>;

  // Workspace mutations
  addAnalysis: (analysis: AnalysisResult) => void;
  setActiveAnalysisId: (id: string) => void;
  addNote: (note: Omit<SmartNote, 'id' | 'updatedAt'>) => SmartNote;
  updateNote: (id: string, patch: Partial<SmartNote>) => void;
  deleteNote: (id: string) => void;
  addFlashcards: (cards: Array<{ subject: string; deck: string; front: string; back: string }>) => void;
  updateFlashcard: (id: string, patch: Partial<Pick<Flashcard, 'front' | 'back' | 'subject' | 'deck'>>) => void;
  reviewFlashcard: (id: string, rating: ReviewRating) => void;
  deleteFlashcard: (id: string) => void;
  setActiveQuiz: (title: string, subject: string, questions: QuizQuestion[]) => void;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'completedAt'>) => void;
  addTask: (task: Omit<StudyTask, 'id'>) => void;
  updateTask: (id: string, patch: Partial<StudyTask>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  rescheduleUnfinishedTasksAction: () => number;
  replaceTasksFromAI: (tasks: Array<Omit<StudyTask, 'id'>>) => void;
  addExam: (exam: Omit<ExamCountdown, 'id'>) => void;
  updateExam: (id: string, patch: Partial<ExamCountdown>) => void;
  deleteExam: (id: string) => void;
  addSubject: (subject: Omit<SubjectItem, 'id'>) => void;
  updateSubject: (id: string, patch: Partial<SubjectItem>) => void;
  deleteSubject: (id: string) => void;
  moveSubject: (id: string, dir: 'up' | 'down') => void;
  addSubjectChapter: (subjectId: string, title: string, targetDate?: string) => void;
  toggleSubjectChapter: (subjectId: string, chapterId: string) => void;
  deleteSubjectChapter: (subjectId: string, chapterId: string) => void;
  updateWeeklyScheduleDay: (day: DayScheduleConfig['day'], patch: Partial<DayScheduleConfig>) => void;
  setRecommendations: (recs: AdaptiveRecommendation[]) => void;
  acceptRecommendation: (id: string, customTask?: Partial<StudyTask>) => void;
  rejectRecommendation: (id: string) => void;
  logFocusSession: (session: Omit<FocusSessionRecord, 'id' | 'completedAt'>) => void;
  addPodcastEpisode: (episode: Omit<PodcastEpisode, 'id' | 'createdAt'>) => PodcastEpisode;
  addLibraryItem: (item: Omit<LibraryItem, 'id' | 'addedAt'>) => LibraryItem;
  deleteLibraryItem: (id: string) => void;
  saveTutorSession: (session: Omit<SavedTutorSession, 'updatedAt'>) => SavedTutorSession;
  deleteTutorSession: (id: string) => void;
  longestStreak: number;
  studyDates: string[];
  gamificationStats: GamificationStats;
  rewardNotification: XpRewardNotification | null;
  clearRewardNotification: () => void;
  recentXpNotice: string | null;
  clearRecentXpNotice: () => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  resetWorkspace: () => void;
  openMaterialInAnalyze: (content: string, title: string, subject: string) => void;
  pendingAnalyzeDraft: { content: string; title: string; subject: string } | null;
  clearPendingAnalyzeDraft: () => void;
  openTopicInPodcast: (topic: string, subject: string, sourceText: string) => void;
  pendingPodcastDraft: { topic: string; subject: string; sourceText: string } | null;
  clearPendingPodcastDraft: () => void;
  openTopicInTutor: (prompt: string, subject: string) => void;
  pendingTutorTopic: { prompt: string; subject: string } | null;
  clearPendingTutorTopic: () => void;
  openDoubtInStudio: (prompt: string, subject?: string) => void;
  pendingDoubtPrompt: { prompt: string; subject?: string } | null;
  clearPendingDoubtPrompt: () => void;
  launchQuizFromSource: (title: string, subject: string, questions: QuizQuestion[], difficulty?: TutorDifficulty) => void;
}

const LuminaContext = createContext<LuminaContextValue | null>(null);

const VALID_AI_TOOLS: AiStudioToolId[] = [
  'doubt-solver',
  'tutor',
  'analyser',
  'notes-gen',
  'quiz',
  'flashcards',
  'revision-coach',
  'explain-tech',
];

const VALID_LEARNING_TABS: MyLearningTabId[] = [
  'subjects',
  'planner',
  'notes',
  'flashcards',
  'quiz-history',
  'exams',
  'analytics',
  'knowledge-graph',
  'focus',
  'podcast',
  'library',
  'profile',
  'personalization',
  'settings',
];

function getHubAndSubForPage(page: PageId): {
  hub: MainHubId;
  aiTool?: AiStudioToolId;
  learningTab?: MyLearningTabId;
} {
  switch (page) {
    case 'dashboard':
      return { hub: 'home' };
    case 'ai-studio':
      return { hub: 'ai-studio', aiTool: 'doubt-solver' };
    case 'analyze':
      return { hub: 'ai-studio', aiTool: 'analyser' };
    case 'tutor':
      return { hub: 'ai-studio', aiTool: 'tutor' };
    case 'quiz':
      return { hub: 'ai-studio', aiTool: 'quiz' };
    case 'my-learning':
      return { hub: 'my-learning', learningTab: 'subjects' };
    case 'planner':
      return { hub: 'my-learning', learningTab: 'planner' };
    case 'notes':
      return { hub: 'my-learning', learningTab: 'notes' };
    case 'flashcards':
      return { hub: 'my-learning', learningTab: 'flashcards' };
    case 'focus':
      return { hub: 'my-learning', learningTab: 'focus' };
    case 'podcast':
      return { hub: 'my-learning', learningTab: 'podcast' };
    case 'analytics':
      return { hub: 'my-learning', learningTab: 'analytics' };
    case 'library':
      return { hub: 'my-learning', learningTab: 'library' };
    case 'profile':
      return { hub: 'my-learning', learningTab: 'profile' };
    case 'personalization':
      return { hub: 'my-learning', learningTab: 'personalization' };
    case 'settings':
      return { hub: 'my-learning', learningTab: 'settings' };
    default:
      return { hub: 'home' };
  }
}

function parseInitialHashNavigation(): {
  hub: MainHubId;
  aiTool: AiStudioToolId;
  learningTab: MyLearningTabId;
  page: PageId;
} {
  if (typeof window === 'undefined') {
    return { hub: 'home', aiTool: 'doubt-solver', learningTab: 'subjects', page: 'dashboard' };
  }
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [hubPart, subPart] = raw.split('/');
  if (hubPart === 'ai-studio') {
    const aiTool = VALID_AI_TOOLS.includes(subPart as AiStudioToolId)
      ? (subPart as AiStudioToolId)
      : 'doubt-solver';
    return { hub: 'ai-studio', aiTool, learningTab: 'subjects', page: 'ai-studio' };
  }
  if (hubPart === 'my-learning') {
    const learningTab = VALID_LEARNING_TABS.includes(subPart as MyLearningTabId)
      ? (subPart as MyLearningTabId)
      : 'subjects';
    return { hub: 'my-learning', aiTool: 'doubt-solver', learningTab, page: 'my-learning' };
  }
  return { hub: 'home', aiTool: 'doubt-solver', learningTab: 'subjects', page: 'dashboard' };
}

export function LuminaProvider({ children }: { children: React.ReactNode }) {
  const initialNav = useMemo(() => parseInitialHashNavigation(), []);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authView, setAuthView] = useState<AuthView>('welcome');
  const [googleAuthEnabled, setGoogleAuthEnabled] = useState(false);
  const [pendingVerificationCodePreview, setPendingVerificationCodePreview] = useState<string | null>(null);
  const [pendingResetTokenPreview, setPendingResetTokenPreview] = useState<string | null>(null);
  const [recentXpNotice, setRecentXpNotice] = useState<string | null>(null);
  const [rewardNotification, setRewardNotification] = useState<XpRewardNotification | null>(null);
  const [gamification, setGamification] = useState<GamificationState>(() =>
    buildInitialGamification(getZonedDateParts('UTC').isoDate)
  );
  const [aiStatus, setAiStatus] = useState<AiProviderStatus | null>(null);

  const [state, setState] = useState<PersistedState>(() => getDefaultState());
  const [activePage, setActivePageState] = useState<PageId>(initialNav.page);
  const [activeHub, setActiveHubState] = useState<MainHubId>(initialNav.hub);
  const [aiStudioTool, setAiStudioToolState] = useState<AiStudioToolId>(initialNav.aiTool);
  const [myLearningTab, setMyLearningTabState] = useState<MyLearningTabId>(initialNav.learningTab);
  const [smartSearchOpen, setSmartSearchOpen] = useState(false);

  const [pendingAnalyzeDraft, setPendingAnalyzeDraft] = useState<{
    content: string;
    title: string;
    subject: string;
  } | null>(null);
  const [pendingPodcastDraft, setPendingPodcastDraft] = useState<{
    topic: string;
    subject: string;
    sourceText: string;
  } | null>(null);
  const [pendingTutorTopic, setPendingTutorTopic] = useState<{
    prompt: string;
    subject: string;
  } | null>(null);
  const [pendingDoubtPrompt, setPendingDoubtPrompt] = useState<{
    prompt: string;
    subject?: string;
  } | null>(null);

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const syncHash = (hub: MainHubId, aiToolVal: AiStudioToolId, tabVal: MyLearningTabId) => {
    if (typeof window === 'undefined') return;
    const targetHash =
      hub === 'home'
        ? '#/home'
        : hub === 'ai-studio'
          ? `#/ai-studio/${aiToolVal}`
          : `#/my-learning/${tabVal}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  };

  const setActivePage = (page: PageId) => {
    const mapped = getHubAndSubForPage(page);
    setActivePageState(page);
    setActiveHubState(mapped.hub);
    const nextAi = mapped.aiTool ?? aiStudioTool;
    const nextTab = mapped.learningTab ?? myLearningTab;
    if (mapped.aiTool) setAiStudioToolState(mapped.aiTool);
    if (mapped.learningTab) setMyLearningTabState(mapped.learningTab);
    syncHash(mapped.hub, nextAi, nextTab);
  };

  const setActiveHub = (hub: MainHubId) => {
    setActiveHubState(hub);
    if (hub === 'home') {
      setActivePageState('dashboard');
    } else if (hub === 'ai-studio') {
      setActivePageState('ai-studio');
    } else {
      setActivePageState('my-learning');
    }
    syncHash(hub, aiStudioTool, myLearningTab);
  };

  const setAiStudioTool = (tool: AiStudioToolId) => {
    setAiStudioToolState(tool);
    setActiveHubState('ai-studio');
    setActivePageState('ai-studio');
    syncHash('ai-studio', tool, myLearningTab);
  };

  const openAiStudioTool = (tool: AiStudioToolId) => {
    setAiStudioTool(tool);
  };

  const setMyLearningTab = (tab: MyLearningTabId) => {
    setMyLearningTabState(tab);
    setActiveHubState('my-learning');
    setActivePageState('my-learning');
    syncHash('my-learning', aiStudioTool, tab);
  };

  const openMyLearningTab = (tab: MyLearningTabId) => {
    setMyLearningTab(tab);
  };

  const refreshAiStatus = async () => {
    try {
      const status = await apiRequest<AiProviderStatus>('/api/ai/status');
      setAiStatus(status);
    } catch {
      // Ignore if unauthenticated or offline
    }
  };

  const updateAiConfig = async (patch: {
    provider?: 'gemini' | 'openai';
    model?: string;
    dailyLimit?: number;
    memoryEnabled?: boolean;
    clearMemory?: boolean;
    appendMemory?: { subject: string; note: string };
  }) => {
    const res = await apiRequest<{
      config: AiProviderStatus['config'];
      usageToday: AiProviderStatus['usageToday'];
    }>('/api/ai/config', { method: 'PATCH', body: patch });
    setAiStatus((prev) =>
      prev
        ? {
            ...prev,
            config: res.config,
            usageToday: res.usageToday,
          }
        : prev
    );
  };

  const recordAiMemoryNote = async (subject: string, note: string) => {
    if (!aiStatus?.config.memoryEnabled || !note.trim()) return;
    await updateAiConfig({ appendMemory: { subject, note } }).catch(() => {});
  };

  const zoned = useMemo(
    () => getZonedDateParts(state.settings.timezone || 'UTC'),
    [state.settings.timezone]
  );

  const hydrateGamification = (
    serverGamification: GamificationState | null | undefined,
    localIso: string
  ) => {
    if (serverGamification && typeof serverGamification.xp === 'number' && serverGamification.stats) {
      setGamification(serverGamification);
      setState((prev) => ({
        ...prev,
        xp: serverGamification.xp,
        streakDays: serverGamification.currentStreak,
        unlockedAchievements: serverGamification.unlockedAchievements,
      }));
    } else {
      const fallback = buildInitialGamification(localIso);
      setGamification(fallback);
    }
  };

  // Restore persisted server session on load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          authenticated: boolean;
          user: UserProfile | null;
          workspace: Record<string, unknown> | null;
          gamification?: GamificationState | null;
          googleAuthEnabled: boolean;
        }>('/api/auth/session');

        if (!active) return;
        setGoogleAuthEnabled(Boolean(res.googleAuthEnabled));

        if (res.authenticated && res.user) {
          setUser(res.user);
          const merged = mergeWorkspaceState(res.workspace, res.user);
          setState(merged);
          const tzIso = getZonedDateParts(merged.settings.timezone || 'UTC').isoDate;
          hydrateGamification(res.gamification, tzIso);
          if (!res.user.emailVerified) {
            setAuthView('verify');
          }
          hydratedRef.current = true;
          refreshAiStatus();
        }
      } catch {
        // Stay on welcome gate cleanly
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist workspace changes to server SQLite scoped to authenticated user
  useEffect(() => {
    if (!user || !hydratedRef.current) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      const safeWorkspace: PersistedState = {
        ...state,
        podcasts: state.podcasts.map((p) => ({
          ...p,
          audioBase64: p.audioBase64 && p.audioBase64.length < 400000 ? p.audioBase64 : undefined,
        })),
      };
      apiRequest('/api/workspace', {
        method: 'PUT',
        body: { workspace: safeWorkspace },
      }).catch(() => {
        // Non-blocking background sync
      });
    }, 450);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, user]);

  // Apply Extreme Liquid Glass 3.0 + Theme + Accent + Density + Reduced Motion to DOM
  useEffect(() => {
    const root = document.documentElement;
    const blurMap = { Subtle: '14px', Balanced: '24px', Ultra: '38px' };
    const dispersionMap = { Subtle: '0.22', Balanced: '0.45', Ultra: '0.78' };
    root.style.setProperty('--glass-blur', blurMap[state.settings.glassIntensity]);
    root.style.setProperty('--glass-dispersion', dispersionMap[state.settings.glassIntensity]);
    root.style.setProperty('--ambient-opacity', String((state.settings.ambientLighting ?? 70) / 100));
    root.setAttribute('data-accent', state.settings.accentColor || 'electric-blue');
    root.setAttribute('data-density', state.settings.interfaceDensity || 'Balanced');

    const applyDark = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
    };

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (state.settings.themeMode === 'dark') {
      applyDark(true);
    } else if (state.settings.themeMode === 'light') {
      applyDark(false);
    } else {
      applyDark(Boolean(media?.matches));
    }

    const listener = (e: MediaQueryListEvent) => {
      if (state.settings.themeMode === 'auto') applyDark(e.matches);
    };
    media?.addEventListener?.('change', listener);

    if (state.settings.reducedMotion || state.settings.animationIntensity === 'Minimal') {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }

    return () => {
      media?.removeEventListener?.('change', listener);
    };
  }, [
    state.settings.glassIntensity,
    state.settings.ambientLighting,
    state.settings.themeMode,
    state.settings.accentColor,
    state.settings.interfaceDensity,
    state.settings.reducedMotion,
    state.settings.animationIntensity,
  ]);

  const signUp = async (payload: SignUpPayload) => {
    const res = await apiRequest<{
      user: UserProfile;
      sessionToken: string;
      gamification?: GamificationState;
      verificationCodePreview?: string;
    }>('/api/auth/signup', { method: 'POST', body: payload });

    setAuthBearerToken(res.sessionToken);
    setUser(res.user);
    const freshWorkspace = getDefaultState({
      studentName: res.user.fullName,
      academicLevel: res.user.academicLevel,
      defaultLanguage: res.user.preferredLanguage,
    });
    setState(freshWorkspace);
    const tzIso = getZonedDateParts(freshWorkspace.settings.timezone || 'UTC').isoDate;
    hydrateGamification(res.gamification, tzIso);
    hydratedRef.current = true;
    await apiRequest('/api/workspace', {
      method: 'PUT',
      body: { workspace: freshWorkspace },
    }).catch(() => {});

    setPendingVerificationCodePreview(res.verificationCodePreview ?? null);
    setAuthView('verify');
    setActivePage('dashboard');
    refreshAiStatus();
  };

  const login = async (payload: LoginPayload) => {
    const res = await apiRequest<{
      user: UserProfile;
      sessionToken: string;
      workspace: Record<string, unknown> | null;
      gamification?: GamificationState;
      verificationCodePreview?: string;
    }>('/api/auth/login', { method: 'POST', body: payload });

    setAuthBearerToken(res.sessionToken);
    setUser(res.user);
    const merged = mergeWorkspaceState(res.workspace, res.user);
    setState(merged);
    const tzIso = getZonedDateParts(merged.settings.timezone || 'UTC').isoDate;
    hydrateGamification(res.gamification, tzIso);
    hydratedRef.current = true;
    refreshAiStatus();
    if (!res.user.emailVerified) {
      setPendingVerificationCodePreview(res.verificationCodePreview ?? null);
      setAuthView('verify');
    }
  };

  const enterGuestMode = async (preferredLanguage = 'English') => {
    const res = await apiRequest<{
      user: UserProfile;
      sessionToken: string;
      workspace: Record<string, unknown> | null;
      gamification?: GamificationState;
    }>('/api/auth/guest', { method: 'POST', body: { preferredLanguage } });

    setAuthBearerToken(res.sessionToken);
    setUser(res.user);
    const freshWorkspace = getDefaultState({
      studentName: res.user.fullName,
      academicLevel: res.user.academicLevel,
      defaultLanguage: res.user.preferredLanguage,
    });
    setState(freshWorkspace);
    const tzIso = getZonedDateParts(freshWorkspace.settings.timezone || 'UTC').isoDate;
    hydrateGamification(res.gamification, tzIso);
    hydratedRef.current = true;
    setActivePage('dashboard');
    refreshAiStatus();
  };

  const exitGuestToSignUp = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthBearerToken(null);
    hydratedRef.current = false;
    setUser(null);
    setAiStatus(null);
    setRewardNotification(null);
    setRecentXpNotice(null);
    setAuthView('signup');
    setActivePage('dashboard');
  };

  const logout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthBearerToken(null);
    hydratedRef.current = false;
    setUser(null);
    setAiStatus(null);
    setRewardNotification(null);
    setRecentXpNotice(null);
    setPendingVerificationCodePreview(null);
    setAuthView('welcome');
    setActivePage('dashboard');
    setState(getDefaultState());
    setGamification(buildInitialGamification(zoned.isoDate));
  };

  const forgotPassword = async (email: string) => {
    const res = await apiRequest<{ ok: boolean; resetTokenPreview?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
    const preview = res.resetTokenPreview ?? null;
    setPendingResetTokenPreview(preview);
    setAuthView('reset');
    return preview;
  };

  const resetPassword = async (token: string, password: string, confirmPassword: string) => {
    await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password, confirmPassword },
    });
    setPendingResetTokenPreview(null);
    setAuthView('login');
  };

  const verifyEmail = async (token: string) => {
    const res = await apiRequest<{ ok: boolean; user: UserProfile | null }>('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
    });
    if (res.user) {
      setUser(res.user);
      setPendingVerificationCodePreview(null);
    }
  };

  const resendVerification = async () => {
    const res = await apiRequest<{ ok: boolean; verificationCodePreview?: string }>(
      '/api/auth/resend-verification',
      { method: 'POST' }
    );
    setPendingVerificationCodePreview(res.verificationCodePreview ?? null);
  };

  const updateProfile = async (patch: {
    fullName?: string;
    bio?: string;
    academicLevel?: string;
    preferredLanguage?: string;
    newEmail?: string;
    currentPassword?: string;
  }) => {
    const res = await apiRequest<{ user: UserProfile; emailVerificationPreview?: string }>(
      '/api/profile',
      { method: 'PATCH', body: patch }
    );
    setUser(res.user);
    if (res.emailVerificationPreview) {
      setPendingVerificationCodePreview(res.emailVerificationPreview);
    }
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        studentName: res.user.fullName,
        academicLevel: res.user.academicLevel,
        defaultLanguage: res.user.preferredLanguage,
      },
    }));
    return { emailVerificationPreview: res.emailVerificationPreview };
  };

  const uploadAvatar = async (avatarDataUri: string) => {
    const res = await apiRequest<{ user: UserProfile }>('/api/profile/avatar', {
      method: 'POST',
      body: { avatarDataUri },
    });
    setUser(res.user);
  };

  const removeAvatar = async () => {
    const res = await apiRequest<{ user: UserProfile }>('/api/profile/avatar', {
      method: 'DELETE',
    });
    setUser(res.user);
  };

  const formatNotificationSummary = (notif: XpRewardNotification): string => {
    const parts = [`+${notif.xpDelta} XP · ${notif.reason}`];
    if (notif.dailyGoalCompleted) parts.push('Daily Goal Completed');
    if (notif.leveledUp) parts.push(`Level Up! Lv ${notif.leveledUp.toLevel} (${notif.leveledUp.title})`);
    if (notif.unlockedAchievements.length > 0) {
      parts.push(`Unlocked: ${notif.unlockedAchievements.map((b) => b.title).join(', ')}`);
    }
    return parts.join(' · ');
  };

  const dispatchGamificationEvent = (payload: {
    eventType: GamificationEventType;
    entityId: string;
    minutes?: number;
    scorePercent?: number;
    todayFocusMinutes?: number;
    dailyGoalMinutes?: number;
  }) => {
    const localResult = applyGamificationEvent(gamification, {
      type: payload.eventType,
      entityId: payload.entityId,
      localDate: zoned.isoDate,
      minutes: payload.minutes,
      scorePercent: payload.scorePercent,
      todayFocusMinutes: payload.todayFocusMinutes,
      dailyGoalMinutes: payload.dailyGoalMinutes,
    });

    if (!localResult.duplicate && localResult.notification) {
      setGamification(localResult.nextState);
      setState((prev) => ({
        ...prev,
        xp: localResult.nextState.xp,
        streakDays: localResult.nextState.currentStreak,
        unlockedAchievements: localResult.nextState.unlockedAchievements,
      }));
      setRewardNotification(localResult.notification);
      setRecentXpNotice(formatNotificationSummary(localResult.notification));
    }

    if (user) {
      apiRequest<{
        gamification: GamificationState;
        notification: XpRewardNotification | null;
        duplicate: boolean;
      }>('/api/gamification/event', {
        method: 'POST',
        body: {
          ...payload,
          localDate: zoned.isoDate,
        },
      })
        .then((res) => {
          if (!res?.gamification) return;
          setGamification(res.gamification);
          setState((prev) => ({
            ...prev,
            xp: res.gamification.xp,
            streakDays: res.gamification.currentStreak,
            unlockedAchievements: res.gamification.unlockedAchievements,
          }));
          if (!res.duplicate && res.notification && localResult.duplicate) {
            setRewardNotification(res.notification);
            setRecentXpNotice(formatNotificationSummary(res.notification));
          }
        })
        .catch(() => {
          // Keep responsive state on transient network failure
        });
    }
  };

  const value: LuminaContextValue = {
    ...state,
    xp: gamification.xp,
    streakDays: gamification.currentStreak,
    longestStreak: gamification.longestStreak,
    studyDates: gamification.studyDates,
    unlockedAchievements: gamification.unlockedAchievements,
    gamificationStats: gamification.stats,
    authLoading,
    user,
    isGuest: Boolean(user?.isGuest),
    authView,
    setAuthView,
    googleAuthEnabled,
    pendingVerificationCodePreview,
    pendingResetTokenPreview,
    signUp,
    login,
    enterGuestMode,
    exitGuestToSignUp,
    logout,
    forgotPassword,
    resetPassword,
    verifyEmail,
    resendVerification,
    updateProfile,
    uploadAvatar,
    removeAvatar,

    activePage,
    setActivePage,
    activeHub,
    setActiveHub,
    aiStudioTool,
    setAiStudioTool,
    openAiStudioTool,
    myLearningTab,
    setMyLearningTab,
    openMyLearningTab,
    smartSearchOpen,
    setSmartSearchOpen,
    todayIso: zoned.isoDate,
    zonedHour: zoned.hour,
    zonedDayShort: zoned.dayShort,
    aiStatus,
    refreshAiStatus,
    updateAiConfig,
    recordAiMemoryNote,
    pendingAnalyzeDraft,
    pendingPodcastDraft,
    pendingTutorTopic,
    pendingDoubtPrompt,
    rewardNotification,
    clearRewardNotification: () => setRewardNotification(null),
    recentXpNotice,
    clearRecentXpNotice: () => setRecentXpNotice(null),

    addAnalysis: (analysis) => {
      setState((prev) => ({
        ...prev,
        analyses: [analysis, ...prev.analyses.filter((a) => a.id !== analysis.id)],
        activeAnalysisId: analysis.id,
      }));
      dispatchGamificationEvent({ eventType: 'analysis_complete', entityId: analysis.id });
    },
    setActiveAnalysisId: (id) => {
      setState((prev) => ({ ...prev, activeAnalysisId: id }));
    },
    addNote: (note) => {
      const created: SmartNote = {
        ...note,
        id: `note-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
      dispatchGamificationEvent({ eventType: 'note_create', entityId: created.id });
      return created;
    },
    updateNote: (id, patch) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
        ),
      }));
    },
    deleteNote: (id) => {
      setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
    },
    addFlashcards: (cards) => {
      const newCards: Flashcard[] = cards.map((c, idx) => ({
        id: `fc-${Date.now()}-${idx}`,
        subject: c.subject,
        deck: c.deck,
        front: c.front,
        back: c.back,
        difficultyLabel: 'New',
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewDate: zoned.isoDate,
      }));
      setState((prev) => ({ ...prev, flashcards: [...newCards, ...prev.flashcards] }));
    },
    updateFlashcard: (id, patch) => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    reviewFlashcard: (id, rating) => {
      const existingCard = state.flashcards.find((c) => c.id === id);
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((card) =>
          card.id === id ? calculateNextReview(card, rating, zoned.isoDate) : card
        ),
      }));
      if (existingCard) {
        dispatchGamificationEvent({
          eventType: 'flashcard_review',
          entityId: `${existingCard.id}:${existingCard.repetitions + 1}:${zoned.isoDate}`,
        });
      }
    },
    deleteFlashcard: (id) => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.filter((c) => c.id !== id),
      }));
    },
    setActiveQuiz: (title, subject, questions) => {
      setState((prev) => ({
        ...prev,
        quizTitle: title,
        quizSubject: subject,
        quizQuestions: questions,
      }));
    },
    recordQuizAttempt: (attempt) => {
      const created: QuizAttempt = {
        ...attempt,
        id: `qa-${Date.now()}`,
        completedAt: zoned.isoDate,
      };
      setState((prev) => ({
        ...prev,
        quizAttempts: [created, ...prev.quizAttempts],
      }));
      dispatchGamificationEvent({
        eventType: 'quiz_complete',
        entityId: created.id,
        scorePercent: created.scorePercent,
      });
    },
    addTask: (task) => {
      setState((prev) => ({
        ...prev,
        tasks: [{ ...task, id: `task-${Date.now()}` }, ...prev.tasks],
      }));
    },
    updateTask: (id, patch) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    toggleTask: (id) => {
      const target = state.tasks.find((t) => t.id === id);
      const nowDone = target ? !target.completed : false;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
      }));
      if (nowDone) {
        dispatchGamificationEvent({ eventType: 'task_complete', entityId: id });
      }
    },
    deleteTask: (id) => {
      setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
    },
    rescheduleUnfinishedTasksAction: () => {
      let moved = 0;
      setState((prev) => {
        const res = rescheduleUnfinishedTasks(prev.tasks, prev.settings.weeklySchedule, zoned.isoDate);
        moved = res.movedCount;
        return { ...prev, tasks: res.updatedTasks };
      });
      return moved;
    },
    replaceTasksFromAI: (tasks) => {
      const created = tasks.map((t, idx) => ({ ...t, id: `task-ai-${Date.now()}-${idx}` }));
      setState((prev) => ({ ...prev, tasks: [...created, ...prev.tasks] }));
    },
    addExam: (exam) => {
      setState((prev) => ({
        ...prev,
        exams: [...prev.exams, { ...exam, id: `ex-${Date.now()}` }],
      }));
    },
    updateExam: (id, patch) => {
      setState((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
    },
    deleteExam: (id) => {
      setState((prev) => ({ ...prev, exams: prev.exams.filter((e) => e.id !== id) }));
    },
    addSubject: (subject) => {
      setState((prev) => ({
        ...prev,
        subjects: [...prev.subjects, { ...subject, id: `sub-${Date.now()}` }],
      }));
    },
    updateSubject: (id, patch) => {
      setState((prev) => {
        const oldSub = prev.subjects.find((s) => s.id === id);
        const nextSubjects = prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
        const renamed = oldSub && patch.name && patch.name !== oldSub.name;
        return {
          ...prev,
          subjects: nextSubjects,
          tasks: renamed
            ? prev.tasks.map((t) => (t.subject === oldSub.name ? { ...t, subject: patch.name! } : t))
            : prev.tasks,
          exams: renamed
            ? prev.exams.map((e) => (e.subject === oldSub.name ? { ...e, subject: patch.name! } : e))
            : prev.exams,
        };
      });
    },
    deleteSubject: (id) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
    },
    moveSubject: (id, dir) => {
      setState((prev) => {
        const idx = prev.subjects.findIndex((s) => s.id === id);
        if (idx < 0) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= prev.subjects.length) return prev;
        const next = [...prev.subjects];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return { ...prev, subjects: next };
      });
    },
    addSubjectChapter: (subjectId, title, targetDate) => {
      const ch: SubjectChapter = {
        id: `ch-${Date.now()}`,
        title,
        targetDate,
        completed: false,
      };
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId ? { ...s, chapters: [...s.chapters, ch] } : s
        ),
      }));
    },
    toggleSubjectChapter: (subjectId, chapterId) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                chapters: s.chapters.map((c) =>
                  c.id === chapterId ? { ...c, completed: !c.completed } : c
                ),
              }
            : s
        ),
      }));
    },
    deleteSubjectChapter: (subjectId, chapterId) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? { ...s, chapters: s.chapters.filter((c) => c.id !== chapterId) }
            : s
        ),
      }));
    },
    updateWeeklyScheduleDay: (day, patch) => {
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          weeklySchedule: prev.settings.weeklySchedule.map((d) =>
            d.day === day ? { ...d, ...patch } : d
          ),
        },
      }));
    },
    setRecommendations: (recs) => {
      setState((prev) => ({ ...prev, recommendations: recs }));
    },
    acceptRecommendation: (id, customTask) => {
      setState((prev) => {
        const target = prev.recommendations.find((r) => r.id === id);
        if (!target) return prev;
        const nextTasks = target.suggestedTask
          ? [
              {
                id: `task-rec-${Date.now()}`,
                title: customTask?.title || target.suggestedTask.title,
                subject: customTask?.subject || target.suggestedTask.subject,
                day: customTask?.day || target.suggestedTask.day,
                timeSlot: customTask?.timeSlot || target.suggestedTask.timeSlot,
                durationMinutes: customTask?.durationMinutes || target.suggestedTask.durationMinutes,
                priority: customTask?.priority || target.suggestedTask.priority,
                kind: customTask?.kind || target.suggestedTask.kind,
                dueDate: zoned.isoDate,
                completed: false,
              },
              ...prev.tasks,
            ]
          : prev.tasks;

        const nextSettings = target.suggestedDailyMinutes
          ? { ...prev.settings, dailyStudyGoalMinutes: target.suggestedDailyMinutes }
          : prev.settings;

        return {
          ...prev,
          tasks: nextTasks,
          settings: nextSettings,
          recommendations: prev.recommendations.map((r) =>
            r.id === id ? { ...r, status: 'accepted' } : r
          ),
        };
      });
    },
    rejectRecommendation: (id) => {
      setState((prev) => ({
        ...prev,
        recommendations: prev.recommendations.map((r) =>
          r.id === id ? { ...r, status: 'rejected' } : r
        ),
      }));
    },
    logFocusSession: (session) => {
      const created: FocusSessionRecord = {
        ...session,
        id: `fs-${Date.now()}`,
        completedAt: new Date().toISOString(),
      };
      const nextSessions = [created, ...state.focusSessions];
      const todayFocusMinutes = getDailyFocusMinutes(nextSessions, zoned.isoDate);
      setState((prev) => ({
        ...prev,
        focusSessions: [created, ...prev.focusSessions],
      }));
      dispatchGamificationEvent({
        eventType: 'focus_session',
        entityId: created.id,
        minutes: created.minutes,
        todayFocusMinutes,
        dailyGoalMinutes: state.settings.dailyStudyGoalMinutes,
      });
    },
    addPodcastEpisode: (episode) => {
      const created: PodcastEpisode = {
        ...episode,
        id: `pod-${Date.now()}`,
        createdAt: zoned.isoDate,
      };
      setState((prev) => ({
        ...prev,
        podcasts: [created, ...prev.podcasts],
      }));
      dispatchGamificationEvent({ eventType: 'podcast_create', entityId: created.id });
      return created;
    },
    addLibraryItem: (item) => {
      const created: LibraryItem = {
        ...item,
        id: `lib-${Date.now()}`,
        addedAt: zoned.isoDate,
      };
      setState((prev) => ({ ...prev, library: [created, ...prev.library] }));
      return created;
    },
    deleteLibraryItem: (id) => {
      setState((prev) => ({ ...prev, library: prev.library.filter((i) => i.id !== id) }));
    },
    saveTutorSession: (session) => {
      const saved: SavedTutorSession = {
        ...session,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        tutorSessions: [saved, ...prev.tutorSessions.filter((s) => s.id !== saved.id)],
      }));
      return saved;
    },
    deleteTutorSession: (id) => {
      setState((prev) => ({
        ...prev,
        tutorSessions: prev.tutorSessions.filter((s) => s.id !== id),
      }));
    },
    updateSettings: (patch) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      // Sync studentName / academicLevel / defaultLanguage back to server profile if edited in Settings/Personalization
      if (user && (patch.studentName || patch.academicLevel || patch.defaultLanguage)) {
        updateProfile({
          fullName: patch.studentName,
          academicLevel: patch.academicLevel,
          preferredLanguage: patch.defaultLanguage,
        }).catch(() => {});
      }
    },
    resetWorkspace: () => {
      if (!user) return;
      const fresh = getDefaultState({
        studentName: user.fullName,
        academicLevel: user.academicLevel,
        defaultLanguage: user.preferredLanguage,
      });
      setState(fresh);
      const freshGam = buildInitialGamification(zoned.isoDate);
      setGamification(freshGam);
      apiRequest<{ gamification: GamificationState }>('/api/gamification/reset', {
        method: 'POST',
      }).catch(() => {});
    },
    openMaterialInAnalyze: (content, title, subject) => {
      setPendingAnalyzeDraft({ content, title, subject });
      setActivePage('analyze');
    },
    clearPendingAnalyzeDraft: () => setPendingAnalyzeDraft(null),
    openTopicInPodcast: (topic, subject, sourceText) => {
      setPendingPodcastDraft({ topic, subject, sourceText });
      setActivePage('podcast');
    },
    clearPendingPodcastDraft: () => setPendingPodcastDraft(null),
    openTopicInTutor: (prompt, subject) => {
      setPendingTutorTopic({ prompt, subject });
      setActivePage('tutor');
    },
    clearPendingTutorTopic: () => setPendingTutorTopic(null),
    openDoubtInStudio: (prompt, subject) => {
      setPendingDoubtPrompt({ prompt, subject });
      openAiStudioTool('doubt-solver');
    },
    clearPendingDoubtPrompt: () => setPendingDoubtPrompt(null),
    launchQuizFromSource: (title, subject, questions) => {
      setState((prev) => ({
        ...prev,
        quizTitle: title,
        quizSubject: subject,
        quizQuestions: questions,
      }));
      setActivePage('quiz');
    },
  };

  return <LuminaContext.Provider value={value}>{children}</LuminaContext.Provider>;
}

export function useLumina() {
  const ctx = useContext(LuminaContext);
  if (!ctx) throw new Error('useLumina must be used inside LuminaProvider');
  return ctx;
}
