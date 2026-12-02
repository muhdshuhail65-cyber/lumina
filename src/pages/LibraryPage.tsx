import React, { useMemo, useState } from 'react';
import { BrainCircuit, Headphones, Plus, Search, Trash2 } from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { LibraryItem } from '../types/lumina';
import { LiquidGlassPanel, MagneticButton, SafeImage } from '../components/LiquidGlass';

export function LibraryPage() {
  const {
    subjects: userSubjects,
    library,
    addLibraryItem,
    deleteLibraryItem,
    openMaterialInAnalyze,
    openTopicInPodcast,
  } = useLumina();

  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(userSubjects[0]?.name || 'Quantum Physics');
  const [kind, setKind] = useState<LibraryItem['kind']>('PDF');
  const [content, setContent] = useState('');

  const subjects = useMemo(
    () => [
      'All',
      ...Array.from(new Set([...library.map((i) => i.subject), ...userSubjects.map((s) => s.name)])),
    ],
    [library, userSubjects]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return library.filter((item) => {
      const matchSubj = subjectFilter === 'All' || item.subject === subjectFilter;
      const matchQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q);
      return matchSubj && matchQuery;
    });
  }, [library, query, subjectFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    addLibraryItem({
      title: title.trim(),
      subject: subject.trim() || 'General',
      kind,
      pageCount: Math.max(1, Math.ceil(content.length / 400)),
      excerpt: content.trim().slice(0, 120),
      content: content.trim(),
    });
    setTitle('');
    setContent('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <LiquidGlassPanel className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
            Academic Library
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            Central vault for textbooks, PDFs, handwritten scans, and lecture transcripts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              aria-label="Search library"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search materials..."
              className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 py-2 pl-9 pr-3 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <MagneticButton type="button" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" />
            <span>Add Material</span>
          </MagneticButton>
        </div>
      </LiquidGlassPanel>

      <div className="flex flex-wrap gap-1.5">
        {subjects.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSubjectFilter(s)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              subjectFilter === s
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white/75 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {showAdd && (
        <LiquidGlassPanel className="p-6">
          <form onSubmit={handleAdd} className="space-y-4">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Archive New Study Material
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                aria-label="Material Title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title"
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
              <input
                aria-label="Material Subject"
                type="text"
                list="library-subjects-list"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
              <datalist id="library-subjects-list">
                {userSubjects.map((us) => (
                  <option key={us.id} value={us.name} />
                ))}
              </datalist>
              <select
                aria-label="Material Type"
                value={kind}
                onChange={(e) => setKind(e.target.value as LibraryItem['kind'])}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="PDF">PDF</option>
                <option value="Textbook Photo">Textbook Photo</option>
                <option value="Handwritten Notes">Handwritten Notes</option>
                <option value="Transcript">Transcript</option>
                <option value="Study Guide">Study Guide</option>
              </select>
            </div>
            <textarea
              aria-label="Material Content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste document text or key excerpts..."
              className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-3 text-sm text-zinc-900 dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <MagneticButton type="submit">Save to Library</MagneticButton>
            </div>
          </form>
        </LiquidGlassPanel>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <LiquidGlassPanel key={item.id} tilt interactive className="flex flex-col justify-between p-5">
            <div>
              <div className="mb-4 h-36 overflow-hidden rounded-2xl border border-white/80 dark:border-white/12">
                <SafeImage
                  src={item.coverImage}
                  alt={item.title}
                  className="h-full w-full object-cover"
                  fallbackTitle={item.subject}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  {item.subject} · {item.kind}
                </span>
                <span className="tabular-nums">{item.pageCount}p</span>
              </div>
              <h3 className="font-display mt-1.5 text-base font-semibold text-zinc-900 dark:text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 line-clamp-3">
                {item.excerpt}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-zinc-900/6 dark:border-white/10 pt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openMaterialInAnalyze(item.content, item.title, item.subject)}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                  <span>Analyze</span>
                </button>
                <button
                  type="button"
                  onClick={() => openTopicInPodcast(item.title, item.subject, item.content)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>Audio</span>
                </button>
              </div>
              <button
                type="button"
                aria-label={`Delete ${item.title}`}
                onClick={() => deleteLibraryItem(item.id)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </LiquidGlassPanel>
        ))}
      </div>
    </div>
  );
}
