import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookMarked,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Compass,
  Crown,
  FileText,
  Headphones,
  Home,
  Layers,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Timer,
  User,
  X,
} from 'lucide-react';
import { useLumina } from '../context/LuminaContext';
import type { PageId } from '../types/lumina';
import { getXpLevelInfo } from '../utils/studyEngine';
import { AchievementIconGlyph, MagneticButton } from './LiquidGlass';

export interface NavItem {
  id: PageId;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home Dashboard', section: 'Workspace', icon: Home },
  { id: 'personalization', label: 'Personalization', section: 'Workspace', icon: Sliders },
  { id: 'analyze', label: 'Analyze AI', section: 'Intelligence', icon: BrainCircuit },
  { id: 'tutor', label: 'AI Tutor', section: 'Intelligence', icon: MessageSquareText },
  { id: 'notes', label: 'Smart Notes', section: 'Study Studio', icon: FileText },
  { id: 'flashcards', label: 'Flashcards', section: 'Study Studio', icon: Layers },
  { id: 'quiz', label: 'Quiz Studio', section: 'Study Studio', icon: CheckSquare },
  { id: 'planner', label: 'Study Planner', section: 'Organization', icon: CalendarClock },
  { id: 'focus', label: 'Focus Room', section: 'Organization', icon: Timer },
  { id: 'podcast', label: 'Podcast Learning', section: 'Audio & Insights', icon: Headphones },
  { id: 'analytics', label: 'Progress Analytics', section: 'Audio & Insights', icon: BarChart3 },
  { id: 'library', label: 'Library', section: 'Vault', icon: BookMarked },
  { id: 'profile', label: 'Personal Profile', section: 'Account', icon: User },
  { id: 'settings', label: 'Account Settings', section: 'Account', icon: Settings },
];

