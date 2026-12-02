import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  FileText,
  Globe,
  HelpCircle,
  History,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { ChatMessage, TutorApproach, TutorDifficulty } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import { ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

const APPROACHES: Array<{ id: TutorApproach; label: string }> = [
  { id: 'step-by-step', label: 'Explain Step-by-Step' },
  { id: 'beginner', label: 'Explain Like I’m a Beginner' },
  { id: 'real-world', label: 'Real-World Examples' },
  { id: 'simplify', label: 'Simplify Complicated Topic' },
  { id: 'compare', label: 'Compare Two Concepts' },
  { id: 'math', label: 'Math Problem Walkthrough' },
  { id: 'science', label: 'Science Intuition' },
  { id: 'history', label: 'Historical Context' },
];

const LANGUAGES = ['English', 'Malay', 'Spanish', 'French', 'German', 'Mandarin', 'Japanese', 'Arabic'];

const GRADE_LEVELS = [
  'High School / IB / A-Level',
  'Undergraduate Honours',
  'Graduate / Research',
  'Exam Prep Sprint',
];

const PROMPT_SUGGESTIONS = [
  'Compare mitosis and meiosis using an everyday analogy.',
  'Walk me step-by-step through solving eigenvalues of a 2×2 matrix.',
  'Why did the Treaty of Versailles reshape European alliances in the 1920s?',
  'Explain quantum tunneling as if I am encountering physics for the first time.',
];

type TutorTaskMode = 'chat' | 'summarize' | 'practice';

export function AITutorPage() {
  const {
    settings,
    subjects,
    notes,
    tutorSessions,
    saveTutorSession,
    deleteTutorSession,
    pendingTutorTopic,
    clearPendingTutorTopic,
  } = useLumina();

  const [difficulty, setDifficulty] = useState<TutorDifficulty>(settings.defaultDifficulty);
  const [approach, setApproach] = useState<TutorApproach>('step-by-step');
  const [language, setLanguage] = useState<string>(settings.defaultLanguage);
  const [subject, setSubject] = useState<string>(subjects[0]?.name || 'Quantum Physics');
  const [gradeLevel, setGradeLevel] = useState<string>(
    settings.academicLevel || 'Undergraduate Honours'
  );
  const [hintFirst, setHintFirst] = useState<boolean>(true);
  const [taskMode, setTaskMode] = useState<TutorTaskMode>('chat');
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');
  const [activeSessionId, setActiveSessionId] = useState<string>(() => `tut-${Date.now()}`);

  const initialGreeting = (subj: string): ChatMessage => ({
    id: 't-welcome',
    role: 'assistant',
    content: `Hello! I am your LUMINA FOCUS AI Tutor for ${subj}. Turn on "Hints Before Answers" to reason step-by-step first, summarize saved notes, or generate practice questions tailored to your grade level.`,
    timestamp: 'Now',
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    initialGreeting(subjects[0]?.name || 'Quantum Physics'),
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (pendingTutorTopic) {
      setSubject(pendingTutorTopic.subject || subjects[0]?.name || 'Quantum Physics');
      setInput(`Help me master this weak topic: ${pendingTutorTopic.prompt}`);
      clearPendingTutorTopic();
    }
  }, [pendingTutorTopic, clearPendingTutorTopic, subjects]);

  const sendMessage = async (
    textToSend: string,
    overrideMode?: TutorTaskMode
  ) => {
    const modeToUse = overrideMode || taskMode;
    if (!textToSend.trim() || loading) return;
    const userMsg: ChatMessage = {
      id: `tu-${Date.now()}`,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await postJson<
        {
          message: string;
          difficulty: TutorDifficulty;
          approach: TutorApproach;
          language: string;
          subject: string;
          gradeLevel: string;
          hintFirst: boolean;
          taskMode: TutorTaskMode;
          history: ChatMessage[];
        },
        { reply: string }
      >('/api/ai/tutor', {
        message: textToSend.trim(),
        difficulty,
        approach,
        language,
        subject,
        gradeLevel,
        hintFirst,
        taskMode: modeToUse,
        history: nextHistory,
      });

      const assistantMsg: ChatMessage = {
        id: `ta-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      const updated = [...nextHistory, assistantMsg];
      setMessages(updated);

      // Auto-persist active conversation once dialogue starts
      const firstUserText = updated.find((m) => m.role === 'user')?.content || `${subject} Tutor`;
      saveTutorSession({
        id: activeSessionId,
        title: firstUserText.slice(0, 44) + (firstUserText.length > 44 ? '…' : ''),
        subject,
        gradeLevel,
        messages: updated,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCurrentSession = () => {
    const firstUser = messages.find((m) => m.role === 'user')?.content;
    const title = firstUser
      ? firstUser.slice(0, 44) + (firstUser.length > 44 ? '…' : '')
      : `${subject} Study Session`;
    saveTutorSession({
      id: activeSessionId,
      title,
      subject,
      gradeLevel,
      messages,
    });
    setSavedNotice('Conversation saved to Tutor History.');
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleLoadSession = (sessionId: string) => {
    const found = tutorSessions.find((s) => s.id === sessionId);
    if (!found) return;
    setActiveSessionId(found.id);
    setSubject(found.subject);
    setGradeLevel(found.gradeLevel);
    setMessages(found.messages);
  };

  const handleStartNewTopic = () => {
    setActiveSessionId(`tut-${Date.now()}`);
    setMessages([initialGreeting(subject)]);
    setTaskMode('chat');
  };

  const handleSummarizeSelectedNote = () => {
    const note = notes.find((n) => n.id === selectedNoteId);
    if (!note) return;
    setSubject(note.subject);
    sendMessage(`Summarize this study note "${note.title}":\n\n${note.content}`, 'summarize');
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {savedNotice && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 px-4 py-2.5 text-xs font-semibold text-blue-900 dark:text-blue-200"
        >
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Controls & Saved History */}
        <div className="lg:col-span-4 space-y-5">
          <LiquidGlassPanel className="p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Tutor Calibration
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Style: {settings.learningPreferences.learningStyle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label
                  htmlFor="tutor-subject"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Subject
                </label>
                <select
                  id="tutor-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.name}>
                      {sub.name}
                    </option>
                  ))}
                  <option value="General Studies">General Studies</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="tutor-grade"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Grade / Academic Level
                </label>
                <select
                  id="tutor-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  {!GRADE_LEVELS.includes(gradeLevel) && (
                    <option value={gradeLevel}>{gradeLevel}</option>
                  )}
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Explanation Depth
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/5 dark:bg-white/8 p-1">
                {(['Beginner', 'Intermediate', 'Advanced'] as TutorDifficulty[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Hints Before Answers Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/60 dark:bg-white/6 px-3.5 py-2.5 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-100">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <span>Give Hints Before Answers</span>
              </span>
              <input
                type="checkbox"
                checked={hintFirst}
                onChange={(e) => setHintFirst(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 text-blue-600"
              />
            </label>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Teaching Approach
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {APPROACHES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setApproach(item.id)}
                    className={`rounded-xl px-2.5 py-2 text-left text-[11px] font-medium transition-colors cursor-pointer ${
                      approach === item.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-white/60 dark:bg-white/8 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="tutor-language"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Tutor Language</span>
              </label>
              <select
                id="tutor-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </LiquidGlassPanel>

          {/* Saved Chat History */}
          <LiquidGlassPanel className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-zinc-900 dark:text-white">
                <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Saved Chat History ({tutorSessions.length})</span>
              </h3>
              <button
                type="button"
                onClick={handleSaveCurrentSession}
                className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-white/10 border border-zinc-900/10 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-white cursor-pointer"
              >
                <BookmarkPlus className="h-3 w-3" />
                <span>Save</span>
              </button>
            </div>

            <ul className="space-y-1.5 max-h-48 overflow-y-auto">
              {tutorSessions.map((sess) => (
                <li key={sess.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSession(sess.id)}
                    className={`min-w-0 flex-1 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      activeSessionId === sess.id
                        ? 'bg-blue-600/12 dark:bg-blue-500/20 text-blue-900 dark:text-white font-semibold'
                        : 'bg-white/60 dark:bg-white/6 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/12'
                    }`}
                  >
                    <p className="truncate">{sess.title}</p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      {sess.subject} · {sess.messages.length} msgs
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete saved chat ${sess.title}`}
                    onClick={() => deleteTutorSession(sess.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </LiquidGlassPanel>
        </div>

        {/* Right Conversation & Study Tools */}
        <LiquidGlassPanel className="lg:col-span-8 flex h-[720px] flex-col p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/8 dark:border-white/10 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                Interactive Socratic Session
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {subject} · {difficulty} · {hintFirst ? 'Hints First On' : 'Full Explanations'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-zinc-900/5 dark:bg-white/8 p-1">
                {(
                  [
                    ['chat', 'Ask & Hints'],
                    ['summarize', 'Summarize Notes'],
                    ['practice', 'Practice Qs'],
                  ] as Array<[TutorTaskMode, string]>
                ).map(([mId, mLabel]) => (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => setTaskMode(mId)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      taskMode === mId
                        ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleStartNewTopic}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                New Topic
              </button>
            </div>
          </div>

          {taskMode === 'summarize' && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/65 dark:bg-white/6 p-3">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <select
                aria-label="Pick a Smart Note to summarize"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
                className="flex-1 min-w-[180px] rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900/75 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="">Choose a Smart Note to summarize...</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title} ({n.subject})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedNoteId || loading}
                onClick={handleSummarizeSelectedNote}
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
              >
                Summarize Note
              </button>
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto py-4 pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'ml-auto bg-blue-600 text-white shadow-sm'
                    : 'mr-auto border border-zinc-900/8 dark:border-white/12 bg-white/85 dark:bg-white/10 text-zinc-800 dark:text-zinc-100'
                }`}
              >
                {msg.content}
              </div>
            ))}
            {loading && (
              <div className="mr-auto flex items-center gap-2 rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/85 dark:bg-white/10 px-4 py-3 text-xs text-zinc-500 dark:text-zinc-300">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
                <span>Preparing guided response...</span>
              </div>
            )}
          </div>

          {/* Quick Actions & Suggested Prompts */}
          <div className="mb-3 flex flex-wrap gap-2">
            {hintFirst && messages.some((m) => m.role === 'user') && (
              <button
                type="button"
                onClick={() => sendMessage('Please reveal the full worked answer now.')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/35 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Reveal Full Solution</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                sendMessage(
                  `Generate 4 practice questions on ${subject} calibrated for ${gradeLevel}.`,
                  'practice'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>Generate Practice Questions</span>
            </button>
            {PROMPT_SUGGESTIONS.slice(0, 1).map((suggestion, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendMessage(suggestion)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer text-left"
              >
                <Sparkles className="h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="line-clamp-1">{suggestion}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-zinc-900/8 dark:border-white/10 pt-4"
          >
            <label htmlFor="tutor-chat-input" className="sr-only">
              Ask your AI tutor a question
            </label>
            <input
              id="tutor-chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                taskMode === 'summarize'
                  ? 'Paste study notes here to summarize...'
                  : taskMode === 'practice'
                    ? 'Enter a topic to generate practice questions...'
                    : 'Ask any math, science, history, or conceptual question...'
              }
              className="flex-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/85 dark:bg-slate-900/75 px-4 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
            />
            <MagneticButton type="submit" disabled={loading || !input.trim()}>
              <Send className="h-4 w-4" />
              <span>
                {taskMode === 'summarize'
                  ? 'Summarize'
                  : taskMode === 'practice'
                    ? 'Generate'
                    : 'Ask Tutor'}
              </span>
            </MagneticButton>
          </form>
        </LiquidGlassPanel>
      </div>
    </div>
  );
}

