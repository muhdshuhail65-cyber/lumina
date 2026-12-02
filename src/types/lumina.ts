export type MainHubId = 'home' | 'ai-studio' | 'my-learning';

export type AiStudioToolId =
  | 'doubt-solver'
  | 'tutor'
  | 'analyser'
  | 'notes-gen'
  | 'quiz'
  | 'flashcards'
  | 'revision-coach'
  | 'explain-tech';

export type MyLearningTabId =
  | 'subjects'
  | 'planner'
  | 'notes'
  | 'flashcards'
  | 'quiz-history'
  | 'exams'
  | 'analytics'
  | 'knowledge-graph'
  | 'focus'
  | 'podcast'
  | 'library'
  | 'profile'
  | 'personalization'
  | 'settings';

export type PageId =
  | 'dashboard'
  | 'ai-studio'
  | 'my-learning'
  | 'personalization'
  | 'analyze'
  | 'tutor'
  | 'notes'
  | 'flashcards'
  | 'quiz'
  | 'planner'
  | 'focus'
  | 'podcast'
  | 'analytics'
  | 'library'
  | 'profile'
  | 'settings';

export type AuthView =
  | 'welcome'
  | 'signup'
  | 'login'
  | 'forgot'
  | 'reset'
  | 'verify';

export type AnalysisMode =
  | 'quick'
  | 'deep'
  | 'exam'
  | 'concepts'
  | 'questions'
  | 'chapters'
  | 'revision';

export interface ConceptNode {
  id: string;
  label: string;
  summary: string;
  importance: 'Core' | 'Supporting' | 'Application';
}

export interface ConceptRelation {
  from: string;
  to: string;
  relation: string;
}

export interface DefinitionItem {
  term: string;
  definition: string;
}

export interface FormulaItem {
  name: string;
  expression: string;
  meaning: string;
}

