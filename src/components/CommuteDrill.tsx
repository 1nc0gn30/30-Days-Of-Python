import React, { useEffect, useMemo, useState } from "react";
import {
  PYTHON_DRILL_CARDS,
  DrillProgressState,
  ReviewRating,
  getDueCards,
} from "../data/dailyToolkit";
import {
  Zap,
  RotateCw,
  CheckCircle2,
  XCircle,
  Clock,
  Flame,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
} from "lucide-react";
import { cn } from "../lib/utils";

interface CommuteDrillProps {
  state: DrillProgressState;
  onReview: (cardId: string, rating: ReviewRating) => void;
}

type DrillMode = "flashcards" | "quiz";

export function CommuteDrill({ state, onReview }: CommuteDrillProps) {
  const [mode, setMode] = useState<DrillMode>("flashcards");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [practiceAll, setPracticeAll] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [cardOffset, setCardOffset] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastXpFlash, setLastXpFlash] = useState<string | null>(null);

  // 5-minute commute countdown timer (300s)
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);

  useEffect(() => {
    if (!timerActive || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, secondsLeft]);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(PYTHON_DRILL_CARDS.map((c) => c.category)));
    return ["All", ...uniq];
  }, []);

  const filteredDeck = useMemo(() => {
    return selectedCategory === "All"
      ? PYTHON_DRILL_CARDS
      : PYTHON_DRILL_CARDS.filter((c) => c.category === selectedCategory);
  }, [selectedCategory]);

  const dueCards = useMemo(
    () => getDueCards(filteredDeck, state),
    [filteredDeck, state]
  );

  const activeQueue =
    practiceAll || dueCards.length === 0 ? filteredDeck : dueCards;
  const activeCard =
    activeQueue.length > 0
      ? activeQueue[cardOffset % activeQueue.length]
      : null;

  const accuracyPct =
    state.totalReviewed > 0
      ? Math.round((state.totalCorrect / state.totalReviewed) * 100)
      : 100;

  const masteredCount = useMemo(
    () =>
      PYTHON_DRILL_CARDS.filter((c) => (state.cards[c.id]?.box ?? 1) >= 4)
        .length,
    [state.cards]
  );

  const activeBox = activeCard ? state.cards[activeCard.id]?.box ?? 1 : 1;

  const triggerReview = (rating: ReviewRating) => {
    if (!activeCard) return;
    if (!timerActive && secondsLeft > 0) setTimerActive(true);
    onReview(activeCard.id, rating);
    const xpMap: Record<ReviewRating, number> = { again: 5, good: 15, easy: 25 };
    setLastXpFlash(`+${xpMap[rating]} XP`);
    window.setTimeout(() => setLastXpFlash(null), 1100);
    setFlipped(false);
    setSelectedChoice(null);
    setCardOffset((n) => n + 1);
  };

  const handleSelectQuizChoice = (idx: number) => {
    if (!activeCard || selectedChoice !== null) return;
    if (!timerActive && secondsLeft > 0) setTimerActive(true);
    setSelectedChoice(idx);
    const correct = idx === activeCard.correctIndex;
    onReview(activeCard.id, correct ? "good" : "again");
    setLastXpFlash(correct ? "+15 XP" : "+5 XP");
    window.setTimeout(() => setLastXpFlash(null), 1100);
  };

  const handleNextQuizCard = () => {
    setSelectedChoice(null);
    setFlipped(false);
    setCardOffset((n) => n + 1);
  };

  const handleCopySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1400);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header + Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-blue-700 font-bold">
              <Zap size={13} aria-hidden="true" />
              5-Minute Commute Drill · SM-2 Spaced Repetition
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              Python 3 Pocket Mastery Deck
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (secondsLeft === 0) {
                  setSecondsLeft(300);
                  setTimerActive(true);
                } else {
                  setTimerActive((t) => !t);
                }
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
              title="Toggle 5-minute commute timer"
            >
              <Clock size={14} className="text-blue-600" aria-hidden="true" />
              <span>{mins}:{secs}</span>
            </button>

            <div
              role="tablist"
              aria-label="Drill mode"
              className="inline-flex p-1 rounded-xl bg-slate-200/80 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "flashcards"}
                onClick={() => {
                  setMode("flashcards");
                  setFlipped(false);
                  setSelectedChoice(null);
                }}
                className={cn(
                  "min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors",
                  mode === "flashcards"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Flashcards
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "quiz"}
                onClick={() => {
                  setMode("quiz");
                  setFlipped(false);
                  setSelectedChoice(null);
                }}
                className={cn(
                  "min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors",
                  mode === "quiz"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Rapid Quiz
              </button>
            </div>
          </div>
        </div>

        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
              Due Now
            </div>
            <div className="text-lg font-mono font-bold text-blue-700 mt-0.5">
              {dueCards.length}
              <span className="text-xs font-normal text-slate-400">
                /{filteredDeck.length}
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
              Accuracy
            </div>
            <div className="text-lg font-mono font-bold text-emerald-600 mt-0.5">
              {accuracyPct}%
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Flame size={11} className="text-orange-500" aria-hidden="true" />
              Drill Streak
            </div>
            <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
              {state.sessionStreak}
              <span className="text-xs font-normal text-slate-400">
                {" "}
                (best {state.bestSessionStreak})
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
              Drill XP
            </div>
            <div className="text-lg font-mono font-bold text-amber-600 mt-0.5 flex items-center gap-1.5">
              <span>+{state.drillXp}</span>
              {lastXpFlash && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                  {lastXpFlash}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setCardOffset(0);
                setFlipped(false);
                setSelectedChoice(null);
              }}
              className={cn(
                "min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border transition-colors",
                selectedCategory === cat
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* All Caught Up Notice */}
        {dueCards.length === 0 && !practiceAll && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles
                size={18}
                className="text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-emerald-900">
                  All {filteredDeck.length} cards caught up!
                </p>
                <p className="text-xs text-emerald-800/80">
                  Leitner Box 4–5 mastered: {masteredCount}/{PYTHON_DRILL_CARDS.length}. Practice any card anytime below.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPracticeAll(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw size={13} aria-hidden="true" />
              Practice Full Deck
            </button>
          </div>
        )}

        {/* Active Card Stage */}
        {activeCard && (
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            {/* Card Meta Header */}
            <div className="px-4 sm:px-6 py-3 bg-slate-900 text-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-yellow-400/15 text-yellow-300 border border-yellow-400/30 text-[11px] font-mono font-semibold">
                  {activeCard.category}
                </span>
                <span className="text-xs font-mono text-slate-400 truncate">
                  Card {(cardOffset % activeQueue.length) + 1}/{activeQueue.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" title="Leitner mastery box (1-5)">
                <span className="text-[10px] font-mono uppercase text-slate-400">
                  Box {activeBox}/5
                </span>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((b) => (
                    <span
                      key={b}
                      className={cn(
                        "w-2 h-2 rounded-full",
                        b <= activeBox ? "bg-yellow-400" : "bg-slate-700"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                {activeCard.prompt}
              </h2>

              {activeCard.code && (
                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed">
                  <code>{activeCard.code}</code>
                </pre>
              )}

              {/* FLASHCARD MODE */}
              {mode === "flashcards" && (
                <>
                  {!flipped ? (
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="w-full min-h-[52px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <RotateCw size={16} aria-hidden="true" />
                      Tap to Reveal Answer &amp; Idiom
                    </button>
                  ) : (
                    <div className="space-y-4 pt-2 border-t border-slate-100">
                      <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 p-4 space-y-2">
                        <p className="text-xs font-mono uppercase tracking-wider text-blue-700 font-bold">
                          Answer
                        </p>
                        <p className="text-sm text-slate-800 leading-relaxed font-medium">
                          {activeCard.answer}
                        </p>
                        <p className="text-xs text-slate-600 pt-1 border-t border-blue-200/60">
                          <strong className="text-slate-800">Remember:</strong>{" "}
                          {activeCard.gotcha}
                        </p>
                      </div>

                      {activeCard.snippet && (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
                          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                            <span className="text-[10px] font-mono uppercase text-slate-400">
                              Idiomatic Pattern
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopySnippet(activeCard.id, activeCard.snippet!)
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono text-yellow-300 hover:bg-slate-800"
                            >
                              {copiedId === activeCard.id ? (
                                <>
                                  <Check size={12} aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy size={12} aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="p-3.5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                            <code>{activeCard.snippet}</code>
                          </pre>
                        </div>
                      )}

                      {/* SM-2 Rating Buttons */}
                      <div className="grid grid-cols-3 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => triggerReview("again")}
                          className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-semibold text-xs sm:text-sm flex flex-col items-center justify-center"
                        >
                          <span>Again</span>
                          <span className="text-[10px] font-mono text-rose-600">
                            1m · +5 XP
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerReview("good")}
                          className="min-h-[48px] px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-semibold text-xs sm:text-sm flex flex-col items-center justify-center"
                        >
                          <span>Good</span>
                          <span className="text-[10px] font-mono text-blue-600">
                            1–3d · +15 XP
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerReview("easy")}
                          className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold text-xs sm:text-sm flex flex-col items-center justify-center"
                        >
                          <span>Easy</span>
                          <span className="text-[10px] font-mono text-emerald-600">
                            4d+ · +25 XP
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* RAPID QUIZ MODE */}
              {mode === "quiz" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2">
                    {activeCard.choices.map((choice, idx) => {
                      const picked = selectedChoice === idx;
                      const isCorrect = idx === activeCard.correctIndex;
                      const showResult = selectedChoice !== null;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={showResult}
                          onClick={() => handleSelectQuizChoice(idx)}
                          className={cn(
                            "w-full min-h-[48px] text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium transition-colors flex items-center justify-between gap-2",
                            !showResult &&
                              "bg-slate-50 hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-800",
                            showResult &&
                              isCorrect &&
                              "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold",
                            showResult &&
                              picked &&
                              !isCorrect &&
                              "bg-rose-50 border-rose-400 text-rose-900",
                            showResult &&
                              !picked &&
                              !isCorrect &&
                              "bg-slate-50/50 border-slate-200 text-slate-400"
                          )}
                        >
                          <span className="min-w-0 break-words">{choice}</span>
                          {showResult && isCorrect && (
                            <CheckCircle2
                              size={16}
                              className="text-emerald-600 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          {showResult && picked && !isCorrect && (
                            <XCircle
                              size={16}
                              className="text-rose-600 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedChoice !== null && (
                    <div className="rounded-xl bg-slate-900 text-slate-100 p-4 space-y-2.5">
                      <p className="text-xs sm:text-sm leading-relaxed">
                        {activeCard.answer}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-mono text-yellow-300">
                          {activeCard.gotcha}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextQuizCard}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs shrink-0"
                        >
                          Next Card →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
