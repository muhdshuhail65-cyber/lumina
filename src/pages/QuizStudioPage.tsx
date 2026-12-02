import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Loader2, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { QuestionFormat, QuizMistakeItem, QuizQuestion, TutorDifficulty } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import { calculateAverageQuizScore, gradeQuizSubmission } from '../utils/studyEngine';
import { ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

export function QuizStudioPage() {
  const {
    subjects,
    quizTitle,
    quizSubject,
    quizQuestions,
    quizAttempts,
    notes,
    settings,
    setActiveQuiz,
    recordQuizAttempt,
  } = useLumina();

  const [sourceText, setSourceText] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(subjects[0]?.name || 'General Study');
  const [difficulty, setDifficulty] = useState<TutorDifficulty>(settings.defaultDifficulty);
  const [questionCount, setQuestionCount] = useState(4);
  const [timedMode, setTimedMode] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [timerActive, setTimerActive] = useState(false);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittedResult, setSubmittedResult] = useState<ReturnType<
    typeof gradeQuizSubmission
  > | null>(null);
  const [mistakeOnlyView, setMistakeOnlyView] = useState(false);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(quizAttempts[0]?.id ?? null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAnswers({});
    setSubmittedResult(null);
    setMistakeOnlyView(false);
    setSecondsLeft(quizQuestions.length * 45);
    setTimerActive(timedMode && quizQuestions.length > 0);
  }, [quizQuestions, timedMode]);

  useEffect(() => {
    if (!timerActive || submittedResult) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, submittedResult]);

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const noteContent = notes.find((n) => n.id === selectedNoteId);
    const textToUse =
      sourceText.trim() ||
      (noteContent ? `${noteContent.title}\n${noteContent.content}` : '');

    if (!textToUse) {
      setError('Enter a topic, paste study content, or pick a Smart Note to generate a quiz.');
      return;
    }

    const chosenSubject = noteContent?.subject || selectedSubject.trim() || 'Custom Study Topic';
    setGenerating(true);
    setError(null);
    try {
      const formats: QuestionFormat[] = ['mcq', 'true_false', 'fill_blank', 'short_answer'];
      const res = await postJson<
        {
          sourceText: string;
          subject: string;
          difficulty: TutorDifficulty;
          questionCount: number;
          formats: QuestionFormat[];
        },
        { title: string; questions: QuizQuestion[] }
      >('/api/ai/generate-quiz', {
        sourceText: textToUse,
        subject: chosenSubject,
        difficulty,
        questionCount,
        formats,
      });
      setActiveQuiz(
        res.title || `${chosenSubject} Practice Quiz`,
        chosenSubject,
        res.questions
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = () => {
    const graded = gradeQuizSubmission(quizQuestions, answers);
    setSubmittedResult(graded);
    setTimerActive(false);

    const missedQuestions: QuizMistakeItem[] = [];
    const weakTopics: string[] = [];

    quizQuestions.forEach((q, idx) => {
      const entry = graded.results[idx];
      if (!entry?.correct) {
        const topicLabel = q.topic?.trim() || q.prompt.slice(0, 48);
        weakTopics.push(topicLabel);
        missedQuestions.push({
          topic: topicLabel,
          prompt: q.prompt,
          userAnswer: entry?.userAnswer || 'No answer provided',
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        });
      }
    });

    recordQuizAttempt({
      title: quizTitle,
      subject: quizSubject,
      difficulty,
      scorePercent: graded.scorePercent,
      correctCount: graded.correctCount,
      totalCount: graded.totalCount,
      durationSeconds: Math.max(15, quizQuestions.length * 45 - secondsLeft),
      weakTopics,
      missedQuestions,
    });
  };

  const handleRetryMissed = () => {
    if (!submittedResult) return;
    const missedQs = quizQuestions.filter((_, idx) => !submittedResult.results[idx]?.correct);
    if (missedQs.length === 0) return;
    setActiveQuiz(`${quizTitle} — Mistake Drill`, quizSubject, missedQs);
    setMistakeOnlyView(false);
  };

  const avgScore = calculateAverageQuizScore(quizAttempts);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: AI Quiz Builder */}
        <LiquidGlassPanel className="lg:col-span-4 p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Quiz Generator
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Generate mixed MCQ, True/False, Fill-in-Blank, and Short Answer sets.
            </p>
          </div>

          <form onSubmit={handleGenerateQuiz} className="space-y-4">
            <div>
              <label
                htmlFor="quiz-subject-input"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Subject / Topic Tag
              </label>
              <input
                id="quiz-subject-input"
                type="text"
                list="quiz-subjects-list"
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                placeholder="e.g., Quantum Physics"
                className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
              <datalist id="quiz-subjects-list">
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="quiz-note-select"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Build From Smart Note (Optional)
              </label>
              <select
                id="quiz-note-select"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
                className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="">Choose a saved note...</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title} ({n.subject})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="quiz-source-text"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Or Enter Topic / Paste Material
              </label>
              <textarea
                id="quiz-source-text"
                rows={4}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="e.g., Cellular respiration Krebs cycle & oxidative phosphorylation..."
                className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-3 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="quiz-difficulty"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Difficulty
                </label>
                <select
                  id="quiz-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as TutorDifficulty)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="quiz-count"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Questions
                </label>
                <select
                  id="quiz-count"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value={4}>4 Questions</option>
                  <option value={6}>6 Questions</option>
                  <option value={8}>8 Questions</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={timedMode}
                onChange={(e) => setTimedMode(e.target.checked)}
                className="rounded border-zinc-300 text-blue-600"
              />
              <span>Enable Timed Practice Mode</span>
            </label>

            <MagneticButton type="submit" disabled={generating} className="w-full justify-center">
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating Quiz...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate AI Quiz</span>
                </>
              )}
            </MagneticButton>
          </form>

          <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Average Quiz Accuracy</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-white tabular-nums">
                {avgScore}%
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {quizAttempts.length} completed assessments logged
            </p>
          </div>
        </LiquidGlassPanel>

        {/* Right: Active Assessment Runner */}
        <LiquidGlassPanel className="lg:col-span-8 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/8 dark:border-white/10 pb-4">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {quizSubject} · {difficulty} · {quizQuestions.length} questions
              </p>
              <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                {quizTitle}
              </h3>
            </div>

            {timedMode && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/80 dark:bg-white/10 px-3.5 py-2 border border-zinc-900/10 dark:border-white/15 font-mono text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>
                  {mins}:{secs}
                </span>
              </div>
            )}
          </div>

          {submittedResult && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/75 dark:bg-blue-950/40 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-display text-lg font-bold text-zinc-900 dark:text-white tabular-nums">
                  Score: {submittedResult.scorePercent}% ({submittedResult.correctCount}/
                  {submittedResult.totalCount} correct)
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                  {submittedResult.scorePercent >= 80
                    ? 'Strong mastery! Review explanations below to lock in edge cases.'
                    : 'Focus on the missed explanations below and re-test in 24 hours.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {submittedResult.totalCount - submittedResult.correctCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setMistakeOnlyView((v) => !v)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm cursor-pointer ${
                        mistakeOnlyView
                          ? 'bg-rose-600 text-white'
                          : 'bg-white dark:bg-white/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {mistakeOnlyView
                        ? 'Show All Questions'
                        : `Review Mistakes (${submittedResult.totalCount - submittedResult.correctCount})`}
                    </button>
                    <button
                      type="button"
                      onClick={handleRetryMissed}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry Missed</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setSubmittedResult(null);
                    setMistakeOnlyView(false);
                    setSecondsLeft(quizQuestions.length * 45);
                    setTimerActive(timedMode);
                  }}
                  className="rounded-xl bg-white dark:bg-white/15 px-4 py-2 text-xs font-semibold text-blue-700 dark:text-white shadow-sm cursor-pointer"
                >
                  Retake Quiz
                </button>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {quizQuestions.map((q, index) => {
              const userVal = answers[q.id] ?? '';
              const resultEntry = submittedResult?.results[index];
              if (mistakeOnlyView && submittedResult && resultEntry?.correct) {
                return null;
              }

              return (
                <div
                  key={q.id}
                  className="border-b border-zinc-900/8 dark:border-white/10 pb-6 last:border-b-0 last:pb-0 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {index + 1}. {q.prompt}
                    </p>
                    <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                      {q.format.replace('_', ' ')}
                    </span>
                  </div>

                  {q.options && q.options.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const selected = userVal === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(submittedResult)}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all cursor-pointer ${
                              selected
                                ? 'border-blue-600 bg-blue-600/12 dark:bg-blue-500/25 text-blue-900 dark:text-white'
                                : 'border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/8 text-zinc-800 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={Boolean(submittedResult)}
                      aria-label={`Answer for question ${index + 1}`}
                      value={userVal}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={
                        q.format === 'fill_blank'
                          ? 'Type the missing word...'
                          : 'Write a concise response...'
                      }
                      className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  )}

                  {submittedResult && resultEntry && (
                    <div
                      className={`rounded-xl p-3 text-xs leading-relaxed ${
                        resultEntry.correct
                          ? 'bg-emerald-50/85 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-rose-50/85 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        {resultEntry.correct ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Correct</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                            <span>Expected: {q.correctAnswer}</span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-zinc-700 dark:text-zinc-200">{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submittedResult && quizQuestions.length > 0 && (
            <div className="flex justify-end pt-2">
              <MagneticButton type="button" onClick={handleSubmitQuiz}>
                Submit Quiz & Grade
              </MagneticButton>
            </div>
          )}
        </LiquidGlassPanel>
      </div>

      {/* Past Quiz Attempts & Mistake Review Log */}
      <LiquidGlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Quiz Score Tracking & Mistake Review ({quizAttempts.length})
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Inspect past assessment scores, missed answers, and explanations to close recurring gaps.
            </p>
          </div>
        </div>

        <div className="divide-y divide-zinc-900/8 dark:divide-white/10">
          {quizAttempts.map((attempt) => {
            const isOpen = expandedAttemptId === attempt.id;
            const mistakes = attempt.missedQuestions ?? [];
            return (
              <div key={attempt.id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {attempt.title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {attempt.subject} · {attempt.difficulty} · {attempt.correctCount}/{attempt.totalCount} correct · {attempt.completedAt}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        attempt.scorePercent >= 80
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {attempt.scorePercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedAttemptId(isOpen ? null : attempt.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                    >
                      <span>{mistakes.length > 0 ? `Mistakes (${mistakes.length})` : 'Summary'}</span>
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-3 space-y-2.5 rounded-2xl bg-white/60 dark:bg-white/5 p-4 border border-zinc-900/8 dark:border-white/10">
                    {mistakes.length === 0 ? (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        {attempt.weakTopics.length > 0
                          ? `Flagged review topics: ${attempt.weakTopics.join(', ')}`
                          : 'Perfect or complete pass with no recorded mistakes.'}
                      </p>
                    ) : (
                      mistakes.map((m, i) => (
                        <div
                          key={`${attempt.id}-m-${i}`}
                          className="rounded-xl border border-rose-200/70 dark:border-rose-500/25 bg-rose-50/55 dark:bg-rose-950/25 p-3 text-xs space-y-1"
                        >
                          <p className="font-semibold text-zinc-900 dark:text-white">
                            {m.topic ? `[${m.topic}] ` : ''}{m.prompt}
                          </p>
                          <p className="text-rose-700 dark:text-rose-300">
                            Your answer: <span className="font-medium">{m.userAnswer}</span> · Expected:{' '}
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">{m.correctAnswer}</span>
                          </p>
                          <p className="text-zinc-600 dark:text-zinc-300">{m.explanation}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </LiquidGlassPanel>
    </div>
  );
}