export interface PracticeQuestionItem {
  question: string;
  answer: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

export interface AnalysisFlashcardDraft {
  front: string;
  back: string;
}

export interface ChapterGuideItem {
  chapter: string;
  takeaway: string;
  keyPoints: string[];
}

export interface DocumentChunk {
  id: string;
  label: string;
  text: string;
}

export interface AnalysisResult {
  id: string;
  title: string;
  subject: string;
  mode: AnalysisMode;
  createdAt: string;
  sourcePreview: string;
  summary: string;
  simpleExplanation: string;
  stepByStep: string[];
  keyConcepts: ConceptNode[];
  definitions: DefinitionItem[];
  formulas: FormulaItem[];
  revisionNotes: string[];
  relationships: ConceptRelation[];
  chapterGuide: ChapterGuideItem[];
  practiceQuestions: PracticeQuestionItem[];
  flashcards: AnalysisFlashcardDraft[];
  revisionGaps: string[];
  chunks?: DocumentChunk[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface SavedTutorSession {
  id: string;
  title: string;
  subject: string;
  gradeLevel: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export type TutorDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type TutorApproach =
  | 'step-by-step'
  | 'beginner'
  | 'real-world'
  | 'simplify'
  | 'compare'
  | 'math'
  | 'science'
  | 'history';

export interface SmartNote {
  id: string;
  title: string;
  subject: string;
  folder: string;
  tags: string[];
  content: string;
  equations: string[];
  highlights: string[];
  aiSummary?: string;
  attachmentNames: string[];
  pinned?: boolean;
  updatedAt: string;
}

export type ReviewRating = 'again' | 'hard' | 'medium' | 'good' | 'easy';

export interface Flashcard {
  id: string;
  subject: string;
  deck: string;
  front: string;
  back: string;
  difficultyLabel: 'New' | 'Learning' | 'Review' | 'Mastered';
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewDate: string;
  lastReviewedAt?: string;
}

export type QuestionFormat = 'mcq' | 'true_false' | 'short_answer' | 'fill_blank';

export interface QuizQuestion {
  id: string;
  format: QuestionFormat;
  prompt: string;
  topic?: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizMistakeItem {
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  topic?: string;
}

export interface QuizAttempt {
  id: string;
  title: string;
  subject: string;
  difficulty: TutorDifficulty;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  completedAt: string;
  weakTopics: string[];
  missedQuestions?: QuizMistakeItem[];
}

export type TaskPriority = 'High' | 'Medium' | 'Low';

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  day: string;
  timeSlot: string;
  dueDate: string;
  durationMinutes: number;
  priority: TaskPriority;
  completed: boolean;
  kind: 'Study' | 'Assignment' | 'Revision';
}

export interface SubjectChapter {
  id: string;
  title: string;
  targetDate?: string;
  completed: boolean;
}

export type SubjectIconKey =
  | 'atom'
  | 'brain'
  | 'sigma'
  | 'code'
  | 'book'
  | 'globe'
  | 'flask'
  | 'compass'
  | 'music'
  | 'palette';

export interface SubjectItem {
  id: string;
  name: string;
  icon: SubjectIconKey;
  color: string;
  priority: TaskPriority;
  weeklyGoalMinutes: number;
  chapters: SubjectChapter[];
}

export interface ExamCountdown {
  id: string;
  subject: string;
  title: string;
  examDate: string;
  priority?: TaskPriority;
  chapters?: string[];
  revisionTargetHours?: number;
  readinessPercent: number;
}

export interface FocusSessionRecord {
  id: string;
  subject: string;
  taskLabel: string;
  minutes: number;
  completedAt: string;
  soundscape: string;
}

export interface PodcastDialogueLine {
  speaker: 'Alex' | 'Maya';
  text: string;
  timestamp: string;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  subject: string;
  durationLabel: string;
  summary: string;
  createdAt: string;
  script: PodcastDialogueLine[];
  audioBase64?: string;
}

export interface LibraryItem {
  id: string;
  title: string;
  subject: string;
  kind: 'PDF' | 'Textbook Photo' | 'Handwritten Notes' | 'Transcript' | 'Study Guide';
  pageCount: number;
  addedAt: string;
  coverImage?: string;
  excerpt: string;
  content: string;
}

export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccentColorId = 'electric-blue' | 'lavender' | 'glacier-cyan' | 'emerald' | 'amber';
export type AnimationIntensity = 'Minimal' | 'Fluid' | 'Extreme';
export type InterfaceDensity = 'Compact' | 'Balanced' | 'Spacious';

export interface DaySessionBlock {
  id: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  startTime: string;
  durationMinutes: number;
  subject: string;
  label: string;
}

export interface DayScheduleConfig {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  isStudyDay: boolean;
  targetHours: number;
  sessions: DaySessionBlock[];
}

export interface NotificationPreferences {
  studyReminders: boolean;
  examReminders: boolean;
  revisionReminders: boolean;
  dailyGoalReminders: boolean;
  weeklySummaries: boolean;
  leadMinutes: number;
}

export interface LearningPreferences {
  learningStyle: 'Visual & Spatial' | 'First-Principles' | 'Practice-Heavy' | 'Audio & Synthesis';
  preferredSessionMode: 'Pomodoro' | 'Deep Block' | 'Micro-Sprints';
  autoFlashcardsFromNotes: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  pendingEmail?: string | null;
  emailVerified: boolean;
  isGuest?: boolean;
  fullName: string;
  avatarUrl?: string | null;
  bio: string;
  academicLevel: string;
  preferredLanguage: string;
  authProvider: 'email' | 'google';
  createdAt: string;
}

export type AchievementId =
  | 'first_steps'
  | 'focus_starter'
  | 'quiz_master'
  | 'knowledge_seeker'
  | 'consistent_learner'
  | 'goal_crusher'
  | 'perfect_score'
  | 'deep_scholar_120'
  | 'note_architect'
  | 'pdf_analyst';

export type AchievementIconKey =
  | 'footprints'
  | 'timer'
  | 'trophy'
  | 'layers'
  | 'calendar'
  | 'target'
  | 'crown'
  | 'flame'
  | 'notes'
  | 'document';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  xpBonus: number;
  icon: AchievementIconKey;
  targetCount: number;
  unitLabel: string;
}

export interface UnlockedAchievement {
  id: AchievementId;
  unlockedAt: string;
}

export interface GamificationStats {
  tasksCompleted: number;
  focusSessionsCompleted: number;
  totalFocusMinutes: number;
  quizzesCompleted: number;
  perfectQuizzes: number;
  flashcardsReviewed: number;
  dailyGoalsCompleted: number;
  notesCreated: number;
  analysesCompleted: number;
}

export interface GamificationState {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  studyDates: string[];
  unlockedAchievements: UnlockedAchievement[];
  awardedEventKeys: string[];
  stats: GamificationStats;
}

export type GamificationEventType =
  | 'task_complete'
  | 'focus_session'
  | 'quiz_complete'
  | 'flashcard_review'
  | 'daily_goal_complete'
  | 'note_create'
  | 'analysis_complete'
  | 'podcast_create';

export interface XpRewardNotification {
  id: string;
  xpDelta: number;
  reason: string;
  leveledUp?: {
    fromLevel: number;
    toLevel: number;
    title: string;
  };
  unlockedAchievements: AchievementDefinition[];
  dailyGoalCompleted?: boolean;
  duplicate?: boolean;
}

export interface UserSettings {
  studentName: string;
  academicLevel: string;
  defaultDifficulty: TutorDifficulty;
  defaultLanguage: string;
  dailyStudyGoalMinutes: number;
  dailyFlashcardGoal: number;
  glassIntensity: 'Subtle' | 'Balanced' | 'Ultra';
  ambientLighting: number;
  themeMode: ThemeMode;
  accentColor: AccentColorId;
  animationIntensity: AnimationIntensity;
  interfaceDensity: InterfaceDensity;
  reducedMotion: boolean;
  timezone: string;
  clockFormat: '12h' | '24h';
  wakeUpTime: string;
  studyStartTime: string;
  studyEndTime: string;
  breakDurationMinutes: number;
  focusSessionMinutes: number;
  weeklyGoalHours: number;
  weeklySchedule: DayScheduleConfig[];
  notifications: NotificationPreferences;
  learningPreferences: LearningPreferences;
}

export interface AdaptiveRecommendation {
  id: string;
  category: 'slot' | 'balance' | 'revision' | 'overload' | 'break' | 'exam' | 'goal';
  title: string;
  reason: string;
  proposedActionLabel: string;
  status: 'pending' | 'accepted' | 'rejected';
  suggestedTask?: {
    title: string;
    subject: string;
    day: string;
    timeSlot: string;
    durationMinutes: number;
    priority: TaskPriority;
    kind: 'Study' | 'Assignment' | 'Revision';
  };
  suggestedDailyMinutes?: number;
}

export interface AiLearningMemoryItem {
  id: string;
  subject: string;
  note: string;
  updatedAt: string;
}

export interface AiProviderStatus {
  providers: {
    gemini: boolean;
    openai: boolean;
  };
  availableModels: Array<{
    id: string;
    provider: 'gemini' | 'openai';
    label: string;
    available: boolean;
  }>;
  config: {
    provider: 'gemini' | 'openai';
    model: string;
    dailyLimit: number;
    memoryEnabled: boolean;
    learningMemory: AiLearningMemoryItem[];
    updatedAt: string;
  };
  usageToday: {
    usageDate: string;
    requestCount: number;
    estimatedTokens: number;
  };
}

export interface ExamReadinessBreakdown {
  examId: string;
  title: string;
  subject: string;
  daysLeft: number;
  overallScore: number;
  quizAccuracyScore: number;
  chapterCompletionScore: number;
  flashcardRetentionScore: number;
  focusBalanceScore: number;
  statusLabel: 'Exam Ready' | 'On Track' | 'Needs Sprint';
}