function UserAvatar({
  src,
  name,
  sizeClass = 'h-9 w-9',
}: {
  src?: string | null;
  name: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'L';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-xl object-cover ring-1 ring-black/10 dark:ring-white/20`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]`}
    >
      {initials}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    isGuest,
    xp,
    activePage,
    setActivePage,
    settings,
    updateSettings,
    logout,
    exitGuestToSignUp,
    rewardNotification,
    clearRewardNotification,
    recentXpNotice,
    clearRecentXpNotice,
  } = useLumina();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const levelInfo = getXpLevelInfo(xp);
  const currentItem = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const displayName = user?.fullName || settings.studentName || 'Student';
  const displayLevel = user?.academicLevel || settings.academicLevel || 'Honours Track';
  const avatarSrc = user?.avatarUrl ?? null;

  useEffect(() => {
    if (!recentXpNotice && !rewardNotification) return;
    const t = window.setTimeout(() => {
      clearRecentXpNotice();
      clearRewardNotification();
    }, 4800);
    return () => window.clearTimeout(t);
  }, [recentXpNotice, rewardNotification, clearRecentXpNotice, clearRewardNotification]);

  const isDarkTheme =
    settings.themeMode === 'dark' ||
    (settings.themeMode === 'auto' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleSelectPage = (id: PageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-4 py-5">
      <div>
        <div className="mb-5 flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => handleSelectPage('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
              <Compass className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold text-zinc-900 dark:text-white whitespace-nowrap">
              LUMINA FOCUS
            </span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer ${
                  active
                    ? 'bg-white/95 dark:bg-white/14 text-blue-700 dark:text-white shadow-[0_6px_18px_-6px_var(--accent-glow)] border border-white dark:border-white/15'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-white/60 dark:hover:bg-white/8 hover:text-zinc-950 dark:hover:text-white border border-transparent'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-200'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-5 space-y-2">
        <button
          type="button"
          onClick={() => handleSelectPage('profile')}
          className="flex w-full items-center gap-3 rounded-2xl border border-white/75 dark:border-white/12 bg-white/65 dark:bg-white/8 p-2.5 text-left transition-colors hover:bg-white/90 dark:hover:bg-white/14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
        >
          <UserAvatar src={avatarSrc} name={displayName} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
              {displayName}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              Lv {levelInfo.level} · {levelInfo.xp} XP
            </p>
          </div>
        </button>

        {isGuest && (
          <button
            type="button"
            onClick={exitGuestToSignUp}
            className="flex w-full items-center justify-between rounded-xl border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/85 dark:bg-blue-950/45 px-3 py-2 text-xs font-semibold text-blue-800 dark:text-blue-200 hover:bg-blue-100/80 dark:hover:bg-blue-950/70 transition-colors cursor-pointer"
          >
            <span>Guest · Create Account</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="lumina-ambient-bg min-h-screen text-zinc-900 dark:text-zinc-100">
      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="liquid-glass-sidebar sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
          {renderNavContent()}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-zinc-950/35 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="liquid-glass relative z-10 h-full w-72 overflow-y-auto rounded-none">
              <div className="flex justify-end px-4 pt-4">
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-2 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/5 dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNavContent()}
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Clean 3-Zone Top Bar */}
          <header className="liquid-glass-topbar sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/70 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-zinc-400 dark:text-zinc-500 sm:inline">
                  {currentItem.section}
                </span>
                <span aria-hidden="true" className="hidden text-zinc-300 dark:text-zinc-600 sm:inline">
                  /
                </span>
                <h1 className="font-display truncate text-base font-semibold text-zinc-900 dark:text-white sm:text-lg">
                  {currentItem.label}
                </h1>
              </div>
            </div>

            <div className="hidden items-center gap-5 xl:flex">
              <button
                type="button"
                onClick={() => handleSelectPage('personalization')}
                className="text-sm font-medium text-zinc-600 dark:text-zinc-300 transition-colors hover:text-zinc-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Personalization
              </button>
              <button
                type="button"
                onClick={() => handleSelectPage('tutor')}
                className="text-sm font-medium text-zinc-600 dark:text-zinc-300 transition-colors hover:text-zinc-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                AI Tutor
              </button>
              <button
                type="button"
                onClick={() => handleSelectPage('focus')}
                className="text-sm font-medium text-zinc-600 dark:text-zinc-300 transition-colors hover:text-zinc-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Focus Room
              </button>
              <button
                type="button"
                onClick={() => handleSelectPage('planner')}
                className="text-sm font-medium text-zinc-600 dark:text-zinc-300 transition-colors hover:text-zinc-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Planner
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <MagneticButton
                type="button"
                onClick={() => handleSelectPage('analyze')}
                className="px-3.5 py-2 text-xs sm:text-sm"
              >
                <BrainCircuit className="h-4 w-4" />
                <span className="hidden sm:inline">Analyze Material</span>
                <span className="sm:hidden">Analyze</span>
              </MagneticButton>

              {/* Account Menu */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  aria-label="Open account menu"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-xl border border-zinc-900/10 dark:border-white/15 bg-white/75 dark:bg-white/10 p-1 pr-2.5 text-left transition-colors hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                >
                  <UserAvatar src={avatarSrc} name={displayName} sizeClass="h-8 w-8" />
                  <span className="hidden max-w-[110px] truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:inline">
                    {displayName.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="liquid-glass absolute right-0 mt-2 w-64 rounded-2xl p-2 shadow-xl z-50"
                  >
                    <div className="border-b border-zinc-900/8 dark:border-white/10 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {displayName}
                      </p>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {isGuest ? `Guest Session · ${displayLevel}` : user?.email}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                        <Award className="h-3 w-3" />
                        <span>
                          Level {levelInfo.level} ({levelInfo.title}) · {levelInfo.xp} XP
                        </span>
                      </p>
                    </div>

                    <div className="py-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectPage('profile')}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Personal Profile</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectPage('personalization')}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Sliders className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                        <span>Personalization Centre</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectPage('settings')}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Settings className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                        <span>Account Settings</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          updateSettings({ themeMode: isDarkTheme ? 'light' : 'dark' })
                        }
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          {isDarkTheme ? (
                            <Sun className="h-3.5 w-3.5 text-amber-500" />
                          ) : (
                            <Moon className="h-3.5 w-3.5 text-indigo-600" />
                          )}
                          <span>{isDarkTheme ? 'Switch to Light Glass' : 'Switch to Dark Glass'}</span>
                        </span>
                      </button>
                    </div>

                    <div className="border-t border-zinc-900/8 dark:border-white/10 pt-1.5 space-y-0.5">
                      {isGuest && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            exitGuestToSignUp();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-500/10 cursor-pointer"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                          <span>Create Account to Save</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{isGuest ? 'Exit Guest Session' : 'Secure Logout'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <AnimatePresence mode="wait">
              {(rewardNotification || recentXpNotice) && (
                <motion.div
                  key={rewardNotification?.id || recentXpNotice || 'xp-toast'}
                  initial={{ opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  role="status"
                  className={`mb-5 rounded-2xl border px-4 py-3 shadow-md backdrop-blur-md ${
                    rewardNotification?.leveledUp
                      ? 'border-amber-300/90 dark:border-amber-500/40 bg-gradient-to-r from-amber-50/95 via-blue-50/90 to-violet-50/95 dark:from-amber-950/60 dark:via-slate-900/80 dark:to-violet-950/60 text-zinc-900 dark:text-amber-100'
                      : rewardNotification?.dailyGoalCompleted
                        ? 'border-emerald-200/90 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100'
                        : 'border-blue-200/90 dark:border-blue-500/35 bg-blue-50/90 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white shadow-xs">
                        +{rewardNotification?.xpDelta ?? ''} XP
                      </span>
                      <span>{rewardNotification?.reason || recentXpNotice}</span>

                      {rewardNotification?.dailyGoalCompleted && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/15 dark:bg-emerald-400/20 px-2 py-0.5 text-[11px] text-emerald-800 dark:text-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Daily Goal Completed</span>
                        </span>
                      )}

                      {rewardNotification?.leveledUp && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                          <Crown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>
                            Level Up! Lv {rewardNotification.leveledUp.toLevel} ·{' '}
                            {rewardNotification.leveledUp.title}
                          </span>
                        </span>
                      )}

                      {rewardNotification?.unlockedAchievements.map((badge) => (
                        <span
                          key={badge.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-900 dark:text-violet-200"
                        >
                          <AchievementIconGlyph icon={badge.icon} className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                          <span>Unlocked: {badge.title}</span>
                          <Sparkles className="h-3 w-3 text-violet-500" />
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      aria-label="Dismiss XP notice"
                      onClick={() => {
                        clearRecentXpNotice();
                        clearRewardNotification();
                      }}
                      className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
