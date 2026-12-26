import React, { useMemo, useState } from "react";
import {
  PYTHON_BUG_CHALLENGES,
  XP_PER_BUG,
  computeSideBySideDiff,
  validateEditedFix,
  type BugCategory,
  type BugHuntProgressState,
  type FixValidationResult,
} from "../data/bugHuntData";
import {
  Bug,
  CheckCircle2,
  XCircle,
  Sparkles,
  Code2,
  ListChecks,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  AlertTriangle,
  Terminal,
  Lightbulb,
} from "lucide-react";
import { cn } from "../lib/utils";

interface BugHuntLabProps {
  state: BugHuntProgressState;
  onSolveBug: (bugId: string) => void;
  onAttemptBug: (bugId: string) => void;
}

type FixMode = "pick" | "edit";

export function BugHuntLab({
  state,
  onSolveBug,
  onAttemptBug,
}: BugHuntLabProps) {
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("All");
  const [activeBugId, setActiveBugId] = useState<string>(
    PYTHON_BUG_CHALLENGES[0].id
  );
  const [selectedCategory, setSelectedCategory] = useState<BugCategory | null>(
    null
  );
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [fixMode, setFixMode] = useState<FixMode>("pick");
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [editorCode, setEditorCode] = useState<string>(
    PYTHON_BUG_CHALLENGES[0].buggyCode
  );
  const [editorResult, setEditorResult] = useState<FixValidationResult | null>(
    null
  );
  const [xpFlash, setXpFlash] = useState<string | null>(null);
  const [copiedFix, setCopiedFix] = useState(false);

  const categories = useMemo(() => {
    const uniq = Array.from(
      new Set(PYTHON_BUG_CHALLENGES.map((b) => b.category))
    );
    return ["All", ...uniq];
  }, []);

  const filteredBugs = useMemo(() => {
    return selectedCategoryFilter === "All"
      ? PYTHON_BUG_CHALLENGES
      : PYTHON_BUG_CHALLENGES.filter(
          (b) => b.category === selectedCategoryFilter
        );
  }, [selectedCategoryFilter]);

  const activeBug = useMemo(() => {
    return (
      filteredBugs.find((b) => b.id === activeBugId) ??
      filteredBugs[0] ??
      PYTHON_BUG_CHALLENGES[0]
    );
  }, [filteredBugs, activeBugId]);

  const activeIdx = filteredBugs.findIndex((b) => b.id === activeBug.id);
  const isSolved = state.solvedIds.includes(activeBug.id);
  const categoryVerified =
    isSolved || selectedCategory === activeBug.category;

  const selectBug = (bugId: string) => {
    const target = PYTHON_BUG_CHALLENGES.find((b) => b.id === bugId);
    if (!target) return;
    setActiveBugId(target.id);
    setSelectedCategory(null);
    setCategoryError(null);
    setPickedOptionId(null);
    setEditorCode(target.buggyCode);
    setEditorResult(null);
    setCopiedFix(false);
  };

  const triggerSolveReward = (bugId: string) => {
    const alreadySolved = state.solvedIds.includes(bugId);
    onSolveBug(bugId);
    if (!alreadySolved) {
      setXpFlash(`+${XP_PER_BUG} XP`);
      window.setTimeout(() => setXpFlash(null), 1800);
    }
  };

  const handleCategoryPick = (cat: BugCategory) => {
    setSelectedCategory(cat);
    onAttemptBug(activeBug.id);
    if (cat === activeBug.category) {
      setCategoryError(null);
    } else {
      setCategoryError(
        `Not "${cat}" — inspect the symptom and output closely, then try another root cause.`
      );
    }
  };

  const handlePickFixOption = (optionId: string) => {
    setPickedOptionId(optionId);
    onAttemptBug(activeBug.id);
    const chosen = activeBug.fixOptions.find((o) => o.id === optionId);
    if (chosen?.isCorrect) {
      if (!selectedCategory) setSelectedCategory(activeBug.category);
      setCategoryError(null);
      triggerSolveReward(activeBug.id);
    }
  };

  const handleValidateEdit = () => {
    onAttemptBug(activeBug.id);
    const verdict = validateEditedFix(activeBug, editorCode);
    setEditorResult(verdict);
    if (verdict.passed) {
      if (!selectedCategory) setSelectedCategory(activeBug.category);
      setCategoryError(null);
      triggerSolveReward(activeBug.id);
    }
  };

  const handleCopyFixed = async () => {
    try {
      await navigator.clipboard.writeText(activeBug.fixedCode);
    } catch {
      // ignore restricted clipboard
    }
    setCopiedFix(true);
    window.setTimeout(() => setCopiedFix(false), 1500);
  };

  const diffRows = useMemo(
    () => computeSideBySideDiff(activeBug.buggyCode, activeBug.fixedCode),
    [activeBug.buggyCode, activeBug.fixedCode]
  );

  const solvedCount = state.solvedIds.length;
  const totalBugs = PYTHON_BUG_CHALLENGES.length;
  const bugXp = solvedCount * XP_PER_BUG;
  const pickedOption = activeBug.fixOptions.find((o) => o.id === pickedOptionId);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-rose-700 font-bold">
              <Bug size={13} aria-hidden="true" />
              Interactive Debugging Lab · +{XP_PER_BUG} XP / Bug
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              Python 3 Bug-Hunt Arena
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Diagnose 15 real CPython footguns, apply the minimal fix, and inspect the Before/After diff.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-center min-w-[82px]">
              <div className="text-[10px] font-mono uppercase text-slate-500">
                Solved
              </div>
              <div className="text-sm font-mono font-bold text-slate-900">
                {solvedCount}/{totalBugs}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-center min-w-[92px]">
              <div className="text-[10px] font-mono uppercase text-slate-400">
                Bug XP
              </div>
              <div className="text-sm font-mono font-bold text-yellow-400 flex items-center justify-center gap-1">
                <span>+{bugXp}</span>
                {xpFlash && (
                  <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                    {xpFlash}
                  </span>
                )}
              </div>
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
                setSelectedCategoryFilter(cat);
                const nextList =
                  cat === "All"
                    ? PYTHON_BUG_CHALLENGES
                    : PYTHON_BUG_CHALLENGES.filter((b) => b.category === cat);
                if (nextList.length > 0 && !nextList.some((b) => b.id === activeBug.id)) {
                  selectBug(nextList[0].id);
                }
              }}
              className={cn(
                "min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border transition-colors",
                selectedCategoryFilter === cat
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* 15-Bug Selector Strip */}
        <div
          className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-15 gap-1.5"
          role="listbox"
          aria-label="Select Python bug challenge"
        >
          {filteredBugs.map((bug) => {
            const solved = state.solvedIds.includes(bug.id);
            const active = bug.id === activeBug.id;
            return (
              <button
                key={bug.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => selectBug(bug.id)}
                title={`#${bug.number}: ${bug.title}`}
                className={cn(
                  "min-h-[40px] rounded-xl font-mono text-xs font-bold border transition-all flex items-center justify-center gap-0.5",
                  active &&
                    "bg-slate-900 text-yellow-300 border-slate-900 ring-2 ring-yellow-400/60",
                  !active &&
                    solved &&
                    "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100",
                  !active &&
                    !solved &&
                    "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                )}
              >
                <span>{String(bug.number).padStart(2, "0")}</span>
                {solved && (
                  <CheckCircle2
                    size={11}
                    className={active ? "text-emerald-400" : "text-emerald-600"}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Bug Card */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="px-4 sm:px-6 py-3.5 bg-slate-900 text-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-mono font-bold shrink-0">
                BUG #{String(activeBug.number).padStart(2, "0")}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px] font-mono shrink-0">
                {activeBug.difficulty}
              </span>
              {isSolved && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-mono font-semibold shrink-0">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  Fixed (+{XP_PER_BUG} XP)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => selectBug(filteredBugs[activeIdx - 1].id)}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-mono text-slate-200 inline-flex items-center gap-1"
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={activeIdx >= filteredBugs.length - 1}
                onClick={() => selectBug(filteredBugs[activeIdx + 1].id)}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-mono text-slate-200 inline-flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {/* Title & Symptom */}
            <div className="space-y-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {activeBug.title}
              </h2>
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5">
                <AlertTriangle
                  size={16}
                  className="text-amber-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                  <strong className="font-semibold">Symptom:</strong>{" "}
                  {activeBug.symptom}
                </p>
              </div>
            </div>

            {/* Broken Snippet + Observed vs Expected Output */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <div className="lg:col-span-7 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden min-w-0">
                <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
                    Broken Python 3 Snippet
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    bug_{String(activeBug.number).padStart(2, "0")}.py
                  </span>
                </div>
                <pre className="p-3.5 text-xs sm:text-sm font-mono text-slate-100 overflow-x-auto leading-relaxed">
                  <code>{activeBug.buggyCode}</code>
                </pre>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 gap-3 min-w-0">
                <div className="rounded-xl bg-rose-950/95 border border-rose-800/70 p-3.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-rose-300 font-semibold flex items-center gap-1.5 mb-1.5">
                    <Terminal size={12} aria-hidden="true" />
                    Actual (Buggy) Output
                  </div>
                  <pre className="text-xs font-mono text-rose-100 whitespace-pre-wrap break-words leading-relaxed">
                    {activeBug.buggyOutput}
                  </pre>
                </div>

                <div className="rounded-xl bg-emerald-950/95 border border-emerald-800/70 p-3.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-semibold flex items-center gap-1.5 mb-1.5">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    Expected Output
                  </div>
                  <pre className="text-xs font-mono text-emerald-100 whitespace-pre-wrap break-words leading-relaxed">
                    {activeBug.expectedOutput}
                  </pre>
                </div>
              </div>
            </div>

            {/* Step 1: Identify Bug Category */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-700">
                  Step 1 · Classify Root Cause
                </h3>
                {categoryVerified && (
                  <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Confirmed: {activeBug.category}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeBug.categoryChoices.map((cat) => {
                  const isRight = cat === activeBug.category;
                  const picked = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryPick(cat)}
                      className={cn(
                        "min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-colors flex items-center justify-between gap-2",
                        categoryVerified && isRight
                          ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                          : picked && !isRight
                          ? "bg-rose-50 border-rose-400 text-rose-900"
                          : "bg-slate-50 hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-800"
                      )}
                    >
                      <span>{cat}</span>
                      {categoryVerified && isRight && (
                        <CheckCircle2
                          size={16}
                          className="text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {picked && !isRight && (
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

              {categoryError && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {categoryError}
                </p>
              )}
            </div>

            {/* Step 2: Pick or Edit Minimal Fix */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-700">
                  Step 2 · Apply Minimal Fix
                </h3>
                <div
                  role="tablist"
                  aria-label="Fix input mode"
                  className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={fixMode === "pick"}
                    onClick={() => setFixMode("pick")}
                    className={cn(
                      "min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors",
                      fixMode === "pick"
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <ListChecks size={13} aria-hidden="true" />
                    Pick Patch
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={fixMode === "edit"}
                    onClick={() => setFixMode("edit")}
                    className={cn(
                      "min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors",
                      fixMode === "edit"
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <Code2 size={13} aria-hidden="true" />
                    Edit Code
                  </button>
                </div>
              </div>

              {fixMode === "pick" ? (
                <div className="space-y-2.5">
                  {activeBug.fixOptions.map((opt) => {
                    const chosen = pickedOptionId === opt.id;
                    const highlightCorrect =
                      (chosen && opt.isCorrect) || (isSolved && opt.isCorrect);
                    const highlightWrong = chosen && !opt.isCorrect;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handlePickFixOption(opt.id)}
                        className={cn(
                          "w-full text-left p-3.5 rounded-xl border transition-all space-y-1.5 min-h-[52px]",
                          highlightCorrect
                            ? "bg-emerald-50 border-emerald-400"
                            : highlightWrong
                            ? "bg-rose-50 border-rose-400"
                            : "bg-slate-50 hover:bg-blue-50/70 border-slate-200 hover:border-blue-300"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-900">
                              <span className="font-mono uppercase text-blue-700 mr-1.5">
                                [{opt.id}]
                              </span>
                              {opt.label}
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {opt.patchSummary}
                            </p>
                          </div>
                          {highlightCorrect && (
                            <CheckCircle2
                              size={18}
                              className="text-emerald-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          {highlightWrong && (
                            <XCircle
                              size={18}
                              className="text-rose-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        {(chosen || (isSolved && opt.isCorrect)) && (
                          <p
                            className={cn(
                              "text-xs pt-1.5 border-t leading-relaxed",
                              opt.isCorrect
                                ? "border-emerald-200 text-emerald-900"
                                : "border-rose-200 text-rose-900"
                            )}
                          >
                            {opt.feedback}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
                    <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-300">
                        Edit Python snippet to eliminate the bug
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditorCode(activeBug.buggyCode);
                          setEditorResult(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono text-slate-300 hover:bg-slate-800"
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        Reset
                      </button>
                    </div>
                    <textarea
                      value={editorCode}
                      onChange={(e) => setEditorCode(e.target.value)}
                      rows={Math.max(5, editorCode.split("\n").length + 1)}
                      spellCheck={false}
                      aria-label="Edit Python bug fix code"
                      className="w-full p-3.5 bg-slate-950 text-emerald-300 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleValidateEdit}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Validate Fix
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorCode(activeBug.fixedCode);
                        setEditorResult(null);
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      Load Reference Fix
                    </button>
                  </div>

                  {editorResult && (
                    <div
                      className={cn(
                        "rounded-xl p-3.5 border text-xs sm:text-sm space-y-1.5",
                        editorResult.passed
                          ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                          : "bg-rose-50 border-rose-300 text-rose-950"
                      )}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {editorResult.passed ? (
                          <CheckCircle2 size={16} className="text-emerald-600" aria-hidden="true" />
                        ) : (
                          <XCircle size={16} className="text-rose-600" aria-hidden="true" />
                        )}
                        <span>{editorResult.message}</span>
                      </div>
                      {editorResult.failedHints.length > 0 && (
                        <ul className="list-disc pl-5 space-y-1 text-xs">
                          {editorResult.failedHints.map((hint, idx) => (
                            <li key={idx}>{hint}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Solved Breakdown: Side-by-side Diff + Why Python Does This */}
            {(isSolved || pickedOption?.isCorrect || editorResult?.passed) && (
              <div className="space-y-4 pt-4 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-bold text-emerald-700">
                    <Sparkles size={14} aria-hidden="true" />
                    Before / After Diff &amp; CPython Explanation
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyFixed}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-yellow-300 text-xs font-mono inline-flex items-center gap-1.5"
                  >
                    {copiedFix ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        Copied Fix
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        Copy Fixed Code
                      </>
                    )}
                  </button>
                </div>

                {/* Side-by-side Diff */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-rose-200 bg-slate-950 overflow-hidden min-w-0">
                    <div className="px-3 py-1.5 bg-rose-950/90 border-b border-rose-900 text-[11px] font-mono text-rose-200 font-semibold">
                      − Before (Buggy)
                    </div>
                    <div className="p-2.5 font-mono text-xs overflow-x-auto space-y-0.5">
                      {diffRows
                        .filter((r) => r.type !== "added")
                        .map((row, idx) => (
                          <div
                            key={`l-${idx}`}
                            className={cn(
                              "px-2 py-0.5 rounded whitespace-pre",
                              row.type === "removed"
                                ? "bg-rose-500/20 text-rose-200"
                                : "text-slate-300"
                            )}
                          >
                            <span className="inline-block w-5 text-slate-500 select-none">
                              {row.leftLine ?? ""}
                            </span>
                            <span className="inline-block w-4 select-none">
                              {row.type === "removed" ? "-" : " "}
                            </span>
                            {row.leftText}
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-slate-950 overflow-hidden min-w-0">
                    <div className="px-3 py-1.5 bg-emerald-950/90 border-b border-emerald-900 text-[11px] font-mono text-emerald-200 font-semibold">
                      + After (Minimal Fix)
                    </div>
                    <div className="p-2.5 font-mono text-xs overflow-x-auto space-y-0.5">
                      {diffRows
                        .filter((r) => r.type !== "removed")
                        .map((row, idx) => (
                          <div
                            key={`r-${idx}`}
                            className={cn(
                              "px-2 py-0.5 rounded whitespace-pre",
                              row.type === "added"
                                ? "bg-emerald-500/20 text-emerald-200"
                                : "text-slate-300"
                            )}
                          >
                            <span className="inline-block w-5 text-slate-500 select-none">
                              {row.rightLine ?? ""}
                            </span>
                            <span className="inline-block w-4 select-none">
                              {row.type === "added" ? "+" : " "}
                            </span>
                            {row.rightText}
                          </div>
                        ))}
                    </div>
                  </div>
                </div>

                {/* Why Python Does This */}
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 space-y-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-blue-800 flex items-center gap-1.5">
                    <Lightbulb size={14} aria-hidden="true" />
                    Why Python Does This
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                    {activeBug.whyPythonDoesThis}
                  </p>
                  <p className="text-xs text-slate-700 pt-2 border-t border-blue-200/80">
                    <strong className="text-slate-900">Production Tip:</strong>{" "}
                    {activeBug.proTip}
                  </p>
                </div>

                {activeIdx < filteredBugs.length - 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => selectBug(filteredBugs[activeIdx + 1].id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-yellow-300 font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5"
                    >
                      <span>Next Bug #{filteredBugs[activeIdx + 1].number}</span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
