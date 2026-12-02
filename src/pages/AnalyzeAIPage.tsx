import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  BrainCircuit,
  CheckSquare,
  FileText,
  FileUp,
  Headphones,
  Layers,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { AnalysisMode, AnalysisResult, ChatMessage, QuizQuestion } from '../types/lumina';
import { fileToBase64, postJson } from '../utils/apiClient';
import {
  ErrorBanner,
  LiquidGlassPanel,
  MagneticButton,
  MindMapView,
} from '../components/LiquidGlass';

const ANALYSIS_MODES: Array<{ id: AnalysisMode; label: string }> = [
  { id: 'quick', label: 'Quick Analysis' },
  { id: 'deep', label: 'Deep Analysis' },
  { id: 'exam', label: 'Exam Preparation' },
  { id: 'concepts', label: 'Concept Understanding' },
  { id: 'questions', label: 'Important Questions' },
  { id: 'chapters', label: 'Chapter Breakdown' },
  { id: 'revision', label: 'Revision Mode' },
];

type ResultTab =
  | 'overview'
  | 'concepts'
  | 'formulas'
  | 'mindmap'
  | 'chapters'
  | 'practice'
  | 'revision';

export function AnalyzeAIPage() {
  const {
    analyses,
    activeAnalysisId,
    setActiveAnalysisId,
    addAnalysis,
    addNote,
    addFlashcards,
    launchQuizFromSource,
    openTopicInPodcast,
    pendingAnalyzeDraft,
    clearPendingAnalyzeDraft,
    setActivePage,
  } = useLumina();

  const currentAnalysis =
    analyses.find((a) => a.id === activeAnalysisId) ?? analyses[0];

  const [mode, setMode] = useState<AnalysisMode>('deep');
  const [inputText, setInputText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultTab, setResultTab] = useState<ResultTab>('overview');
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Document Q&A Chat
  const [docChat, setDocChat] = useState<ChatMessage[]>([
    {
      id: 'dc-1',
      role: 'assistant',
      content:
        'Ask any question about the currently loaded study material—I can walk through derivations, clarify definitions, or test your recall.',
      timestamp: 'Now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [explainSectionOpen, setExplainSectionOpen] = useState(false);
  const [difficultSectionText, setDifficultSectionText] = useState('');

  useEffect(() => {
    if (pendingAnalyzeDraft) {
      setInputText(pendingAnalyzeDraft.content);
      setUploadedFile(null);
      clearPendingAnalyzeDraft();
    }
  }, [pendingAnalyzeDraft, clearPendingAnalyzeDraft]);

  const notify = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3200);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { base64, textPreview } = await fileToBase64(file);
      if (textPreview) {
        setInputText(textPreview);
        setUploadedFile(null);
      } else {
        setUploadedFile({
          name: file.name,
          mimeType: file.type || 'application/pdf',
          base64,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read file.');
    }
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !uploadedFile) {
      setError('Paste study notes, a lecture transcript, or upload a PDF/image first.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await postJson<
        {
          text: string;
          fileBase64?: string;
          mimeType?: string;
          fileName?: string;
          mode: AnalysisMode;
        },
        { analysis: Omit<AnalysisResult, 'id' | 'mode' | 'createdAt' | 'sourcePreview'> }
      >('/api/ai/analyze', {
        text: inputText.trim(),
        fileBase64: uploadedFile?.base64,
        mimeType: uploadedFile?.mimeType,
        fileName: uploadedFile?.name,
        mode,
      });

      const created: AnalysisResult = {
        ...data.analysis,
        id: `ana-${Date.now()}`,
        mode,
        createdAt: new Date().toISOString().slice(0, 10),
        sourcePreview:
          uploadedFile?.name || inputText.trim().slice(0, 180),
      };

      addAnalysis(created);
      setResultTab('overview');
      setDocChat([
        {
          id: `dc-${Date.now()}`,
          role: 'assistant',
          content: `Analysis ready for "${created.title}". Ask me anything about its concepts, formulas, or exam traps.`,
          timestamp: 'Just now',
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const submitDocQuestion = async (question: string) => {
    const cleanQuestion = question.trim();
    if (!cleanQuestion || chatLoading) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: cleanQuestion,
      timestamp: 'Just now',
    };
    const nextHistory = [...docChat, userMsg];
    setDocChat(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setError(null);

    try {
      const contextStr = `Title: ${currentAnalysis.title}\nSubject: ${currentAnalysis.subject}\nSummary: ${currentAnalysis.summary}\nConcepts: ${currentAnalysis.keyConcepts
        .map((c) => `${c.label}: ${c.summary}`)
        .join('; ')}\nFormulas: ${currentAnalysis.formulas
        .map((f) => `${f.name} (${f.expression})`)
        .join('; ')}\nOriginal Excerpt: ${inputText || currentAnalysis.sourcePreview}`;

      const res = await postJson<
        { documentContext: string; question: string; history: ChatMessage[] },
        { reply: string }
      >('/api/ai/analyze-chat', {
        documentContext: contextStr,
        question: cleanQuestion,
        history: nextHistory,
      });

      setDocChat((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          timestamp: 'Just now',
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document chat failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendDocChat = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitDocQuestion(chatInput);
  };

  const handleExplainDifficultSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const snippet = difficultSectionText.trim();
    if (!snippet) return;
    setExplainSectionOpen(false);
    setDifficultSectionText('');
    await submitDocQuestion(
      `Explain this difficult section step by step in simple terms with a concrete example:\n\n"${snippet}"`
    );
  };

  const handleSaveToNotes = () => {
    addNote({
      title: `${currentAnalysis.title} — Study Guide`,
      subject: currentAnalysis.subject,
      folder: 'Analyze AI Exports',
      tags: ['Analyze AI', currentAnalysis.mode],
      content: `${currentAnalysis.summary}\n\nSimple Intuition:\n${currentAnalysis.simpleExplanation}\n\nRevision Notes:\n${currentAnalysis.revisionNotes
        .map((r) => `• ${r}`)
        .join('\n')}`,
      equations: currentAnalysis.formulas.map((f) => `${f.name}: ${f.expression}`),
      highlights: currentAnalysis.revisionGaps,
      aiSummary: currentAnalysis.summary,
      attachmentNames: uploadedFile ? [uploadedFile.name] : [],
    });
    notify('Saved analysis to Smart Notes');
  };

  const handleSendToFlashcards = () => {
    if (!currentAnalysis.flashcards.length) return;
    addFlashcards(
      currentAnalysis.flashcards.map((fc) => ({
        subject: currentAnalysis.subject,
        deck: currentAnalysis.title,
        front: fc.front,
        back: fc.back,
      }))
    );
    notify(`Added ${currentAnalysis.flashcards.length} flashcards to Flashcard Studio`);
  };

  const handleLaunchQuiz = () => {
    const questions: QuizQuestion[] = currentAnalysis.practiceQuestions.map((pq, i) => ({
      id: `ana-q-${Date.now()}-${i}`,
      format: 'short_answer',
      prompt: pq.question,
      correctAnswer: pq.answer,
      explanation: pq.answer,
    }));
    if (questions.length === 0) return;
    launchQuizFromSource(
      `${currentAnalysis.title} Practice`,
      currentAnalysis.subject,
      questions
    );
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {actionToast && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 px-4 py-2.5 text-sm font-medium text-blue-900 dark:text-blue-200"
        >
          {actionToast}
        </div>
      )}

      {/* Upload & Analysis Mode Studio */}
      <LiquidGlassPanel className="p-6">
        <form onSubmit={handleRunAnalysis} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                PDF & Document Study Assistant
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Upload PDFs, textbook photos, or lecture notes to generate summaries, flashcards, practice quizzes, and section explanations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setInputText(
                    'Thermodynamics Lecture 5: The Carnot cycle represents an idealized reversible heat engine operating between a hot reservoir TH and cold reservoir TC. Efficiency η = 1 - TC/TH sets the upper bound for all heat engines. Entropy ΔS = ∫ dQ_rev / T never decreases for an isolated system.'
                  )
                }
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                Load Sample Lecture
              </button>
              {analyses.length > 1 && (
                <select
                  aria-label="Switch saved analysis"
                  value={currentAnalysis.id}
                  onChange={(e) => setActiveAnalysisId(e.target.value)}
                  className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                >
                  {analyses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* 7 Analysis Modes */}
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Analysis Mode
            </span>
            <div className="flex flex-wrap gap-1.5 rounded-2xl bg-zinc-900/5 dark:bg-white/8 p-1.5">
              {ANALYSIS_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === m.id
                      ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <label htmlFor="analyze-text-input" className="sr-only">
                Study material text or lecture transcript
              </label>
              <textarea
                id="analyze-text-input"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Paste textbook chapters, lecture transcripts, derivations, or study notes here..."
                className="w-full rounded-2xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/70 p-4 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-3">
              <label className="flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-900/15 dark:border-white/20 bg-white/55 dark:bg-white/6 p-4 text-center transition-colors hover:bg-white/85 dark:hover:bg-white/12">
                <FileUp className="mb-1.5 h-5 w-5 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                  {uploadedFile ? uploadedFile.name : 'Upload PDF, Photo, or Notes'}
                </span>
                <span className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  PDF, PNG, JPG, TXT, MD supported
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <MagneticButton type="submit" disabled={loading} className="w-full justify-center">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing Material...</span>
                  </>
                ) : (
                  <>
                    <BrainCircuit className="h-4 w-4" />
                    <span>Analyze Material</span>
                  </>
                )}
              </MagneticButton>
            </div>
          </div>
        </form>
      </LiquidGlassPanel>

      {/* Main Split: Organized Results + Document Q&A Chat */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <LiquidGlassPanel className="lg:col-span-8 p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-900/8 dark:border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{currentAnalysis.subject}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{currentAnalysis.mode} mode</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{currentAnalysis.createdAt}</span>
              </div>
              <h3 className="font-display mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                {currentAnalysis.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToNotes}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Save Note</span>
              </button>
              <button
                type="button"
                onClick={handleSendToFlashcards}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>Add Flashcards</span>
              </button>
              <button
                type="button"
                onClick={handleLaunchQuiz}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Quiz Me</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openTopicInPodcast(
                    currentAnalysis.title,
                    currentAnalysis.subject,
                    currentAnalysis.summary
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                <Headphones className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Podcast</span>
              </button>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-zinc-900/5 dark:bg-white/8 p-1">
            {(
              [
                ['overview', 'Overview'],
                ['concepts', 'Concepts & Terms'],
                ['formulas', 'Formulas'],
                ['mindmap', 'Mind Map'],
                ['chapters', 'Chapters'],
                ['practice', 'Practice & Cards'],
                ['revision', 'Revision'],
              ] as Array<[ResultTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setResultTab(id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  resultTab === id
                    ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {resultTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Executive Summary
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                  {currentAnalysis.summary}
                </p>
              </div>

              <div className="border-t border-zinc-900/8 dark:border-white/10 pt-5">
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Plain-Language Intuition
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                  {currentAnalysis.simpleExplanation}
                </p>
              </div>

              <div className="border-t border-zinc-900/8 dark:border-white/10 pt-5">
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Step-by-Step Breakdown
                </h4>
                <ol className="mt-3 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-200">
                  {currentAnalysis.stepByStep.map((step, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                        0{idx + 1}.
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {resultTab === 'concepts' && (
            <div className="space-y-6">
              <div>
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Key Concepts
                </h4>
                <div className="mt-3 divide-y divide-zinc-900/8 dark:divide-white/10">
                  {currentAnalysis.keyConcepts.map((c) => (
                    <div key={c.id} className="py-3 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-zinc-900 dark:text-white">
                          {c.label}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {c.importance}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{c.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-900/8 dark:border-white/10 pt-5">
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Essential Definitions
                </h4>
                <dl className="mt-3 space-y-3">
                  {currentAnalysis.definitions.map((def, i) => (
                    <div key={i}>
                      <dt className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {def.term}
                      </dt>
                      <dd className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">
                        {def.definition}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}

          {resultTab === 'formulas' && (
            <div className="space-y-4">
              <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                Extracted Formulas & Formalisms
              </h4>
              {currentAnalysis.formulas.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No mathematical formulas were detected in this source material.
                </p>
              ) : (
                <div className="divide-y divide-zinc-900/8 dark:divide-white/10">
                  {currentAnalysis.formulas.map((f, idx) => (
                    <div key={idx} className="py-4 first:pt-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {f.name}
                      </p>
                      <p className="mt-2 rounded-xl bg-white/80 dark:bg-slate-900/80 px-4 py-2.5 font-mono text-sm font-semibold text-blue-800 dark:text-blue-300 border border-zinc-900/8 dark:border-white/15">
                        {f.expression}
                      </p>
                      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{f.meaning}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {resultTab === 'mindmap' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Structured Concept Mind Map
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Visualizing conceptual dependencies extracted from the source
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-900/8 dark:border-white/20 bg-white/85 dark:bg-white/90 p-3">
                <MindMapView
                  concepts={currentAnalysis.keyConcepts}
                  relationships={currentAnalysis.relationships}
                />
              </div>
            </div>
          )}

          {resultTab === 'chapters' && (
            <div className="space-y-5">
              <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                Chapter-Wise Study Guide
              </h4>
              <div className="divide-y divide-zinc-900/8 dark:divide-white/10">
                {currentAnalysis.chapterGuide.map((ch, idx) => (
                  <div key={idx} className="py-4 first:pt-0">
                    <h5 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                      {ch.chapter}
                    </h5>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{ch.takeaway}</p>
                    <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-200">
                      {ch.keyPoints.map((kp, j) => (
                        <li key={j}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {resultTab === 'practice' && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                    Practice Questions
                  </h4>
                  <button
                    type="button"
                    onClick={handleLaunchQuiz}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Open in Quiz Studio →
                  </button>
                </div>
                <div className="mt-3 divide-y divide-zinc-900/8 dark:divide-white/10">
                  {currentAnalysis.practiceQuestions.map((pq, idx) => (
                    <details key={idx} className="group py-3 first:pt-0">
                      <summary className="cursor-pointer list-none text-sm font-medium text-zinc-900 dark:text-white flex items-start justify-between gap-4">
                        <span>
                          {idx + 1}. {pq.question}
                        </span>
                        <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                          {pq.difficulty}
                        </span>
                      </summary>
                      <p className="mt-2 rounded-xl bg-white/75 dark:bg-white/10 p-3 text-sm text-zinc-700 dark:text-zinc-200">
                        {pq.answer}
                      </p>
                    </details>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-900/8 dark:border-white/10 pt-5">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                    Generated Flashcard Previews
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      handleSendToFlashcards();
                      setActivePage('flashcards');
                    }}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Study in Flashcards →
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {currentAnalysis.flashcards.map((fc, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/65 dark:bg-white/8 p-4"
                    >
                      <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Front</p>
                      <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-white">
                        {fc.front}
                      </p>
                      <p className="mt-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        Back
                      </p>
                      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">{fc.back}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {resultTab === 'revision' && (
            <div className="space-y-6">
              <div>
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  High-Yield Revision Notes
                </h4>
                <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
                  {currentAnalysis.revisionNotes.map((note, idx) => (
                    <li key={idx} className="flex gap-2.5">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-zinc-900/8 dark:border-white/10 pt-5">
                <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Areas Requiring Further Revision
                </h4>
                <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
                  {currentAnalysis.revisionGaps.map((gap, idx) => (
                    <li key={idx} className="flex gap-2.5">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                      <span>{gap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </LiquidGlassPanel>

        {/* Right 4 cols: Document Q&A Chat */}
        <LiquidGlassPanel className="lg:col-span-4 flex h-[580px] flex-col p-5">
          <div className="border-b border-zinc-900/8 dark:border-white/10 pb-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                  Document Q&A Chat
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  Grounded in: {currentAnalysis.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExplainSectionOpen((v) => !v)}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-blue-500/25 bg-blue-50/80 dark:bg-blue-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                <span>Explain Section</span>
              </button>
            </div>

            {explainSectionOpen && (
              <form
                onSubmit={handleExplainDifficultSection}
                className="rounded-xl border border-blue-500/20 bg-white/75 dark:bg-slate-900/75 p-2.5 space-y-2"
              >
                <textarea
                  rows={2}
                  value={difficultSectionText}
                  onChange={(e) => setDifficultSectionText(e.target.value)}
                  placeholder="Paste a difficult PDF paragraph or theorem..."
                  className="w-full rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={chatLoading}
                    onClick={() => {
                      setExplainSectionOpen(false);
                      void submitDocQuestion(
                        'Explain the hardest concept or formula in this document step-by-step in plain English.'
                      );
                    }}
                    className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Explain hardest concept
                  </button>
                  <button
                    type="submit"
                    disabled={chatLoading || !difficultSectionText.trim()}
                    className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
                  >
                    Explain Paste
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto py-4 pr-1">
            {docChat.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-6 bg-blue-600 text-white'
                    : 'mr-4 border border-zinc-900/8 dark:border-white/12 bg-white/80 dark:bg-white/10 text-zinc-800 dark:text-zinc-100'
                }`}
              >
                {msg.content}
              </div>
            ))}
            {chatLoading && (
              <div className="mr-4 flex items-center gap-2 rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/80 dark:bg-white/10 px-3.5 py-2.5 text-xs text-zinc-500 dark:text-zinc-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Consulting document...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSendDocChat}
            className="mt-2 flex items-center gap-2 border-t border-zinc-900/8 dark:border-white/10 pt-3"
          >
            <label htmlFor="doc-qa-input" className="sr-only">
              Ask a question about this document
            </label>
            <input
              id="doc-qa-input"
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about a concept or formula..."
              className="flex-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/75 px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send document question"
              disabled={chatLoading || !chatInput.trim()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
