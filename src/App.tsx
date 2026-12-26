import React, { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { Sidebar, type WorkspaceView } from "./components/Sidebar";
import { LessonView } from "./components/LessonView";
import { CURRICULUM } from "./data/curriculum";
import { DAY_EXERCISES } from "./data/exercises";
import type { BugHuntProgressState } from "./data/bugHuntData";
import type { DrillProgressState, ReviewRating } from "./data/dailyToolkit";

const PYTHON_BUGHUNT_STORAGE_KEY = "python30days_bughunt_v1";
const XP_PER_BUG = 20;
const DEFAULT_BUGHUNT_STATE: BugHuntProgressState = { solvedIds: [], attemptsById: {} };
const PYTHON_DRILL_STORAGE_KEY = "python30days_commute_drill_v1";
const TOTAL_DRILL_CARDS = 24;
const DEFAULT_DRILL_STATE: DrillProgressState = {
  cards: {},
  totalReviewed: 0,
  totalCorrect: 0,
  drillXp: 0,
  sessionStreak: 0,
  bestSessionStreak: 0,
};

function loadBugHuntState(): BugHuntProgressState {
  if (typeof window === "undefined") return DEFAULT_BUGHUNT_STATE;
  try {
    const raw = localStorage.getItem(PYTHON_BUGHUNT_STORAGE_KEY);
    if (!raw) return DEFAULT_BUGHUNT_STATE;
    const parsed = JSON.parse(raw);
    return {
      solvedIds: Array.isArray(parsed?.solvedIds) ? parsed.solvedIds : [],
      attemptsById: parsed?.attemptsById && typeof parsed.attemptsById === "object" ? parsed.attemptsById : {},
    };
  } catch {
    return DEFAULT_BUGHUNT_STATE;
  }
}

function saveBugHuntState(state: BugHuntProgressState): void {
  try {
    localStorage.setItem(PYTHON_BUGHUNT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function loadDrillState(): DrillProgressState {
  if (typeof window === "undefined") return DEFAULT_DRILL_STATE;
  try {
    const raw = localStorage.getItem(PYTHON_DRILL_STORAGE_KEY);
    if (!raw) return DEFAULT_DRILL_STATE;
    const parsed = JSON.parse(raw) as Partial<DrillProgressState>;
    return {
      cards: parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {},
      totalReviewed: Number(parsed.totalReviewed) || 0,
      totalCorrect: Number(parsed.totalCorrect) || 0,
      drillXp: Number(parsed.drillXp) || 0,
      sessionStreak: Number(parsed.sessionStreak) || 0,
      bestSessionStreak: Number(parsed.bestSessionStreak) || 0,
    };
  } catch {
    return DEFAULT_DRILL_STATE;
  }
}

const AITutor = lazy(() =>
  import("./components/AITutor").then((m) => ({ default: m.AITutor }))
);
const CommuteDrill = lazy(() =>
  import("./components/CommuteDrill").then((m) => ({ default: m.CommuteDrill }))
);
const PocketCheatSheet = lazy(() =>
  import("./components/PocketCheatSheet").then((m) => ({ default: m.PocketCheatSheet }))
);
const BugHuntLab = lazy(() =>
  import("./components/BugHuntLab").then((m) => ({ default: m.BugHuntLab }))
);
const Onboarding = lazy(() =>
  import("./components/Onboarding").then((m) => ({ default: m.Onboarding }))
);
import {
  Menu,
  MessageSquare,
  X,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  PanelRightClose,
  PanelRightOpen,
  Zap,
  BookMarked,
  Bug,
} from "lucide-react";
import { cn } from "./lib/utils";
import { PYTHON_WISDOM } from "./data/wisdom";

const PROGRESS_KEY = "python30days_progress";
const LAST_DAY_KEY = "python30days_last_day";
const QUIZ_KEY = "python30days_quiz_v1";
const LABS_KEY = "python30days_labs_v1";
const STREAK_KEY = "python30days_streak_v1";

interface StreakData {
  current: number;
  best: number;
  lastActiveDate: string;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function bumpStreak(prev: StreakData): StreakData {
  const today = getTodayIso();
  if (prev.lastActiveDate === today) return prev;
  if (!prev.lastActiveDate) {
    return { current: 1, best: Math.max(1, prev.best), lastActiveDate: today };
  }
  const prevMs = new Date(`${prev.lastActiveDate}T00:00:00Z`).getTime();
  const todayMs = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Math.round((todayMs - prevMs) / 86400000);
  const nextCurrent = diffDays === 1 ? prev.current + 1 : 1;
  return {
    current: nextCurrent,
    best: Math.max(prev.best, nextCurrent),
    lastActiveDate: today,
  };
}

function getInitialDay(): number {
  if (typeof window === "undefined") return 1;
  const params = new URLSearchParams(window.location.search);
  const urlDay = Number(params.get("day"));
  if (Number.isInteger(urlDay) && urlDay >= 1 && urlDay <= 30) {
    return urlDay;
  }
  const saved = Number(localStorage.getItem(LAST_DAY_KEY));
  if (Number.isInteger(saved) && saved >= 1 && saved <= 30) {
    return saved;
  }
  return 1;
}

export default function App() {
  const [currentDay, setCurrentDay] = useState<number>(getInitialDay);
  const [completedDays, setCompletedDays] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PROGRESS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(QUIZ_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [passedLabs, setPassedLabs] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(LABS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [streak, setStreak] = useState<StreakData>(() => {
    if (typeof window === "undefined") {
      return { current: 1, best: 1, lastActiveDate: getTodayIso() };
    }
    try {
      const saved = localStorage.getItem(STREAK_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.current === "number") return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return { current: 1, best: 1, lastActiveDate: getTodayIso() };
  });

  const [setupGuideOpen, setSetupGuideOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tutorDrawerOpen, setTutorDrawerOpen] = useState(false);
  const [desktopTutorVisible, setDesktopTutorVisible] = useState(true);
  const [isDesktopXl, setIsDesktopXl] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1280px)").matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktopXl(e.matches);
    setIsDesktopXl(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>(() => {
    if (typeof window === "undefined") return "lesson";
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "drill" || v === "cheatsheet" || v === "bughunt") return v;
    return "lesson";
  });
  const [drillState, setDrillState] = useState<DrillProgressState>(() =>
    loadDrillState()
  );
  const [bugHuntState, setBugHuntState] = useState<BugHuntProgressState>(() =>
    loadBugHuntState()
  );
  const [externalTutorPrompt, setExternalTutorPrompt] = useState<{
    text: string;
    nonce: number;
  } | null>(null);

  // Persist progress, last day, and URL query sync
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(completedDays));
    } catch {
      // Ignore storage error
    }
  }, [completedDays]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_DAY_KEY, String(currentDay));
      const url = new URL(window.location.href);
      url.searchParams.set("day", String(currentDay));
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history/storage error
    }
  }, [currentDay]);

  useEffect(() => {
    try {
      localStorage.setItem(QUIZ_KEY, JSON.stringify(quizAnswers));
    } catch {
      // Ignore storage error
    }
  }, [quizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(LABS_KEY, JSON.stringify(passedLabs));
    } catch {
      // Ignore storage error
    }
  }, [passedLabs]);

  useEffect(() => {
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
    } catch {
      // Ignore storage error
    }
  }, [streak]);

  // Keyboard navigation Alt+ArrowLeft / Alt+ArrowRight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentDay((d) => Math.max(1, d - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentDay((d) => Math.min(30, d + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const touchStreak = () => setStreak((prev) => bumpStreak(prev));

  const handleToggleComplete = (dayId: number) => {
    touchStreak();
    setCompletedDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((id) => id !== dayId)
        : [...prev, dayId].sort((a, b) => a - b)
    );
  };

  const handleSelectQuizAnswer = (questionId: string, optionIndex: number) => {
    touchStreak();
    setQuizAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleLabPassed = (dayId: number) => {
    touchStreak();
    setPassedLabs((prev) =>
      prev.includes(dayId) ? prev : [...prev, dayId].sort((a, b) => a - b)
    );
  };

  const handleDrillReview = (cardId: string, rating: ReviewRating) => {
    touchStreak();
    void import("./data/dailyToolkit").then(({ applySm2Review, saveDrillState }) => {
      setDrillState((prev) => {
        const { next } = applySm2Review(prev, cardId, rating);
        saveDrillState(next);
        return next;
      });
    });
  };

  const handleSolveBug = (bugId: string) => {
    touchStreak();
    setBugHuntState((prev) => {
      if (prev.solvedIds.includes(bugId)) return prev;
      const next: BugHuntProgressState = {
        ...prev,
        solvedIds: [...prev.solvedIds, bugId],
      };
      saveBugHuntState(next);
      return next;
    });
  };

  const handleAttemptBug = (bugId: string) => {
    touchStreak();
    setBugHuntState((prev) => {
      const next: BugHuntProgressState = {
        ...prev,
        attemptsById: {
          ...prev.attemptsById,
          [bugId]: (prev.attemptsById[bugId] ?? 0) + 1,
        },
      };
      saveBugHuntState(next);
      return next;
    });
  };

  const handleSelectDay = (day: number) => {
    setCurrentDay(day);
    setWorkspaceView("lesson");
  };

  const handleExportProgress = () => {
    const payload = {
      app: "30-Days-Of-Python",
      exportedAt: new Date().toISOString(),
      currentDay,
      completedDays,
      passedLabs,
      quizAnswers,
      drillState,
      bugHuntState,
      streak,
      totalXp,
    };
    const json = JSON.stringify(payload, null, 2);
    try {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `30-days-of-python-progress-${getTodayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      void navigator.clipboard?.writeText(json).catch(() => {});
    }
  };

  const handleResetProgress = () => {
    setCompletedDays([]);
    setQuizAnswers({});
    setPassedLabs([]);
    setDrillState(DEFAULT_DRILL_STATE);
    setBugHuntState(DEFAULT_BUGHUNT_STATE);
    setStreak({ current: 1, best: 1, lastActiveDate: getTodayIso() });
    try {
      localStorage.removeItem(PROGRESS_KEY);
      localStorage.removeItem(QUIZ_KEY);
      localStorage.removeItem(LABS_KEY);
      localStorage.removeItem(STREAK_KEY);
      localStorage.removeItem(PYTHON_DRILL_STORAGE_KEY);
      localStorage.removeItem(PYTHON_BUGHUNT_STORAGE_KEY);
      localStorage.removeItem("python30days_code_v1");
    } catch {
      // Ignore storage error
    }
  };

  const handleAskTutor = (prompt: string) => {
    setExternalTutorPrompt({ text: prompt, nonce: Date.now() });
    if (window.innerWidth < 1280) {
      setTutorDrawerOpen(true);
    } else {
      setDesktopTutorVisible(true);
    }
  };

  const quizCorrectTotal = useMemo(() => {
    let total = 0;
    for (const ex of Object.values(DAY_EXERCISES)) {
      for (const q of ex.quiz) {
        if (quizAnswers[q.id] === q.correctIndex) total++;
      }
    }
    return total;
  }, [quizAnswers]);

  const dueDrillCount = useMemo(() => {
    const now = Date.now();
    const snoozed = Object.values(drillState.cards).filter((c) => c.nextReviewAt > now).length;
    return Math.max(0, TOTAL_DRILL_CARDS - snoozed);
  }, [drillState]);

  const totalXp = useMemo(
    () =>
      completedDays.length * 100 +
      passedLabs.length * 25 +
      quizCorrectTotal * 15 +
      drillState.drillXp +
      bugHuntState.solvedIds.length * XP_PER_BUG,
    [
      completedDays.length,
      passedLabs.length,
      quizCorrectTotal,
      drillState.drillXp,
      bugHuntState.solvedIds.length,
    ]
  );

  const activeLesson =
    CURRICULUM.find((l) => l.id === currentDay) || CURRICULUM[0];

  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden font-sans flex-col md:flex-row">
      {setupGuideOpen && (
        <Suspense fallback={null}>
          <Onboarding onClose={() => setSetupGuideOpen(false)} />
        </Suspense>
      )}

      {/* Mobile Top Header (< 768px) */}
      <header className="md:hidden h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-3 shrink-0 z-40">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open curriculum navigation"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-200 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
        >
          <Menu size={22} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/icon.svg"
            alt="30 Days of Python logo"
            width={24}
            height={24}
            className="w-6 h-6 rounded-md shrink-0"
          />
          <span className="text-yellow-400 font-mono text-sm font-bold tracking-tight whitespace-nowrap">
            Day {currentDay}/30
          </span>
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30 whitespace-nowrap">
            {totalXp} XP · {streak.current}d
          </span>
        </div>

        <button
          type="button"
          onClick={() => setTutorDrawerOpen(true)}
          aria-label="Open Python Tutor"
          className="min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center gap-1.5 text-sky-300 hover:text-white rounded-xl hover:bg-slate-800 transition-colors text-xs font-semibold"
        >
          <MessageSquare size={18} aria-hidden="true" />
          <span>Tutor</span>
        </button>
      </header>

      {/* Mobile Sidebar Slide-over (< 768px) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/65 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Curriculum navigation"
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-[85vw] max-w-xs shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar
              currentDay={currentDay}
              setCurrentDay={(day) => {
                handleSelectDay(day);
                setMobileMenuOpen(false);
              }}
              workspaceView={workspaceView}
              setWorkspaceView={(v) => {
                setWorkspaceView(v);
                setMobileMenuOpen(false);
              }}
              dueDrillCount={dueDrillCount}
              solvedBugsCount={bugHuntState.solvedIds.length}
              completedDays={completedDays}
              quizCorrectTotal={quizCorrectTotal}
              totalXp={totalXp}
              streakDays={streak.current}
              onOpenSetupGuide={() => {
                setMobileMenuOpen(false);
                setSetupGuideOpen(true);
              }}
              onExportProgress={handleExportProgress}
              onResetProgress={handleResetProgress}
            />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close curriculum navigation"
              className="absolute top-3.5 right-3.5 min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-800 text-white rounded-xl border border-slate-700"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Tablet & Desktop Persistent Sidebar (>= 768px) */}
      <div className="hidden md:block shrink-0 h-full">
        <Sidebar
          currentDay={currentDay}
          setCurrentDay={handleSelectDay}
          workspaceView={workspaceView}
          setWorkspaceView={setWorkspaceView}
          dueDrillCount={dueDrillCount}
          solvedBugsCount={bugHuntState.solvedIds.length}
          completedDays={completedDays}
          quizCorrectTotal={quizCorrectTotal}
          totalXp={totalXp}
          streakDays={streak.current}
          onOpenSetupGuide={() => setSetupGuideOpen(true)}
          onExportProgress={handleExportProgress}
          onResetProgress={handleResetProgress}
        />
      </div>

      {/* Main Content Column */}
      <main className="flex-1 min-w-0 h-full overflow-hidden relative flex flex-col">
        {/* Top Wisdom & Utility Bar (Tablet & Desktop) */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 h-12 hidden md:flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles
              size={14}
              className="text-amber-500 shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs text-slate-600 truncate font-medium">
              <span className="font-mono uppercase text-[10px] tracking-wider text-slate-400 mr-1.5">
                Zen
              </span>
              {PYTHON_WISDOM[currentDay % PYTHON_WISDOM.length]}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Workspace mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceView === "lesson"}
                onClick={() => setWorkspaceView("lesson")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                  workspaceView === "lesson"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Lesson
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceView === "drill"}
                onClick={() => setWorkspaceView("drill")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1",
                  workspaceView === "drill"
                    ? "bg-slate-900 text-yellow-300 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Zap size={12} aria-hidden="true" />
                <span>5m Drill</span>
                {dueDrillCount > 0 && (
                  <span className="px-1 rounded bg-amber-400/20 text-[10px] font-mono">
                    {dueDrillCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceView === "bughunt"}
                onClick={() => setWorkspaceView("bughunt")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1",
                  workspaceView === "bughunt"
                    ? "bg-slate-900 text-rose-300 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Bug size={12} aria-hidden="true" />
                <span>Bug Hunt</span>
                <span className="px-1 rounded bg-rose-500/20 text-[10px] font-mono">
                  {bugHuntState.solvedIds.length}/15
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceView === "cheatsheet"}
                onClick={() => setWorkspaceView("cheatsheet")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1",
                  workspaceView === "cheatsheet"
                    ? "bg-slate-900 text-sky-300 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <BookMarked size={12} aria-hidden="true" />
                <span>Cheat Sheet</span>
              </button>
            </div>

            {/* Tablet Tutor Drawer Trigger (768px - 1279px) */}
            <button
              type="button"
              onClick={() => setTutorDrawerOpen(true)}
              className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              <MessageSquare size={14} className="text-yellow-400" aria-hidden="true" />
              Tutor
            </button>

            {/* Desktop Tutor Toggle (>= 1280px) */}
            <button
              type="button"
              onClick={() => setDesktopTutorVisible((v) => !v)}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200/70 border border-slate-200 transition-colors"
              title={desktopTutorVisible ? "Hide Python Tutor" : "Show Python Tutor"}
            >
              {desktopTutorVisible ? (
                <>
                  <PanelRightClose size={14} aria-hidden="true" />
                  Hide Tutor
                </>
              ) : (
                <>
                  <PanelRightOpen size={14} aria-hidden="true" />
                  Show Tutor
                </>
              )}
            </button>
          </div>
        </div>

        {workspaceView === "lesson" && (
          <LessonView
            dayId={currentDay}
            isCompleted={completedDays.includes(currentDay)}
            onToggleComplete={handleToggleComplete}
            onSelectDay={handleSelectDay}
            quizAnswers={quizAnswers}
            onSelectQuizAnswer={handleSelectQuizAnswer}
            onAskTutor={handleAskTutor}
            onLabPassed={handleLabPassed}
            onCodeRun={touchStreak}
          />
        )}
        {workspaceView === "drill" && (
          <Suspense fallback={<div className="flex-1 p-8 text-sm text-slate-600">Loading 5-Minute Drill...</div>}>
            <CommuteDrill state={drillState} onReview={handleDrillReview} />
          </Suspense>
        )}
        {workspaceView === "bughunt" && (
          <Suspense fallback={<div className="flex-1 p-8 text-sm text-slate-600">Loading Bug Hunt Lab...</div>}>
            <BugHuntLab
              state={bugHuntState}
              onSolveBug={handleSolveBug}
              onAttemptBug={handleAttemptBug}
            />
          </Suspense>
        )}
        {workspaceView === "cheatsheet" && (
          <Suspense fallback={<div className="flex-1 p-8 text-sm text-slate-600">Loading Cheat Sheet...</div>}>
            <PocketCheatSheet />
          </Suspense>
        )}

        {/* Mobile Bottom Navigation (< 768px) */}
        <div className="md:hidden grid grid-cols-6 gap-0.5 px-1.5 py-1.5 bg-white border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectDay(Math.max(1, currentDay - 1))}
            disabled={workspaceView === "lesson" && currentDay === 1}
            className="flex flex-col items-center justify-center text-slate-700 disabled:opacity-35 min-h-[44px] rounded-xl hover:bg-slate-100 font-semibold text-[10px]"
          >
            <ChevronLeft size={15} aria-hidden="true" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (workspaceView !== "lesson") setWorkspaceView("lesson");
              else setMobileMenuOpen(true);
            }}
            className={cn(
              "flex flex-col items-center justify-center min-h-[44px] rounded-xl font-semibold text-[10px]",
              workspaceView === "lesson"
                ? "text-blue-700 bg-blue-50"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Days</span>
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceView("drill")}
            className={cn(
              "flex flex-col items-center justify-center min-h-[44px] rounded-xl font-semibold text-[10px] relative",
              workspaceView === "drill"
                ? "text-slate-950 bg-yellow-300"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <Zap size={15} aria-hidden="true" />
            <span>Drill</span>
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceView("bughunt")}
            className={cn(
              "flex flex-col items-center justify-center min-h-[44px] rounded-xl font-semibold text-[10px]",
              workspaceView === "bughunt"
                ? "text-white bg-rose-600"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <Bug size={15} aria-hidden="true" />
            <span>Bugs</span>
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceView("cheatsheet")}
            className={cn(
              "flex flex-col items-center justify-center min-h-[44px] rounded-xl font-semibold text-[10px]",
              workspaceView === "cheatsheet"
                ? "text-white bg-slate-900"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <BookMarked size={15} aria-hidden="true" />
            <span>Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectDay(Math.min(30, currentDay + 1))}
            disabled={workspaceView === "lesson" && currentDay === 30}
            className="flex flex-col items-center justify-center text-slate-700 disabled:opacity-35 min-h-[44px] rounded-xl hover:bg-slate-100 font-semibold text-[10px]"
          >
            <ChevronRight size={15} aria-hidden="true" />
            <span>Next</span>
          </button>
        </div>
      </main>

      {/* Mobile & Tablet Tutor Slide-over Drawer (< 1280px) */}
      {tutorDrawerOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/60 xl:hidden"
          onClick={() => setTutorDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Python Tutor"
        >
          <div
            className="absolute right-0 top-0 bottom-0 w-[92vw] sm:w-[390px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Suspense fallback={<div className="h-full bg-slate-900 p-6 text-slate-300 text-sm">Loading Python Tutor...</div>}>
              <AITutor
                lesson={activeLesson}
                externalPrompt={externalTutorPrompt}
                onClose={() => setTutorDrawerOpen(false)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* Desktop Docked Python Tutor (>= 1280px) */}
      {isDesktopXl && desktopTutorVisible && (
        <aside className="hidden xl:block w-[360px] relative z-10 shrink-0 h-full">
          <Suspense fallback={<div className="h-full bg-slate-900 p-6 text-slate-300 text-sm">Loading Python Tutor...</div>}>
            <AITutor
              lesson={activeLesson}
              externalPrompt={externalTutorPrompt}
            />
          </Suspense>
        </aside>
      )}
    </div>
  );
}
