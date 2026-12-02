import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Loader2, Pause, Play, Sparkles, Volume2 } from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { PodcastDialogueLine, PodcastEpisode } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import { ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

export function PodcastLearningPage() {
  const {
    subjects,
    podcasts,
    notes,
    addPodcastEpisode,
    pendingPodcastDraft,
    clearPendingPodcastDraft,
  } = useLumina();

  const [selectedId, setSelectedId] = useState<string>(podcasts[0]?.id ?? '');
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState(subjects[0]?.name || 'Quantum Physics');
  const [sourceText, setSourceText] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeEpisode = podcasts.find((p) => p.id === selectedId) ?? podcasts[0];

  useEffect(() => {
    if (pendingPodcastDraft) {
      setTopic(pendingPodcastDraft.topic);
      setSubject(pendingPodcastDraft.subject);
      setSourceText(pendingPodcastDraft.sourceText);
      clearPendingPodcastDraft();
    }
  }, [pendingPodcastDraft, clearPendingPodcastDraft]);

  useEffect(() => {
    setIsPlaying(false);
    setActiveLineIdx(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [selectedId]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleGeneratePodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const note = notes.find((n) => n.id === selectedNoteId);
    const resolvedTopic = topic.trim() || note?.title || '';
    const resolvedSource = sourceText.trim() || note?.content || '';

    if (!resolvedTopic && !resolvedSource) {
      setError('Enter a topic, paste study text, or choose a Smart Note to generate an episode.');
      return;
    }

    setGenerating(true);
    setError(null);
    try {
      const res = await postJson<
        { topic: string; subject: string; sourceText: string; synthesizeAudio: boolean },
        {
          episode: {
            title: string;
            subject: string;
            summary: string;
            durationLabel: string;
            script: PodcastDialogueLine[];
            audioBase64?: string;
          };
        }
      >('/api/ai/podcast', {
        topic: resolvedTopic,
        subject: note?.subject || subject,
        sourceText: resolvedSource,
        synthesizeAudio: true,
      });

      const created: PodcastEpisode = addPodcastEpisode({
        title: res.episode.title || resolvedTopic,
        subject: res.episode.subject || subject,
        durationLabel: res.episode.durationLabel || '03:20',
        summary: res.episode.summary || '',
        script: res.episode.script || [],
        audioBase64: res.episode.audioBase64,
      });

      setSelectedId(created.id);
      setTopic('');
      setSourceText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate podcast episode.');
    } finally {
      setGenerating(false);
    }
  };

  const handleTogglePlay = () => {
    if (!activeEpisode) return;

    if (activeEpisode.audioBase64 && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.playbackRate = playbackRate;
        audioRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    if (!('speechSynthesis' in window)) return;
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    setIsPlaying(true);
    const lines = activeEpisode.script;
    let idx = activeLineIdx;

    const speakNext = () => {
      if (idx >= lines.length) {
        setIsPlaying(false);
        setActiveLineIdx(0);
        return;
      }
      setActiveLineIdx(idx);
      const utter = new SpeechSynthesisUtterance(lines[idx].text);
      utter.rate = playbackRate;
      utter.pitch = lines[idx].speaker === 'Maya' ? 1.08 : 0.95;
      utter.onend = () => {
        idx += 1;
        speakNext();
      };
      utter.onerror = () => setIsPlaying(false);
      window.speechSynthesis.speak(utter);
    };

    speakNext();
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Generator & Episode Queue */}
        <div className="lg:col-span-5 space-y-6">
          <LiquidGlassPanel className="p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                AI Podcast Learning Studio
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Convert dense lectures or Smart Notes into dual-host audio conversations.
              </p>
            </div>

            <form onSubmit={handleGeneratePodcast} className="space-y-3">
              <div>
                <label
                  htmlFor="pod-note"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Import from Smart Notes (Optional)
                </label>
                <select
                  id="pod-note"
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Choose a note...</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title} ({n.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Podcast Topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Episode topic..."
                  className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
                <input
                  aria-label="Podcast Subject"
                  type="text"
                  list="podcast-subjects-list"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
                <datalist id="podcast-subjects-list">
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.name} />
                  ))}
                </datalist>
              </div>

              <textarea
                aria-label="Additional source context"
                rows={3}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Paste excerpt or key concepts to discuss..."
                className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 p-3 text-xs text-zinc-900 dark:text-zinc-100"
              />

              <MagneticButton type="submit" disabled={generating} className="w-full justify-center">
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Producing Audio Lesson...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate Podcast Episode</span>
                  </>
                )}
              </MagneticButton>
            </form>
          </LiquidGlassPanel>

          <LiquidGlassPanel className="p-6">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Your Study Episodes ({podcasts.length})
            </h3>
            <ul className="mt-3 divide-y divide-zinc-900/8 dark:divide-white/10">
              {podcasts.map((ep) => (
                <li key={ep.id} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(ep.id)}
                    className={`w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                      activeEpisode?.id === ep.id
                        ? 'bg-white/90 dark:bg-white/15 shadow-sm border border-white dark:border-white/20'
                        : 'hover:bg-white/55 dark:hover:bg-white/8'
                    }`}
                  >
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white line-clamp-1">
                      {ep.title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {ep.subject} · {ep.durationLabel} · {ep.audioBase64 ? 'HD AI Voice' : 'Script & Voice'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </LiquidGlassPanel>
        </div>

        {/* Right: Audio Player & Synced Transcript */}
        <LiquidGlassPanel className="lg:col-span-7 p-6 space-y-6">
          {activeEpisode ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-900/8 dark:border-white/10 pb-4">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {activeEpisode.subject} · {activeEpisode.durationLabel} · Hosts: Alex & Maya
                  </p>
                  <h3 className="font-display mt-1 text-xl font-bold text-zinc-900 dark:text-white">
                    {activeEpisode.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                    {activeEpisode.summary}
                  </p>
                </div>
              </div>

              {/* Liquid Glass Audio Console */}
              <div className="rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/75 dark:bg-white/8 p-5 space-y-4">
                {activeEpisode.audioBase64 && (
                  <audio
                    ref={audioRef}
                    src={`data:audio/wav;base64,${activeEpisode.audioBase64}`}
                    onEnded={() => setIsPlaying(false)}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <MagneticButton type="button" onClick={handleTogglePlay}>
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4" />
                          <span>Pause Episode</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          <span>Listen Now</span>
                        </>
                      )}
                    </MagneticButton>

                    <div className="flex items-center gap-1 rounded-xl bg-zinc-900/5 dark:bg-white/10 p-1">
                      {[0.85, 1, 1.25, 1.5].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setPlaybackRate(rate)}
                          className={`rounded-lg px-2 py-1 font-mono text-xs tabular-nums cursor-pointer ${
                            playbackRate === rate
                              ? 'bg-white dark:bg-white/20 text-blue-700 dark:text-white shadow-xs'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Animated Waveform Bars */}
                  <div className="flex h-7 items-center gap-1" aria-hidden="true">
                    {[14, 24, 18, 28, 16, 22, 26, 14, 20].map((h, i) => (
                      <span
                        key={i}
                        className={`w-1 rounded-full bg-gradient-to-t from-blue-600 to-violet-500 transition-all duration-300 ${
                          isPlaying ? 'animate-pulse' : 'opacity-45'
                        }`}
                        style={{ height: `${isPlaying ? h : Math.round(h * 0.5)}px` }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Transcript */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  <Headphones className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Interactive Dialogue Transcript</span>
                </div>
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {activeEpisode.script.map((line, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isPlaying && activeLineIdx === idx
                          ? 'border-blue-300 dark:border-blue-500/40 bg-blue-50/65 dark:bg-blue-950/35'
                          : 'border-zinc-900/6 dark:border-white/10 bg-white/60 dark:bg-white/6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                          <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span>{line.speaker}</span>
                        </span>
                        <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {line.timestamp}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                        {line.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Select or generate an episode to listen.
            </p>
          )}
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
