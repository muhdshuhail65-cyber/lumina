import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FilePlus2,
  Folder,
  Highlighter,
  Layers,
  Loader2,
  Pin,
  Search,
  Sigma,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { QuizQuestion } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import { ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

export function SmartNotesPage() {
  const { subjects, notes, addNote, updateNote, deleteNote, addFlashcards, launchQuizFromSource } =
    useLumina();

  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('All');
  const [newTag, setNewTag] = useState('');
  const [newEquation, setNewEquation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const folders = useMemo(
    () => ['All', ...Array.from(new Set(notes.map((n) => n.folder)))],
    [notes]
  );

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        const matchesFolder = folderFilter === 'All' || n.folder === folderFilter;
        const q = search.trim().toLowerCase();
        const matchesQuery =
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.subject.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q));
        return matchesFolder && matchesQuery;
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [notes, folderFilter, search]);

  const activeNote = notes.find((n) => n.id === selectedId) ?? filteredNotes[0] ?? notes[0];

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleCreateNote = () => {
    const created = addNote({
      title: 'Untitled Study Note',
      subject: subjects[0]?.name || 'General Studies',
      folder: folderFilter === 'All' ? 'General' : folderFilter,
      tags: ['Draft'],
      content: '',
      equations: [],
      highlights: [],
      attachmentNames: [],
    });
    setSelectedId(created.id);
  };

  const handleInsertFormatting = (snippet: string) => {
    if (!activeNote) return;
    updateNote(activeNote.id, {
      content: `${activeNote.content}${activeNote.content ? '\n' : ''}${snippet}`,
    });
  };

  const handleExportMarkdown = () => {
    if (!activeNote) return;
    const md = `# ${activeNote.title}\nSubject: ${activeNote.subject}\nTags: ${activeNote.tags.join(
      ', '
    )}\n\n${activeNote.content}\n\n## Equations\n${activeNote.equations
      .map((eq) => `- ${eq}`)
      .join('\n')}`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNote.title.toLowerCase().replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported note as Markdown');
  };

  const handleAiSummarize = async () => {
    if (!activeNote || !activeNote.content.trim()) {
      setError('Write some note content before summarizing.');
      return;
    }
    setAiLoading(true);
    setError(null);
    try {
      const res = await postJson<
        { title: string; subject: string; content: string; action: 'summarize' },
        { summary: string }
      >('/api/ai/notes-assist', {
        title: activeNote.title,
        subject: activeNote.subject,
        content: activeNote.content,
        action: 'summarize',
      });
      updateNote(activeNote.id, { aiSummary: res.summary });
      notify('AI summary updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to summarize note.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleConvertToFlashcards = async () => {
    if (!activeNote || !activeNote.content.trim()) {
      setError('Write some note content before generating flashcards.');
      return;
    }
    setAiLoading(true);
    setError(null);
    try {
      const res = await postJson<
        { title: string; subject: string; content: string; action: 'flashcards' },
        { flashcards: Array<{ front: string; back: string }> }
      >('/api/ai/notes-assist', {
        title: activeNote.title,
        subject: activeNote.subject,
        content: activeNote.content,
        action: 'flashcards',
      });
      addFlashcards(
        res.flashcards.map((fc) => ({
          subject: activeNote.subject,
          deck: activeNote.title,
          front: fc.front,
          back: fc.back,
        }))
      );
      notify(`Created ${res.flashcards.length} flashcards in Flashcard Studio`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert note to flashcards.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleConvertToQuiz = async () => {
    if (!activeNote || !activeNote.content.trim()) {
      setError('Write some note content before generating a quiz.');
      return;
    }
    setAiLoading(true);
    setError(null);
    try {
      const res = await postJson<
        { sourceText: string; subject: string; questionCount: number },
        { title: string; questions: QuizQuestion[] }
      >('/api/ai/generate-quiz', {
        sourceText: `${activeNote.title}\n\n${activeNote.content}`,
        subject: activeNote.subject,
        questionCount: 4,
      });
      launchQuizFromSource(res.title || activeNote.title, activeNote.subject, res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz from note.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {toast && (
        <div
          role="status"
          className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 px-4 py-2.5 text-sm font-medium text-blue-900 dark:text-blue-200"
        >
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Folders & Notes List */}
        <LiquidGlassPanel className="lg:col-span-3 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Notebooks
            </h2>
            <button
              type="button"
              onClick={handleCreateNote}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New Note</span>
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              aria-label="Search notes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or tags..."
              className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 py-2 pl-9 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  folderFilter === f
                    ? 'bg-white dark:bg-white/18 text-blue-700 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Folder className="h-3 w-3" />
                <span>{f}</span>
              </button>
            ))}
          </div>

          <ul className="divide-y divide-zinc-900/8 dark:divide-white/10 max-h-[420px] overflow-y-auto">
            {filteredNotes.map((n) => (
              <li key={n.id} className="py-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                    activeNote?.id === n.id
                      ? 'bg-white/90 dark:bg-white/15 shadow-sm border border-white dark:border-white/20'
                      : 'hover:bg-white/50 dark:hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white line-clamp-1">
                      {n.title}
                    </p>
                    {n.pinned && (
                      <Pin className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{n.subject}</p>
                </button>
              </li>
            ))}
          </ul>
        </LiquidGlassPanel>

        {/* Center: Distraction-Free Rich Note Editor */}
        <LiquidGlassPanel className="lg:col-span-6 p-6 space-y-4">
          {activeNote ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/8 dark:border-white/10 pb-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Autosaved · {new Date(activeNote.updatedAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={Boolean(activeNote.pinned)}
                    onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      activeNote.pinned
                        ? 'border-blue-500/40 bg-blue-600 text-white'
                        : 'border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{activeNote.pinned ? 'Pinned' : 'Pin Note'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export</span>
                  </button>
                  {notes.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete note ${activeNote.title}`}
                      onClick={() => deleteNote(activeNote.id)}
                      className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 p-1.5 text-zinc-500 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="note-title" className="sr-only">
                    Note Title
                  </label>
                  <input
                    id="note-title"
                    type="text"
                    value={activeNote.title}
                    onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                    className="font-display w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/70 px-3.5 py-2 text-base font-bold text-zinc-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    aria-label="Note Subject"
                    type="text"
                    list="note-subjects-list"
                    value={activeNote.subject}
                    onChange={(e) => updateNote(activeNote.id, { subject: e.target.value })}
                    placeholder="Subject"
                    className="w-1/2 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/70 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 focus:border-blue-500 focus:outline-none"
                  />
                  <datalist id="note-subjects-list">
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.name} />
                    ))}
                  </datalist>
                  <input
                    aria-label="Note Folder"
                    type="text"
                    value={activeNote.folder}
                    onChange={(e) => updateNote(activeNote.id, { folder: e.target.value })}
                    placeholder="Folder"
                    className="w-1/2 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/70 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-zinc-900/5 dark:bg-white/8 p-1.5">
                <button
                  type="button"
                  onClick={() => handleInsertFormatting('## Section Heading')}
                  className="rounded-lg bg-white/80 dark:bg-white/15 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/25 cursor-pointer"
                >
                  H2
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertFormatting('• Key point: ')}
                  className="rounded-lg bg-white/80 dark:bg-white/15 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/25 cursor-pointer"
                >
                  Bullet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const snippet = 'Important takeaway: ';
                    handleInsertFormatting(snippet);
                    updateNote(activeNote.id, {
                      highlights: [...activeNote.highlights, 'Marked key takeaway in note body'],
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-white/15 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/25 cursor-pointer"
                >
                  <Highlighter className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                  <span>Highlight</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertFormatting('∑ f(x) = lim_{n→∞} ')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-white/15 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/25 cursor-pointer"
                >
                  <Sigma className="h-3 w-3 text-violet-600 dark:text-violet-400" />
                  <span>Equation</span>
                </button>
              </div>

              <textarea
                aria-label="Note body editor"
                rows={11}
                value={activeNote.content}
                onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
                placeholder="Write structured study notes, proofs, or lecture reflections..."
                className="w-full rounded-2xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-4 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
              />

              {/* Tags & Equations */}
              <div className="grid grid-cols-1 gap-4 border-t border-zinc-900/8 dark:border-white/10 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Tags: {activeNote.tags.join(' · ') || 'None'}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTag.trim()) return;
                      updateNote(activeNote.id, { tags: [...activeNote.tags, newTag.trim()] });
                      setNewTag('');
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Add tag..."
                      className="flex-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-white/85 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 border border-zinc-900/10 dark:border-white/15 cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                </div>

                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Equations ({activeNote.equations.length})
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newEquation.trim()) return;
                      updateNote(activeNote.id, {
                        equations: [...activeNote.equations, newEquation.trim()],
                      });
                      setNewEquation('');
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="text"
                      value={newEquation}
                      onChange={(e) => setNewEquation(e.target.value)}
                      placeholder="e.g. E = hf"
                      className="flex-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-1.5 font-mono text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-white/85 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 border border-zinc-900/10 dark:border-white/15 cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a note to begin.</p>
          )}
        </LiquidGlassPanel>

        {/* Right: AI Note Intelligence */}
        <LiquidGlassPanel className="lg:col-span-3 p-5 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              AI Note Actions
            </h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Transform your notes into summaries, flashcards, or quizzes.
            </p>
          </div>

          <div className="space-y-2.5">
            <MagneticButton
              type="button"
              onClick={handleAiSummarize}
              disabled={aiLoading}
              className="w-full justify-center text-xs"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Generate AI Summary</span>
            </MagneticButton>

            <MagneticButton
              type="button"
              variant="secondary"
              onClick={handleConvertToFlashcards}
              disabled={aiLoading}
              className="w-full justify-center text-xs"
            >
              <Layers className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>Convert to Flashcards</span>
            </MagneticButton>

            <MagneticButton
              type="button"
              variant="secondary"
              onClick={handleConvertToQuiz}
              disabled={aiLoading}
              className="w-full justify-center text-xs"
            >
              <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Convert to Quiz</span>
            </MagneticButton>
          </div>

          {activeNote?.aiSummary && (
            <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
              <p className="text-xs font-semibold text-zinc-900 dark:text-white">AI Summary</p>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap">
                {activeNote.aiSummary}
              </p>
            </div>
          )}

          {activeNote && activeNote.equations.length > 0 && (
            <div className="border-t border-zinc-900/8 dark:border-white/10 pt-4">
              <p className="text-xs font-semibold text-zinc-900 dark:text-white">Pinned Equations</p>
              <ul className="mt-2 space-y-1.5">
                {activeNote.equations.map((eq, i) => (
                  <li
                    key={i}
                    className="rounded-lg bg-white/75 dark:bg-slate-900/70 px-2.5 py-1.5 font-mono text-xs text-blue-800 dark:text-blue-300"
                  >
                    {eq}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
