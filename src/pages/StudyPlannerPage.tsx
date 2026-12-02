import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { AdaptiveRecommendation, TaskPriority } from '../types/lumina';
import { postJson } from '../utils/apiClient';
import {
  daysUntilDate,
  formatTimePreference,
  sortTasksByPriorityAndDeadline,
} from '../utils/studyEngine';
import { ErrorBanner, LiquidGlassPanel, MagneticButton } from '../components/LiquidGlass';

const WEEK_DAYS: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'> = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

export function StudyPlannerPage() {
  const {
    subjects,
    tasks,
    exams,
    todayIso,
    zonedDayShort,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    rescheduleUnfinishedTasksAction,
    replaceTasksFromAI,
    addExam,
    deleteExam,
    settings,
    quizAttempts,
    recommendations,
    setRecommendations,
    acceptRecommendation,
    rejectRecommendation,
  } = useLumina();

  const defaultSubject = subjects[0]?.name || 'Quantum Physics';
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [day, setDay] = useState('Mon');
  const [timeSlot, setTimeSlot] = useState(settings.studyStartTime || '15:00');
  const [dueDate, setDueDate] = useState(todayIso);
  const [priority, setPriority] = useState<TaskPriority>('High');
  const [kind, setKind] = useState<'Study' | 'Assignment' | 'Revision'>('Study');

  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState(defaultSubject);
  const [examDate, setExamDate] = useState('2026-12-15');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiRationale, setAiRationale] = useState<string | null>(null);
  const [adaptiveBusy, setAdaptiveBusy] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDay, setEditDay] = useState('Mon');
  const [editTimeSlot, setEditTimeSlot] = useState('16:00');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskEditTitle, setTaskEditTitle] = useState('');
  const [taskEditDay, setTaskEditDay] = useState('Mon');
  const [taskEditTimeSlot, setTaskEditTimeSlot] = useState('15:00');
  const [taskEditDueDate, setTaskEditDueDate] = useState(todayIso);
  const [taskEditPriority, setTaskEditPriority] = useState<TaskPriority>('High');
  const [rescheduleToast, setRescheduleToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const orderedTasks = sortTasksByPriorityAndDeadline(tasks);
  const subjectNames = subjects.map((s) => s.name);
  const pendingRecs = recommendations.filter((r) => r.status === 'pending');

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      subject: subject.trim() || defaultSubject,
      day,
      timeSlot,
      dueDate,
      durationMinutes: settings.focusSessionMinutes || 45,
      priority,
      completed: false,
      kind,
    });
    setTitle('');
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim()) return;
    addExam({
      title: examTitle.trim(),
      subject: examSubject.trim() || defaultSubject,
      examDate,
      readinessPercent: 65,
      priority: 'High',
      revisionTargetHours: 10,
      chapters: [],
    });
    setExamTitle('');
  };

  const handleGenerateAiSchedule = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const mergedSubjects = Array.from(
        new Set([...subjectNames, ...exams.map((e) => e.subject)])
      );
      const res = await postJson<
        {
          subjects: string[];
          dailyHours: number;
          exams: typeof exams;
        },
        {
          rationale: string;
          tasks: Array<{
            title: string;
            subject: string;
            day: string;
            timeSlot: string;
            durationMinutes: number;
            priority: TaskPriority;
            kind: 'Study' | 'Assignment' | 'Revision';
          }>;
        }
      >('/api/ai/study-plan', {
        subjects: mergedSubjects,
        dailyHours: Math.max(1, Math.round(settings.dailyStudyGoalMinutes / 60)),
        exams,
      });

      replaceTasksFromAI(
        res.tasks.map((t) => ({
          ...t,
          dueDate: todayIso,
          completed: false,
        }))
      );
      setAiRationale(res.rationale);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI schedule.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRefreshAdaptive = async () => {
    setAdaptiveBusy(true);
    setError(null);
    try {
      const weakTopics = Array.from(new Set(quizAttempts.flatMap((q) => q.weakTopics || [])));
      const res = await postJson<
        Record<string, unknown>,
        { recommendations: Array<Omit<AdaptiveRecommendation, 'id' | 'status'>> }
      >('/api/ai/adaptive-recommendations', {
        subjects,
        exams,
        tasks,
        weeklySchedule: settings.weeklySchedule,
        dailyStudyGoalMinutes: settings.dailyStudyGoalMinutes,
        studyStartTime: settings.studyStartTime,
        studyEndTime: settings.studyEndTime,
        focusSessionMinutes: settings.focusSessionMinutes,
        weakTopics,
        timezone: settings.timezone,
      });
      if (Array.isArray(res.recommendations) && res.recommendations.length > 0) {
        setRecommendations(
          res.recommendations.map((r, i) => ({
            ...r,
            id: `plan-rec-${Date.now()}-${i}`,
            status: 'pending',
          }))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run Adaptive AI optimization.');
    } finally {
      setAdaptiveBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {/* Exam Countdowns & AI Generator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LiquidGlassPanel className="lg:col-span-8 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                Examination Countdowns
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Timezone {settings.timezone} · Window {formatTimePreference(settings.studyStartTime, settings.clockFormat)} –{' '}
                {formatTimePreference(settings.studyEndTime, settings.clockFormat)}
              </p>
            </div>
            <MagneticButton type="button" onClick={handleGenerateAiSchedule} disabled={aiLoading}>
              {aiLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Scheduling...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate AI Schedule</span>
                </>
              )}
            </MagneticButton>
          </div>

          {aiRationale && (
            <p className="rounded-xl bg-blue-50/80 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-500/30">
              {aiRationale}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {exams.map((exam) => {
              const daysLeft = daysUntilDate(exam.examDate, todayIso);
              return (
                <div
                  key={exam.id}
                  className="rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/8 p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {exam.subject}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove exam ${exam.title}`}
                        onClick={() => deleteExam(exam.id)}
                        className="text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 font-display text-sm font-semibold text-zinc-900 dark:text-white">
                      {exam.title}
                    </p>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between border-t border-zinc-900/6 dark:border-white/10 pt-2.5">
                    <span className="font-mono text-lg font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                      {daysLeft >= 0 ? `${daysLeft}d` : 'Past'}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {exam.readinessPercent}% ready
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="lg:col-span-4 p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
            Add Exam Milestone
          </h3>
          <form onSubmit={handleAddExam} className="mt-4 space-y-3">
            <input
              aria-label="Exam Title"
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="Exam title (e.g., Organic Chem Final)"
              className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Exam Subject"
                value={examSubject}
                onChange={(e) => setExamSubject(e.target.value)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {subjectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                aria-label="Exam Date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <MagneticButton type="submit" variant="secondary" className="w-full justify-center text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>Add Exam Countdown</span>
            </MagneticButton>
          </form>
        </LiquidGlassPanel>
      </div>

      {/* LUMINA ADAPTIVE AI Permissioned Recommendations */}
      <LiquidGlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                LUMINA ADAPTIVE AI Suggestions
              </h3>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              AI spots overload risks, rest days, and exam gaps — accept, edit, or reject before any change touches your calendar
            </p>
          </div>
          <MagneticButton type="button" variant="secondary" onClick={handleRefreshAdaptive} disabled={adaptiveBusy}>
            {adaptiveBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing Week...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Rebalance Suggestions</span>
              </>
            )}
          </MagneticButton>
        </div>

        {pendingRecs.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No pending suggestions right now. Click <strong>Rebalance Suggestions</strong> whenever you update exams or weekly availability.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {pendingRecs.map((rec) => {
              const isEditing = editingRecId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-zinc-900/8 dark:border-white/12 bg-white/70 dark:bg-white/6 p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">{rec.title}</p>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">{rec.reason}</p>
                    {rec.suggestedTask && !isEditing && (
                      <p className="font-mono text-[11px] text-blue-700 dark:text-blue-400 tabular-nums">
                        {rec.suggestedTask.day} · {formatTimePreference(rec.suggestedTask.timeSlot, settings.clockFormat)} ·{' '}
                        {rec.suggestedTask.durationMinutes}m
                      </p>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 border-t border-zinc-900/8 dark:border-white/10 pt-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editDay}
                          onChange={(e) => setEditDay(e.target.value)}
                          className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-zinc-900 dark:text-white"
                        >
                          {WEEK_DAYS.map((wd) => (
                            <option key={wd} value={wd}>
                              {wd}
                            </option>
                          ))}
                        </select>
                        <input
                          type="time"
                          value={editTimeSlot}
                          onChange={(e) => setEditTimeSlot(e.target.value)}
                          className="rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-zinc-900 dark:text-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            acceptRecommendation(rec.id, {
                              title: editTitle,
                              day: editDay,
                              timeSlot: editTimeSlot,
                              subject: rec.suggestedTask?.subject || defaultSubject,
                              durationMinutes: rec.suggestedTask?.durationMinutes || 45,
                              priority: rec.suggestedTask?.priority || 'High',
                              kind: rec.suggestedTask?.kind || 'Revision',
                            });
                            setEditingRecId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          <span>Confirm</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRecId(null)}
                          className="text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 border-t border-zinc-900/6 dark:border-white/10 pt-2.5">
                      <button
                        type="button"
                        onClick={() => acceptRecommendation(rec.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecId(rec.id);
                          setEditTitle(rec.suggestedTask?.title || rec.title);
                          setEditDay(rec.suggestedTask?.day || 'Mon');
                          setEditTimeSlot(rec.suggestedTask?.timeSlot || '16:00');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectRecommendation(rec.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </LiquidGlassPanel>

      {/* Weekly Calendar Grid synced with Personalization Availability */}
      <LiquidGlassPanel className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Weekly Study Calendar
            </h3>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Weekly Target: {settings.weeklyGoalHours}h
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {WEEK_DAYS.map((d) => {
            const dayTasks = tasks.filter((t) => t.day.toLowerCase().startsWith(d.toLowerCase()));
            const dayCfg = settings.weeklySchedule.find((w) => w.day === d);
            const isToday = zonedDayShort === d;
            return (
              <div
                key={d}
                className={`rounded-2xl border p-3 min-h-[170px] ${
                  isToday
                    ? 'border-blue-500/40 bg-blue-50/45 dark:bg-blue-950/25'
                    : dayCfg?.isStudyDay === false
                      ? 'border-emerald-500/20 bg-emerald-50/35 dark:bg-emerald-950/15'
                      : 'border-zinc-900/8 dark:border-white/10 bg-white/55 dark:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between border-b border-zinc-900/6 dark:border-white/10 pb-1.5">
                  <p className="font-display text-xs font-semibold text-zinc-800 dark:text-white">
                    {d}
                  </p>
                  <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {dayCfg?.isStudyDay === false ? 'Rest Day' : `${dayCfg?.targetHours ?? 3}h`}
                  </span>
                </div>

                <div className="mt-2 space-y-2">
                  {dayCfg?.isStudyDay &&
                    dayCfg.sessions.map((blk) => (
                      <div
                        key={blk.id}
                        className="rounded-xl border border-blue-200/70 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-950/30 p-2 text-[11px]"
                      >
                        <p className="font-mono text-[10px] text-blue-700 dark:text-blue-300 tabular-nums">
                          {formatTimePreference(blk.startTime, settings.clockFormat)} · {blk.period}
                        </p>
                        <p className="font-medium text-zinc-900 dark:text-white line-clamp-1">
                          {blk.label}
                        </p>
                      </div>
                    ))}

                  {dayTasks.length === 0 && (!dayCfg?.sessions.length || !dayCfg.isStudyDay) ? (
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      {dayCfg?.isStudyDay === false ? 'Recovery & light review' : 'Open block'}
                    </p>
                  ) : (
                    dayTasks.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl bg-white/85 dark:bg-slate-900/75 p-2 text-[11px] shadow-xs border border-white dark:border-white/12"
                      >
                        <p className="font-mono text-[10px] text-blue-700 dark:text-blue-400 tabular-nums">
                          {formatTimePreference(t.timeSlot, settings.clockFormat)}
                        </p>
                        <p
                          className={`font-medium line-clamp-2 ${
                            t.completed
                              ? 'line-through text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-900 dark:text-white'
                          }`}
                        >
                          {t.title}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </LiquidGlassPanel>

      {/* Task & Assignment Creator + Prioritized Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <LiquidGlassPanel className="lg:col-span-4 p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
            Schedule Study Task
          </h3>
          <form onSubmit={handleAddTask} className="mt-4 space-y-3">
            <input
              aria-label="Task Title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Study block or assignment..."
              className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Task Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {subjectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Task Kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'Study' | 'Assignment' | 'Revision')}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="Study">Study</option>
                <option value="Assignment">Assignment</option>
                <option value="Revision">Revision</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Day of Week"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {WEEK_DAYS.map((wd) => (
                  <option key={wd} value={wd}>
                    {wd}
                  </option>
                ))}
              </select>
              <input
                aria-label="Time Slot"
                type="time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-2 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <input
              aria-label="Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <MagneticButton type="submit" className="w-full justify-center">
              <Plus className="h-4 w-4" />
              <span>Add to Schedule</span>
            </MagneticButton>
          </form>
        </LiquidGlassPanel>

        <LiquidGlassPanel className="lg:col-span-8 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Prioritized Assignments & Revision Queue ({orderedTasks.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                const moved = rescheduleUnfinishedTasksAction();
                setRescheduleToast(
                  moved > 0
                    ? `Moved ${moved} overdue unfinished ${moved === 1 ? 'task' : 'tasks'} to upcoming active study days.`
                    : 'All unfinished tasks are already scheduled on today or upcoming dates.'
                );
                window.setTimeout(() => setRescheduleToast(null), 4000);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Reschedule Unfinished Tasks</span>
            </button>
          </div>

          {rescheduleToast && (
            <div
              role="status"
              className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/80 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-medium text-blue-900 dark:text-blue-200"
            >
              {rescheduleToast}
            </div>
          )}

          <ul className="divide-y divide-zinc-900/8 dark:divide-white/10">
            {orderedTasks.map((t) => {
              const isEditingTask = editingTaskId === t.id;
              return (
                <li key={t.id} className="py-3">
                  {isEditingTask ? (
                    <div className="space-y-2.5 rounded-2xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-slate-900/60 p-3.5">
                      <input
                        aria-label="Edit Task Title"
                        type="text"
                        value={taskEditTitle}
                        onChange={(e) => setTaskEditTitle(e.target.value)}
                        className="w-full rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <select
                          aria-label="Edit Task Day"
                          value={taskEditDay}
                          onChange={(e) => setTaskEditDay(e.target.value)}
                          className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-zinc-900 dark:text-white"
                        >
                          {WEEK_DAYS.map((wd) => (
                            <option key={wd} value={wd}>
                              {wd}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label="Edit Task Time"
                          type="time"
                          value={taskEditTimeSlot}
                          onChange={(e) => setTaskEditTimeSlot(e.target.value)}
                          className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-zinc-900 dark:text-white"
                        />
                        <input
                          aria-label="Edit Task Due Date"
                          type="date"
                          value={taskEditDueDate}
                          onChange={(e) => setTaskEditDueDate(e.target.value)}
                          className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-zinc-900 dark:text-white"
                        />
                        <select
                          aria-label="Edit Task Priority"
                          value={taskEditPriority}
                          onChange={(e) => setTaskEditPriority(e.target.value as TaskPriority)}
                          className="rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-zinc-900 dark:text-white"
                        >
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTaskId(null)}
                          className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!taskEditTitle.trim()) return;
                            updateTask(t.id, {
                              title: taskEditTitle.trim(),
                              day: taskEditDay,
                              timeSlot: taskEditTimeSlot,
                              dueDate: taskEditDueDate,
                              priority: taskEditPriority,
                            });
                            setEditingTaskId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save Schedule</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => toggleTask(t.id)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                      >
                        {t.completed ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              t.completed
                                ? 'line-through text-zinc-400 dark:text-zinc-500'
                                : 'text-zinc-900 dark:text-white'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {t.subject} · {t.day} · {t.kind} · {t.priority} Priority ·{' '}
                            {formatTimePreference(t.timeSlot, settings.clockFormat)} · Due {t.dueDate}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit task ${t.title}`}
                          onClick={() => {
                            setEditingTaskId(t.id);
                            setTaskEditTitle(t.title);
                            setTaskEditDay(t.day);
                            setTaskEditTimeSlot(t.timeSlot);
                            setTaskEditDueDate(t.dueDate);
                            setTaskEditPriority(t.priority);
                          }}
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete task ${t.title}`}
                          onClick={() => deleteTask(t.id)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
