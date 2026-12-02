import React, { useEffect } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Compass } from 'lucide-react';
import { LuminaProvider, useLumina } from './context/LuminaContext';
import { AppShell } from './components/AppShell';
import { AuthGateway } from './components/AuthGateway';
import { CrystalBackdropOrbs, LiquidGlassPanel } from './components/LiquidGlass';
import { DashboardPage } from './pages/DashboardPage';
import { PersonalizationPage } from './pages/PersonalizationPage';
import { ProfilePage } from './pages/ProfilePage';
import { AnalyzeAIPage } from './pages/AnalyzeAIPage';
import { AITutorPage } from './pages/AITutorPage';
import { SmartNotesPage } from './pages/SmartNotesPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { QuizStudioPage } from './pages/QuizStudioPage';
import { StudyPlannerPage } from './pages/StudyPlannerPage';
import { FocusRoomPage } from './pages/FocusRoomPage';
import { PodcastLearningPage } from './pages/PodcastLearningPage';
import { ProgressAnalyticsPage } from './pages/ProgressAnalyticsPage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';
import type { PageId } from './types/lumina';

function ActivePageView() {
  const { authLoading, user, activePage, settings } = useLumina();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activePage]);

  const isMinimalMotion = settings.reducedMotion || settings.animationIntensity === 'Minimal';
  const duration =
    settings.animationIntensity === 'Extreme' ? 0.28 : isMinimalMotion ? 0.01 : 0.18;

  if (authLoading) {
    return (
      <div className="lumina-ambient-bg relative flex min-h-screen items-center justify-center p-6">
        <CrystalBackdropOrbs ambientOpacity={0.65} reducedMotion={isMinimalMotion} />
        <LiquidGlassPanel className="relative z-10 flex items-center gap-4 px-7 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-md [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]">
            <Compass className="h-5 w-5 animate-pulse" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-zinc-900 dark:text-white">
              LUMINA FOCUS
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Restoring your encrypted study environment...
            </p>
          </div>
        </LiquidGlassPanel>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <MotionConfig reducedMotion={isMinimalMotion ? 'always' : 'user'}>
        <AuthGateway />
      </MotionConfig>
    );
  }

  const pages: Record<PageId, React.ReactNode> = {
    dashboard: <DashboardPage />,
    personalization: <PersonalizationPage />,
    analyze: <AnalyzeAIPage />,
    tutor: <AITutorPage />,
    notes: <SmartNotesPage />,
    flashcards: <FlashcardsPage />,
    quiz: <QuizStudioPage />,
    planner: <StudyPlannerPage />,
    focus: <FocusRoomPage />,
    podcast: <PodcastLearningPage />,
    analytics: <ProgressAnalyticsPage />,
    library: <LibraryPage />,
    profile: <ProfilePage />,
    settings: <SettingsPage />,
  };

  return (
    <MotionConfig reducedMotion={isMinimalMotion ? 'always' : 'user'}>
      <div className="relative min-h-screen">
        <CrystalBackdropOrbs
          ambientOpacity={(settings.ambientLighting ?? 70) / 100}
          reducedMotion={isMinimalMotion}
        />
        <AppShell>
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={isMinimalMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isMinimalMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
              transition={{ duration, ease: [0.16, 1, 0.3, 1] }}
            >
              {pages[activePage] || pages.dashboard}
            </motion.div>
          </AnimatePresence>
        </AppShell>
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <LuminaProvider>
      <ActivePageView />
    </LuminaProvider>
  );
}
