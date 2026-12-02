import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, RotateCw, Trash2, X } from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { ReviewRating } from '../types/lumina';
import { getDeckStats, getDueCards } from '../utils/studyEngine';
import { LiquidGlassPanel, MagneticButton, ProgressRing } from '../components/LiquidGlass';

export function FlashcardsPage() {
  const {
    subjects: userSubjects,
    flashcards,
    todayIso,
    reviewFlashcard,
    addFlashcards,
    updateFlashcard,
    deleteFlashcard,
  } = useLumina();

  const [subjectFilter, setSubjectFilter] = useState('All');
  const [flipped, setFlipped] = useState(false);
  const [practiceAll, setPracticeAll] = useState(false);
  const [cursorIdx, setCursorIdx] = useState(0);

  // Create card state
  const [showCreator, setShowCreator] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState(userSubjects[0]?.name || 'Quantum Physics');
  const [deck, setDeck] = useState('Core Concepts');

  // Edit card state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editDeck, setEditDeck] = useState('');

  const subjects = useMemo(
    () => ['All', ...Array.from(new Set(flashcards.map((c) => c.subject)))],
    [flashcards]
  );

  const subjectCollections = useMemo(() => {
    const map = new Map<string, { total: number; mastered: number }>();
    for (const c of flashcards) {
      const curr = map.get(c.subject) || { total: 0, mastered: 0 };
      curr.total += 1;
      if (c.difficultyLabel === 'Mastered' || c.difficultyLabel === 'Review') curr.mastered += 1;
      map.set(c.subject, curr);
    }
    return Array.from(map.entries()).map(([name, info]) => ({ name, ...info }));
  }, [flashcards]);

  const filteredCards = useMemo(
    () =>
      flashcards.filter((c) => subjectFilter === 'All' || c.subject === subjectFilter),
    [flashcards, subjectFilter]
  );

  const dueQueue = useMemo(() => {
    const due = getDueCards(filteredCards, todayIso);
    return practiceAll || due.length === 0 ? filteredCards : due;
  }, [filteredCards, todayIso, practiceAll]);

  const stats = useMemo(() => getDeckStats(filteredCards, todayIso), [filteredCards, todayIso]);
  const currentCard = dueQueue[cursorIdx % Math.max(1, dueQueue.length)];

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    reviewFlashcard(currentCard.id, rating);
    setFlipped(false);
    setCursorIdx((prev) => (prev + 1) % Math.max(1, dueQueue.length));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    addFlashcards([
      {
        subject: subject.trim() || 'General',
        deck: deck.trim() || 'Custom Deck',
        front: front.trim(),
        back: back.trim(),
      },
    ]);
    setFront('');
    setBack('');
    setShowCreator(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Stats & Filter Bar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <LiquidGlassPanel className="lg:col-span-8 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Spaced-Repetition Studio
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              SM-2 memory scheduling prioritizes cards right before your forgetting curve dips.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {subjects.map((subj) => {
                const colInfo = subjectCollections.find((sc) => sc.name === subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSubjectFilter(subj);
                      setCursorIdx(0);
                      setFlipped(false);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      subjectFilter === subj
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-white/70 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15'
                    }`}
                  >
                    {subj}
                    {colInfo ? ` (${colInfo.mastered}/${colInfo.total})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPracticeAll((v) => !v)}
              className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
            >
              {practiceAll ? 'Due Cards Only' : 'Practice All Cards'}
            </button>
            <MagneticButton type="button" onClick={() => setShowCreator((v) => !v)}>
              <Plus className="h-4 w-4" />
              <span>Create Card</span>
            </MagneticButton>
          </div>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="lg:col-span-4 p-6 flex items-center justify-between gap-4">
          <div className="space-y-2 text-sm">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Retention Mastery</p>
            <p className="font-display text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
              {stats.due} <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">due today</span>
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
              {stats.mastered} mastered · {stats.total} total cards
            </p>
          </div>
          <ProgressRing percent={stats.retentionRate} size={86} label={`${stats.retentionRate}%`} />
        </LiquidGlassPanel>
      </div>

      {/* Optional Card Creator */}
      {showCreator && (
        <LiquidGlassPanel className="p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Add Manual Flashcard
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="fc-subject" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Subject
                </label>
                <input
                  id="fc-subject"
                  type="text"
                  list="fc-subjects-list"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                />
                <datalist id="fc-subjects-list">
                  {userSubjects.map((us) => (
                    <option key={us.id} value={us.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="fc-deck" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Deck Collection
                </label>
                <input
                  id="fc-deck"
                  type="text"
                  value={deck}
                  onChange={(e) => setDeck(e.target.value)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="fc-front" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Front (Question / Prompt)
                </label>
                <textarea
                  id="fc-front"
                  rows={3}
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="Enter recall question..."
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-3 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="fc-back" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Back (Answer / Explanation)
                </label>
                <textarea
                  id="fc-back"
                  rows={3}
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="Enter concise explanation..."
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-3 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreator(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <MagneticButton type="submit">Save Flashcard</MagneticButton>
            </div>
          </form>
        </LiquidGlassPanel>
      )}

      {/* Active 3D Flip Review Stage */}
      {currentCard ? (
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              {currentCard.subject} · {currentCard.deck} · {currentCard.difficultyLabel}
            </span>
            <span className="tabular-nums">
              Interval: {currentCard.intervalDays}d · Ease: {currentCard.easeFactor.toFixed(2)}
            </span>
          </div>

          <div className="perspective-1200">
            <button
              type="button"
              aria-label={flipped ? 'Show card front' : 'Flip card to reveal answer'}
              onClick={() => setFlipped((f) => !f)}
              className={`preserve-3d relative block h-72 w-full text-left transition-transform duration-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-[24px] ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Face */}
              <div className="liquid-glass backface-hidden absolute inset-0 flex flex-col justify-between rounded-[24px] p-8">
                <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <span>Prompt</span>
                  <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Click to flip</span>
                  </span>
                </div>
                <p className="font-display text-xl font-semibold leading-snug text-zinc-900 dark:text-white text-balance">
                  {currentCard.front}
                </p>
                <span className="text-xs text-zinc-400 dark:text-zinc-500">Active Recall Check</span>
              </div>

              {/* Back Face */}
              <div className="liquid-glass backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-[24px] p-8">
                <div className="flex items-center justify-between text-xs font-medium text-blue-700 dark:text-blue-400">
                  <span>Answer & Intuition</span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Flip back</span>
                  </span>
                </div>
                <p className="text-base leading-relaxed text-zinc-800 dark:text-zinc-100">
                  {currentCard.back}
                </p>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Rate your recall below to schedule next spaced review
                </span>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {(
              [
                ['again', 'Again', '1d · Reset'],
                ['hard', 'Hard', 'Shorter'],
                ['medium', 'Medium', 'Standard'],
                ['easy', 'Easy', 'Extended'],
              ] as Array<[ReviewRating, string, string]>
            ).map(([rating, title, sub]) => (
              <button
                key={rating}
                type="button"
                onClick={() => handleRate(rating)}
                className="liquid-glass-subtle flex flex-col items-center rounded-2xl py-3 px-2 text-center transition-all hover:bg-white dark:hover:bg-white/15 hover:shadow-md cursor-pointer"
              >
                <span className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  {title}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{sub}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <LiquidGlassPanel className="p-8 text-center">
          <p className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
            All cards reviewed for this deck.
          </p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            Switch to Practice All Cards or create a new card above.
          </p>
        </LiquidGlassPanel>
      )}

      {/* Deck Browser */}
      <LiquidGlassPanel className="p-6">
        <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
          Collection Inventory ({filteredCards.length})
        </h3>
        <div className="mt-4 divide-y divide-zinc-900/8 dark:divide-white/10">
          {filteredCards.map((card) => {
            const isEditing = editingId === card.id;
            return (
              <div key={card.id} className="py-3">
                {isEditing ? (
                  <div className="space-y-2.5 rounded-2xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/60 p-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        aria-label="Edit Subject"
                        type="text"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        placeholder="Subject"
                        className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        aria-label="Edit Deck"
                        type="text"
                        value={editDeck}
                        onChange={(e) => setEditDeck(e.target.value)}
                        placeholder="Deck"
                        className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                    <input
                      aria-label="Edit Card Front"
                      type="text"
                      value={editFront}
                      onChange={(e) => setEditFront(e.target.value)}
                      placeholder="Question / Prompt"
                      className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <textarea
                      aria-label="Edit Card Back"
                      rows={2}
                      value={editBack}
                      onChange={(e) => setEditBack(e.target.value)}
                      placeholder="Answer / Explanation"
                      className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 p-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/5 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!editFront.trim() || !editBack.trim()) return;
                          updateFlashcard(card.id, {
                            subject: editSubject.trim() || card.subject,
                            deck: editDeck.trim() || card.deck,
                            front: editFront.trim(),
                            back: editBack.trim(),
                          });
                          setEditingId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900 dark:text-white">{card.front}</p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {card.subject} · {card.deck} · {card.difficultyLabel} · Next review {card.nextReviewDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit flashcard ${card.front}`}
                        onClick={() => {
                          setEditingId(card.id);
                          setEditFront(card.front);
                          setEditBack(card.back);
                          setEditSubject(card.subject);
                          setEditDeck(card.deck);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete flashcard ${card.front}`}
                        onClick={() => deleteFlashcard(card.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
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
