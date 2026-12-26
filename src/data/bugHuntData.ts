export type BugCategory =
  | "Mutable Default"
  | "Scope & Closures"
  | "Mutation & Aliasing"
  | "Numbers & Equality"
  | "Iteration & Slicing"
  | "Builtins & Exceptions";

export type BugDifficulty = "Core" | "Intermediate" | "Senior";

export interface BugFixOption {
  id: string;
  label: string;
  patchSummary: string;
  code: string;
  isCorrect: boolean;
  feedback: string;
}

export interface PythonBugChallenge {
  id: string;
  number: number;
  title: string;
  difficulty: BugDifficulty;
  category: BugCategory;
  categoryChoices: BugCategory[];
  symptom: string;
  buggyCode: string;
  fixedCode: string;
  buggyOutput: string;
  expectedOutput: string;
  fixOptions: BugFixOption[];
  /** Deterministic validation rules for manual editor mode */
  editorCheck: {
    mustInclude: { pattern: string; hint: string }[];
    mustNotInclude: { pattern: string; hint: string }[];
  };
  whyPythonDoesThis: string;
  proTip: string;
}

export interface BugHuntProgressState {
  solvedIds: string[];
  attemptsById: Record<string, number>;
}

export const PYTHON_BUGHUNT_STORAGE_KEY = "python30days_bughunt_v1";
export const XP_PER_BUG = 20;

export const DEFAULT_BUGHUNT_STATE: BugHuntProgressState = {
  solvedIds: [],
  attemptsById: {},
};

export function loadBugHuntState(): BugHuntProgressState {
  if (typeof window === "undefined") return DEFAULT_BUGHUNT_STATE;
  try {
    const raw = localStorage.getItem(PYTHON_BUGHUNT_STORAGE_KEY);
    if (!raw) return DEFAULT_BUGHUNT_STATE;
    const parsed = JSON.parse(raw);
    return {
      solvedIds: Array.isArray(parsed?.solvedIds)
        ? parsed.solvedIds.filter((x: unknown): x is string => typeof x === "string")
        : [],
      attemptsById:
        parsed?.attemptsById && typeof parsed.attemptsById === "object"
          ? parsed.attemptsById
          : {},
    };
  } catch {
    return DEFAULT_BUGHUNT_STATE;
  }
}

export function saveBugHuntState(state: BugHuntProgressState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PYTHON_BUGHUNT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export interface DiffRow {
  type: "same" | "removed" | "added";
  leftLine: number | null;
  rightLine: number | null;
  leftText: string;
  rightText: string;
}

/**
 * Computes an aligned line-by-line Before/After diff using LCS.
 */
export function computeSideBySideDiff(before: string, after: string): DiffRow[] {
  const a = before.replace(/\r\n/g, "\n").split("\n");
  const b = after.replace(/\r\n/g, "\n").split("\n");
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === b[j]) {
      rows.push({
        type: "same",
        leftLine: i + 1,
        rightLine: j + 1,
        leftText: a[i],
        rightText: b[j],
      });
      i++;
      j++;
    } else if (j < n && (i === m || dp[i][j + 1] >= dp[i + 1][j])) {
      rows.push({
        type: "added",
        leftLine: null,
        rightLine: j + 1,
        leftText: "",
        rightText: b[j],
      });
      j++;
    } else {
      rows.push({
        type: "removed",
        leftLine: i + 1,
        rightLine: null,
        leftText: a[i],
        rightText: "",
      });
      i++;
    }
  }
  return rows;
}

export interface FixValidationResult {
  passed: boolean;
  message: string;
  failedHints: string[];
}

export function validateEditedFix(
  bug: PythonBugChallenge,
  userCode: string
): FixValidationResult {
  const trimmed = userCode.trim();
  if (!trimmed) {
    return {
      passed: false,
      message: "Editor is empty. Restore the snippet and apply the minimal fix.",
      failedHints: ["Code cannot be empty."],
    };
  }

  const failedHints: string[] = [];
  for (const rule of bug.editorCheck.mustNotInclude) {
    const rx = new RegExp(rule.pattern, "m");
    if (rx.test(trimmed)) {
      failedHints.push(rule.hint);
    }
  }
  for (const rule of bug.editorCheck.mustInclude) {
    const rx = new RegExp(rule.pattern, "m");
    if (!rx.test(trimmed)) {
      failedHints.push(rule.hint);
    }
  }

  if (failedHints.length === 0) {
    return {
      passed: true,
      message: `Bug #${bug.number} fixed cleanly! All deterministic invariants passed.`,
      failedHints: [],
    };
  }

  return {
    passed: false,
    message: `Not quite yet — ${failedHints.length} check${failedHints.length > 1 ? "s" : ""} remaining.`,
    failedHints,
  };
}

export const PYTHON_BUG_CHALLENGES: PythonBugChallenge[] = [
  {
    id: "bug-01-mutable-default",
    number: 1,
    title: "Shared Mutable Default List",
    difficulty: "Core",
    category: "Mutable Default",
    categoryChoices: [
      "Mutable Default",
      "Scope & Closures",
      "Iteration & Slicing",
      "Numbers & Equality",
    ],
    symptom:
      "Calling add_tag('python') and then add_tag('api') leaks 'python' into the second call's list.",
    buggyCode: `def add_tag(tag, tags=[]):
    tags.append(tag)
    return tags

print(add_tag("python"))
print(add_tag("api"))`,
    fixedCode: `def add_tag(tag, tags=None):
    if tags is None:
        tags = []
    tags.append(tag)
    return tags

print(add_tag("python"))
print(add_tag("api"))`,
    buggyOutput: `['python']\n['python', 'api']`,
    expectedOutput: `['python']\n['api']`,
    fixOptions: [
      {
        id: "a",
        label: "Use tags=None sentinel and initialize inside body",
        patchSummary: "Default to None, allocate [] when tags is None",
        code: `def add_tag(tag, tags=None):
    if tags is None:
        tags = []
    tags.append(tag)
    return tags

print(add_tag("python"))
print(add_tag("api"))`,
        isCorrect: true,
        feedback:
          "Exact idiomatic fix: None is immutable, so each call with no argument allocates a fresh list.",
      },
      {
        id: "b",
        label: "Call tags.clear() at the top of add_tag",
        patchSummary: "Clears caller-supplied lists too!",
        code: `def add_tag(tag, tags=[]):
    tags.clear()
    tags.append(tag)
    return tags`,
        isCorrect: false,
        feedback:
          "Destroys any existing list passed explicitly by a caller like add_tag('b', existing_tags).",
      },
      {
        id: "c",
        label: "Change default to tags=list()",
        patchSummary: "Still evaluated once at def time",
        code: `def add_tag(tag, tags=list()):
    tags.append(tag)
    return tags`,
        isCorrect: false,
        feedback:
          "list() is still evaluated once when the def statement executes, producing the exact same shared list.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "tags\\s*=\\s*None", hint: "Set the default parameter to `tags=None`." },
        { pattern: "tags\\s+is\\s+None", hint: "Check `if tags is None:` before creating a new list." },
        { pattern: "tags\\s*=\\s*(\\[\\]|list\\(\\))", hint: "Allocate a fresh list `tags = []` inside the function." },
      ],
      mustNotInclude: [
        { pattern: "def\\s+add_tag\\([^)]*=\\s*(\\[\\]|list\\(\\))", hint: "Remove the mutable default list from the `def` signature." },
      ],
    },
    whyPythonDoesThis:
      "In Python, `def` is an executable statement. Default argument expressions are evaluated ONCE when the function object is created and stored on `func.__defaults__` — never re-evaluated per call. Mutating that default object persists across every subsequent call.",
    proTip: "For dataclasses, use `field(default_factory=list)` for the exact same reason.",
  },
  {
    id: "bug-02-late-binding-closure",
    number: 2,
    title: "Late-Binding Closure in Loop",
    difficulty: "Intermediate",
    category: "Scope & Closures",
    categoryChoices: [
      "Scope & Closures",
      "Mutable Default",
      "Mutation & Aliasing",
      "Builtins & Exceptions",
    ],
    symptom:
      "Every multiplier function in the list multiplies by 3 instead of 0, 1, 2, 3.",
    buggyCode: `multipliers = [lambda x: x * i for i in range(4)]
results = [fn(10) for fn in multipliers]
print(results)`,
    fixedCode: `multipliers = [lambda x, i=i: x * i for i in range(4)]
results = [fn(10) for fn in multipliers]
print(results)`,
    buggyOutput: `[30, 30, 30, 30]`,
    expectedOutput: `[0, 10, 20, 30]`,
    fixOptions: [
      {
        id: "a",
        label: "Bind loop variable via default parameter `i=i`",
        patchSummary: "Captures current iteration value at lambda creation time",
        code: `multipliers = [lambda x, i=i: x * i for i in range(4)]
results = [fn(10) for fn in multipliers]
print(results)`,
        isCorrect: true,
        feedback:
          "Binding `i=i` captures the current integer value when each lambda is defined instead of looking up `i` later.",
      },
      {
        id: "b",
        label: "Replace range(4) with list(range(4))",
        patchSummary: "Does not change closure lookup timing",
        code: `multipliers = [lambda x: x * i for i in list(range(4))]`,
        isCorrect: false,
        feedback:
          "All four lambdas still close over the same cell variable `i`, whose final value is 3.",
      },
      {
        id: "c",
        label: "Use a for-loop appending lambdas instead of a comprehension",
        patchSummary: "Still exhibits late binding",
        code: `multipliers = []
for i in range(4):
    multipliers.append(lambda x: x * i)`,
        isCorrect: false,
        feedback:
          "Both comprehensions and `for` loops bind closures by reference, not value.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(i\\s*=\\s*i|functools\\.partial|partial\\()", hint: "Capture each iteration's value with `lambda x, i=i:` or `functools.partial`." },
      ],
      mustNotInclude: [
        { pattern: "lambda\\s+x\\s*:\\s*x\\s*\\*\\s*i", hint: "The lambda still references the late-bound loop variable `i` without binding it." },
      ],
    },
    whyPythonDoesThis:
      "Python closures capture variables (cell references), not snapshots of values. When `fn(10)` runs after the loop finishes, every lambda looks up `i` in the enclosing scope where `i` now holds its final value, `3`.",
    proTip: "`functools.partial(operator.mul, i)` is an even cleaner alternative when you don't want an extra default parameter exposed.",
  },
  {
    id: "bug-03-shallow-matrix-aliasing",
    number: 3,
    title: "Aliased Rows via `[[0] * 3] * 3`",
    difficulty: "Core",
    category: "Mutation & Aliasing",
    categoryChoices: [
      "Mutation & Aliasing",
      "Iteration & Slicing",
      "Mutable Default",
      "Numbers & Equality",
    ],
    symptom:
      "Updating `grid[0][1] = 9` unexpectedly mutates column 1 in ALL three rows.",
    buggyCode: `grid = [[0] * 3] * 3
grid[0][1] = 9
print(grid)`,
    fixedCode: `grid = [[0] * 3 for _ in range(3)]
grid[0][1] = 9
print(grid)`,
    buggyOutput: `[[0, 9, 0], [0, 9, 0], [0, 9, 0]]`,
    expectedOutput: `[[0, 9, 0], [0, 0, 0], [0, 0, 0]]`,
    fixOptions: [
      {
        id: "a",
        label: "Use a list comprehension to allocate independent row lists",
        patchSummary: "[[0] * 3 for _ in range(3)]",
        code: `grid = [[0] * 3 for _ in range(3)]
grid[0][1] = 9
print(grid)`,
        isCorrect: true,
        feedback:
          "Each iteration constructs a distinct inner list object, so mutating row 0 never touches rows 1 or 2.",
      },
      {
        id: "b",
        label: "Wrap the outer list in `list(...)`",
        patchSummary: "Shallow copy still aliases inner rows",
        code: `grid = list([[0] * 3] * 3)
grid[0][1] = 9`,
        isCorrect: false,
        feedback:
          "`list(...)` only shallow-copies the outer container; all 3 inner row references remain identical.",
      },
      {
        id: "c",
        label: "Call `grid.copy()` before mutating",
        patchSummary: "Shallow copy keeps identical inner list pointers",
        code: `grid = ([[0] * 3] * 3).copy()
grid[0][1] = 9`,
        isCorrect: false,
        feedback:
          "`.copy()` creates a shallow copy — `grid[0] is grid[1]` is still `True`.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "for\\s+\\w+\\s+in\\s+range\\(3\\)|copy\\.deepcopy", hint: "Construct independent rows via `[[0] * 3 for _ in range(3)]`." },
      ],
      mustNotInclude: [
        { pattern: "\\[\\s*\\[0\\]\\s*\\*\\s*3\\s*\\]\\s*\\*\\s*3", hint: "Remove the outer `* 3` list repetition that duplicates row references." },
      ],
    },
    whyPythonDoesThis:
      "Sequence multiplication `seq * n` repeats object references without cloning nested mutable objects. `[0] * 3` is safe because ints are immutable, but `[[0] * 3] * 3` puts three references to the EXACT same inner list object into `grid`.",
    proTip: "Verify aliasing anytime with `grid[0] is grid[1]` — it should be `False` for independent 2D rows.",
  },
  {
    id: "bug-04-float-precision",
    number: 4,
    title: "IEEE-754 Float Equality Trap",
    difficulty: "Core",
    category: "Numbers & Equality",
    categoryChoices: [
      "Numbers & Equality",
      "Builtins & Exceptions",
      "Mutation & Aliasing",
      "Iteration & Slicing",
    ],
    symptom:
      "Checking `0.1 + 0.2 == 0.3` evaluates to `False`, breaking checkout total assertions.",
    buggyCode: `subtotal = 0.1 + 0.2
paid = 0.3
is_settled = subtotal == paid
print(is_settled)`,
    fixedCode: `import math

subtotal = 0.1 + 0.2
paid = 0.3
is_settled = math.isclose(subtotal, paid)
print(is_settled)`,
    buggyOutput: `False`,
    expectedOutput: `True`,
    fixOptions: [
      {
        id: "a",
        label: "Compare with `math.isclose(subtotal, paid)` (or `Decimal`)",
        patchSummary: "Handles IEEE-754 binary rounding tolerance",
        code: `import math

subtotal = 0.1 + 0.2
paid = 0.3
is_settled = math.isclose(subtotal, paid)
print(is_settled)`,
        isCorrect: true,
        feedback:
          "`math.isclose()` checks relative/absolute tolerance cleanly (and `decimal.Decimal` avoids binary float drift for currency).",
      },
      {
        id: "b",
        label: "Cast both sides with `float(...)`",
        patchSummary: "Already binary floats",
        code: `is_settled = float(subtotal) == float(paid)`,
        isCorrect: false,
        feedback:
          "Both values are already `float`; `0.1 + 0.2` is still `0.30000000000000004`.",
      },
      {
        id: "c",
        label: "Use `is` instead of `==`",
        patchSummary: "Checks object identity, not numeric value",
        code: `is_settled = subtotal is paid`,
        isCorrect: false,
        feedback:
          "`is` compares memory identity and is even stricter than `==` for floats.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(math\\.isclose|isclose\\(|Decimal\\(|abs\\([^)]*subtotal\\s*-\\s*paid[^)]*\\)\\s*<)", hint: "Use `math.isclose(subtotal, paid)`, `Decimal`, or an epsilon tolerance `abs(subtotal - paid) < 1e-9`." },
      ],
      mustNotInclude: [
        { pattern: "is_settled\\s*=\\s*subtotal\\s*==\\s*paid", hint: "Avoid direct `==` comparison between binary floats." },
      ],
    },
    whyPythonDoesThis:
      "Python `float` is a C IEEE-754 64-bit binary floating-point number. Just as 1/3 repeats forever in base 10, 0.1 and 0.2 repeat infinitely in base 2, so `0.1 + 0.2` rounds to `0.30000000000000004`.",
    proTip: "For money, always store integer cents or use `Decimal('0.1')` initialized from strings — never binary `float`.",
  },
  {
    id: "bug-05-generator-exhaustion",
    number: 5,
    title: "Exhausted Generator Consumed Twice",
    difficulty: "Intermediate",
    category: "Iteration & Slicing",
    categoryChoices: [
      "Iteration & Slicing",
      "Scope & Closures",
      "Mutation & Aliasing",
      "Mutable Default",
    ],
    symptom:
      "Computing `total` works, but `max(evens)` crashes with `ValueError: max() arg is an empty sequence`.",
    buggyCode: `nums = [3, 4, 7, 10, 12]
evens = (n for n in nums if n % 2 == 0)
total = sum(evens)
peak = max(evens)
print(total, peak)`,
    fixedCode: `nums = [3, 4, 7, 10, 12]
evens = [n for n in nums if n % 2 == 0]
total = sum(evens)
peak = max(evens)
print(total, peak)`,
    buggyOutput: `ValueError: max() iterable argument is empty`,
    expectedOutput: `26 12`,
    fixOptions: [
      {
        id: "a",
        label: "Materialize `evens` as a list `[n for n in nums if n % 2 == 0]`",
        patchSummary: "Allows multiple passes over the filtered numbers",
        code: `nums = [3, 4, 7, 10, 12]
evens = [n for n in nums if n % 2 == 0]
total = sum(evens)
peak = max(evens)
print(total, peak)`,
        isCorrect: true,
        feedback:
          "A list comprehension stores the filtered values so both `sum(evens)` and `max(evens)` can iterate cleanly.",
      },
      {
        id: "b",
        label: "Wrap `evens` in `iter(evens)` before calling `max`",
        patchSummary: "iter() on an exhausted iterator returns itself",
        code: `peak = max(iter(evens))`,
        isCorrect: false,
        feedback:
          "Calling `iter()` on a generator returns the exact same already-exhausted generator.",
      },
      {
        id: "c",
        label: "Pass `default=0` to `max(evens, default=0)`",
        patchSummary: "Hides the bug and prints 0 instead of 12",
        code: `peak = max(evens, default=0)`,
        isCorrect: false,
        feedback:
          "That prevents the crash, but silently returns `0` instead of the real max `12`!",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "evens\\s*=\\s*(\\[.*for.*in.*\\]|tuple\\(|list\\()", hint: "Materialize `evens` as a list `[n for n in nums if n % 2 == 0]` or tuple so it can be iterated twice." },
      ],
      mustNotInclude: [
        { pattern: "evens\\s*=\\s*\\(\\s*n\\s+for\\s+n\\s+in\\s+nums", hint: "Replace the single-pass generator expression `(...)` with a reusable sequence `[...]`." },
      ],
    },
    whyPythonDoesThis:
      "Generator expressions `(...)` produce single-use iterators. Once `sum(evens)` walks the iterator to `StopIteration`, its internal frame is finished forever and yields zero items on any second pass.",
    proTip: "This also bites developers using `zip()`, `map()`, `filter()`, and `csv.reader()` in Python 3 — all return single-pass iterators.",
  },
  {
    id: "bug-06-dict-mutation-loop",
    number: 6,
    title: "Deleting Dict Keys During Iteration",
    difficulty: "Core",
    category: "Mutation & Aliasing",
    categoryChoices: [
      "Mutation & Aliasing",
      "Builtins & Exceptions",
      "Iteration & Slicing",
      "Mutable Default",
    ],
    symptom:
      "Pruning zero-stock items raises `RuntimeError: dictionary changed size during iteration`.",
    buggyCode: `stock = {"cpu": 4, "ram": 0, "ssd": 0, "gpu": 2}
for item, qty in stock.items():
    if qty == 0:
        del stock[item]
print(stock)`,
    fixedCode: `stock = {"cpu": 4, "ram": 0, "ssd": 0, "gpu": 2}
stock = {item: qty for item, qty in stock.items() if qty > 0}
print(stock)`,
    buggyOutput: `RuntimeError: dictionary changed size during iteration`,
    expectedOutput: `{'cpu': 4, 'gpu': 2}`,
    fixOptions: [
      {
        id: "a",
        label: "Rebuild with a dict comprehension (or iterate `list(stock.items())`)",
        patchSummary: "Never mutate a dict while iterating its live view",
        code: `stock = {"cpu": 4, "ram": 0, "ssd": 0, "gpu": 2}
stock = {item: qty for item, qty in stock.items() if qty > 0}
print(stock)`,
        isCorrect: true,
        feedback:
          "Clean, readable, and O(n): building a filtered dict (or iterating a snapshot `list(stock)`) avoids hash-table resize corruption.",
      },
      {
        id: "b",
        label: "Use `stock.pop(item)` instead of `del stock[item]`",
        patchSummary: "Still mutates dictionary size mid-loop",
        code: `for item, qty in stock.items():
    if qty == 0:
        stock.pop(item)`,
        isCorrect: false,
        feedback:
          "`dict.pop()` still changes the dictionary size and triggers the exact same `RuntimeError`.",
      },
      {
        id: "c",
        label: "Iterate `for item in stock.keys():`",
        patchSummary: "`dict.keys()` is a live view, not a copy",
        code: `for item in stock.keys():
    if stock[item] == 0:
        del stock[item]`,
        isCorrect: false,
        feedback:
          "In Python 3, `.keys()` and `.items()` return dynamic view objects backed by the live dict.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(\\{[^}]+for\\s+[^}]+in\\s+stock\\.items\\(\\)|list\\(stock(\\.items\\(\\)|\\.keys\\(\\))?\\))", hint: "Filter via a dict comprehension `{k: v for k, v in stock.items() if ...}` or iterate a snapshot `list(stock.items())`." },
      ],
      mustNotInclude: [
        { pattern: "for\\s+[^\\n]+in\\s+stock(\\.items\\(\\)|\\.keys\\(\\))?\\s*:[\\s\\S]*?(del\\s+stock|stock\\.pop)", hint: "Do not delete from `stock` while iterating directly over its live view." },
      ],
    },
    whyPythonDoesThis:
      "CPython tracks a hash-table version/length guard on active dictionary iterators. Adding or deleting keys can rehash or shift slot indices, so Python raises `RuntimeError` immediately rather than silently skipping or duplicating keys.",
    proTip: "If other code holds a reference to the original `stock` dict and you must mutate in place, iterate `for item in list(stock):`.",
  },
  {
    id: "bug-07-true-vs-floor-division",
    number: 7,
    title: "Float Index from `/` True Division",
    difficulty: "Core",
    category: "Numbers & Equality",
    categoryChoices: [
      "Numbers & Equality",
      "Iteration & Slicing",
      "Builtins & Exceptions",
      "Scope & Closures",
    ],
    symptom:
      "Binary search midpoint calculation crashes with `TypeError: list indices must be integers or slices, not float`.",
    buggyCode: `nums = [10, 20, 30, 40, 50]
lo, hi = 0, len(nums) - 1
mid = (lo + hi) / 2
print(nums[mid])`,
    fixedCode: `nums = [10, 20, 30, 40, 50]
lo, hi = 0, len(nums) - 1
mid = (lo + hi) // 2
print(nums[mid])`,
    buggyOutput: `TypeError: list indices must be integers or slices, not float`,
    expectedOutput: `30`,
    fixOptions: [
      {
        id: "a",
        label: "Use floor integer division `// 2`",
        patchSummary: "Produces an exact `int` index",
        code: `nums = [10, 20, 30, 40, 50]
lo, hi = 0, len(nums) - 1
mid = (lo + hi) // 2
print(nums[mid])`,
        isCorrect: true,
        feedback:
          "`//` performs integer floor division and guarantees an `int` result for indexing.",
      },
      {
        id: "b",
        label: "Use `round((lo + hi) / 2)`",
        patchSummary: "Banker's rounding shifts mid unpredictably",
        code: `mid = round((lo + hi) / 2)`,
        isCorrect: false,
        feedback:
          "`round()` uses round-half-to-even and can round UP past `lo`, breaking standard binary search invariants.",
      },
      {
        id: "c",
        label: "Compute `mid = lo + hi / 2`",
        patchSummary: "Wrong operator precedence AND still returns float",
        code: `mid = lo + hi / 2`,
        isCorrect: false,
        feedback:
          "`/` still returns a `float`, and missing parentheses computes `lo + (hi / 2)`.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(//\\s*2|>>\\s*1|int\\(\\s*\\(lo\\s*\\+\\s*hi\\)\\s*/\\s*2\\s*\\))", hint: "Use floor division `mid = (lo + hi) // 2`." },
      ],
      mustNotInclude: [
        { pattern: "mid\\s*=\\s*\\(lo\\s*\\+\\s*hi\\)\\s*/\\s*2(?!/)", hint: "Replace true division `/` with floor division `//`." },
      ],
    },
    whyPythonDoesThis:
      "In Python 3, single slash `/` ALWAYS performs true division and returns a `float` (even `4 / 2 == 2.0`). Sequence indexing requires a real integer (`__index__`), rejecting floats strictly.",
    proTip: "Beware negative floor division too: `-3 // 2` floors toward `-∞` (`-2`), whereas C/JS truncates toward zero (`-1`).",
  },
  {
    id: "bug-08-shadowing-builtin",
    number: 8,
    title: "Shadowing Built-in `list`",
    difficulty: "Core",
    category: "Builtins & Exceptions",
    categoryChoices: [
      "Builtins & Exceptions",
      "Scope & Closures",
      "Mutable Default",
      "Mutation & Aliasing",
    ],
    symptom:
      "Converting a range to a list fails with `TypeError: 'list' object is not callable`.",
    buggyCode: `list = ["alpha", "beta"]
nums = list(range(3))
print(list, nums)`,
    fixedCode: `labels = ["alpha", "beta"]
nums = list(range(3))
print(labels, nums)`,
    buggyOutput: `TypeError: 'list' object is not callable`,
    expectedOutput: `['alpha', 'beta'] [0, 1, 2]`,
    fixOptions: [
      {
        id: "a",
        label: "Rename the variable `list` to a descriptive name like `labels`",
        patchSummary: "Restores access to the built-in `list()` constructor",
        code: `labels = ["alpha", "beta"]
nums = list(range(3))
print(labels, nums)`,
        isCorrect: true,
        feedback:
          "Never shadow built-in names (`list`, `dict`, `str`, `id`, `type`, `sum`). Descriptive names keep built-ins intact.",
      },
      {
        id: "b",
        label: "Call `list.append(range(3))`",
        patchSummary: "Appends a range object to the wrong variable",
        code: `list = ["alpha", "beta"]
nums = list.append(range(3))`,
        isCorrect: false,
        feedback:
          "`.append()` returns `None` and mutates the strings list instead of creating `[0, 1, 2]`.",
      },
      {
        id: "c",
        label: "Use `global list` at the top",
        patchSummary: "Still binds `list` in the module global namespace",
        code: `global list
list = ["alpha", "beta"]`,
        isCorrect: false,
        feedback:
          "`list` lives in `builtins`, not module globals — assigning `list = ...` still shadows it.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "list\\(range\\(3\\)\\)|\\[\\*range\\(3\\)\\]", hint: "Keep constructing `nums = list(range(3))`." },
      ],
      mustNotInclude: [
        { pattern: "^\\s*list\\s*=", hint: "Rename the variable so you do not assign to `list = ...`." },
      ],
    },
    whyPythonDoesThis:
      "Python resolves names using LEGB order: Local → Enclosing → Global → Built-in. Assigning `list = [...]` binds `list` in your Local/Global scope, hiding the `builtins.list` type until the variable goes out of scope or is deleted.",
    proTip: "Enable Ruff rule `A001` / `A002` in CI to automatically catch shadowed built-ins like `id`, `filter`, `input`, and `list`.",
  },
  {
    id: "bug-09-off-by-one-slicing",
    number: 9,
    title: "Off-by-One Slice & Inclusive Range",
    difficulty: "Core",
    category: "Iteration & Slicing",
    categoryChoices: [
      "Iteration & Slicing",
      "Numbers & Equality",
      "Mutation & Aliasing",
      "Builtins & Exceptions",
    ],
    symptom:
      "Requesting pages 1 through 5 skips page 5, and `top_three` only returns 2 items.",
    buggyCode: `scores = [98, 94, 91, 87, 82]
pages = list(range(1, 5))
top_three = scores[0:2]
print(pages, top_three)`,
    fixedCode: `scores = [98, 94, 91, 87, 82]
pages = list(range(1, 6))
top_three = scores[0:3]
print(pages, top_three)`,
    buggyOutput: `[1, 2, 3, 4] [98, 94]`,
    expectedOutput: `[1, 2, 3, 4, 5] [98, 94, 91]`,
    fixOptions: [
      {
        id: "a",
        label: "Use exclusive upper bounds: `range(1, 6)` and `scores[:3]`",
        patchSummary: "Python intervals are half-open `[start, stop)`",
        code: `scores = [98, 94, 91, 87, 82]
pages = list(range(1, 6))
top_three = scores[0:3]
print(pages, top_three)`,
        isCorrect: true,
        feedback:
          "Half-open `[start, stop)` intervals mean `stop - start` equals the exact item count: `6 - 1 = 5` pages and `3 - 0 = 3` scores.",
      },
      {
        id: "b",
        label: "Start indexing at 1: `scores[1:3]`",
        patchSummary: "Skips the highest score at index 0",
        code: `top_three = scores[1:3]`,
        isCorrect: false,
        feedback:
          "Python is 0-indexed, so `scores[1:3]` returns `[94, 91]` and drops index 0 (`98`).",
      },
      {
        id: "c",
        label: "Use step 2: `scores[0:2:2]`",
        patchSummary: "Returns only 1 element",
        code: `top_three = scores[0:2:2]`,
        isCorrect: false,
        feedback:
          "A stride of 2 skips odd indices, leaving just `[98]`.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "range\\(1,\\s*6\\)", hint: "Use `range(1, 6)` so page 5 is included." },
        { pattern: "scores\\[\\s*0?\\s*:\\s*3\\s*\\]", hint: "Slice `scores[:3]` or `scores[0:3]` for the top 3 items." },
      ],
      mustNotInclude: [
        { pattern: "range\\(1,\\s*5\\)", hint: "`range(1, 5)` stops at 4." },
        { pattern: "scores\\[\\s*0\\s*:\\s*2\\s*\\]", hint: "`scores[0:2]` returns only 2 elements." },
      ],
    },
    whyPythonDoesThis:
      "Python follows Dijkstra's half-open interval convention `[start, stop)`: `start` is included, `stop` is excluded. That makes `len(a[i:j]) == j - i` and ensures adjacent slices `a[:k] + a[k:] == a` join cleanly with zero overlap.",
    proTip: "Read `scores[:3]` aloud as 'first 3 elements' — omitting `0` makes intent unmistakable.",
  },
  {
    id: "bug-10-exception-chaining",
    number: 10,
    title: "Swallowed Exception Cause & Wrong `except` Order",
    difficulty: "Senior",
    category: "Builtins & Exceptions",
    categoryChoices: [
      "Builtins & Exceptions",
      "Scope & Closures",
      "Numbers & Equality",
      "Iteration & Slicing",
    ],
    symptom:
      "Wrapping `ValueError` hides the root traceback cause AND the unreachable `ValueError` branch never runs.",
    buggyCode: `def parse_port(raw):
    try:
        return int(raw)
    except Exception:
        raise RuntimeError("Invalid config")
    except ValueError as err:
        raise RuntimeError(f"Bad port: {raw}")`,
    fixedCode: `def parse_port(raw):
    try:
        return int(raw)
    except ValueError as err:
        raise RuntimeError(f"Bad port: {raw}") from err`,
    buggyOutput: `RuntimeError: Invalid config  (ValueError branch dead & cause unchained)`,
    expectedOutput: `RuntimeError: Bad port: abc  (__cause__ = ValueError)`,
    fixOptions: [
      {
        id: "a",
        label: "Catch specific `ValueError` first and chain with `from err`",
        patchSummary: "Preserves `__cause__` and removes shadowing broad except",
        code: `def parse_port(raw):
    try:
        return int(raw)
    except ValueError as err:
        raise RuntimeError(f"Bad port: {raw}") from err`,
        isCorrect: true,
        feedback:
          "Putting specific exceptions before general ones and chaining via `raise ... from err` preserves the exact root cause in tracebacks.",
      },
      {
        id: "b",
        label: "Use a bare `except:` clause at the top",
        patchSummary: "Even broader — catches KeyboardInterrupt and SystemExit!",
        code: `    except:
        raise RuntimeError("Invalid config")`,
        isCorrect: false,
        feedback:
          "Bare `except:` catches `BaseException` including Ctrl+C (`KeyboardInterrupt`) and makes specific handlers dead code.",
      },
      {
        id: "c",
        label: "Re-raise `RuntimeError(str(err))` without `from err`",
        patchSummary: "Loses explicit `__cause__` chaining (PEP 3134)",
        code: `    except ValueError as err:
        raise RuntimeError(str(err))`,
        isCorrect: false,
        feedback:
          "Omitting `from err` sets `__context__` ('During handling...') instead of explicit `__cause__` ('The direct cause of...').",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "except\\s+ValueError\\s+as\\s+\\w+:", hint: "Catch `ValueError as err:` explicitly." },
        { pattern: "raise\\s+RuntimeError\\([^\\n]+\\)\\s+from\\s+\\w+", hint: "Chain the original exception with `raise RuntimeError(...) from err`." },
      ],
      mustNotInclude: [
        { pattern: "except\\s+Exception:[\\s\\S]*except\\s+ValueError", hint: "A broad `except Exception:` above `except ValueError:` makes the `ValueError` block unreachable." },
      ],
    },
    whyPythonDoesThis:
      "Python evaluates `except` handlers top-to-bottom using `isinstance` checks. Because `ValueError` subclasses `Exception`, placing `except Exception:` first swallows every subclass. PEP 3134's `raise NewErr from orig` explicitly sets `__cause__` for clean observability.",
    proTip: "Use `raise NewErr from None` only when you intentionally want to suppress noisy internal implementation details from public API errors.",
  },
  {
    id: "bug-11-is-vs-equals",
    number: 11,
    title: "Using `is` Instead of `==` for Values",
    difficulty: "Intermediate",
    category: "Numbers & Equality",
    categoryChoices: [
      "Numbers & Equality",
      "Mutation & Aliasing",
      "Scope & Closures",
      "Builtins & Exceptions",
    ],
    symptom:
      "Works for small numbers (`256`), then mysteriously fails for `1000` or dynamic strings.",
    buggyCode: `limit = int("1000")
threshold = int("1000")
if limit is threshold:
    print("MATCH")
else:
    print("MISMATCH")`,
    fixedCode: `limit = int("1000")
threshold = int("1000")
if limit == threshold:
    print("MATCH")
else:
    print("MISMATCH")`,
    buggyOutput: `MISMATCH`,
    expectedOutput: `MATCH`,
    fixOptions: [
      {
        id: "a",
        label: "Compare values with `limit == threshold`",
        patchSummary: "`==` checks value equality; reserve `is` for singletons like `None`",
        code: `limit = int("1000")
threshold = int("1000")
if limit == threshold:
    print("MATCH")
else:
    print("MISMATCH")`,
        isCorrect: true,
        feedback:
          "`==` calls `__eq__` to compare numeric value regardless of CPython's internal integer caching.",
      },
      {
        id: "b",
        label: "Compare `id(limit) == id(threshold)`",
        patchSummary: "Identical to `is` — still compares memory addresses",
        code: `if id(limit) == id(threshold):`,
        isCorrect: false,
        feedback:
          "`id(a) == id(b)` is literally what `a is b` computes. Two distinct int objects at 1000 have different addresses.",
      },
      {
        id: "c",
        label: "Compare `str(limit) is str(threshold)`",
        patchSummary: "Dynamically allocated strings are also distinct objects",
        code: `if str(limit) is str(threshold):`,
        isCorrect: false,
        feedback:
          "Dynamic strings created at runtime are not guaranteed to be interned either.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "limit\\s*==\\s*threshold", hint: "Use value equality `limit == threshold`." },
      ],
      mustNotInclude: [
        { pattern: "limit\\s+is\\s+threshold", hint: "Replace identity check `is` with value equality `==`." },
      ],
    },
    whyPythonDoesThis:
      "CPython pre-allocates singleton integer objects for `-5` through `256` as an optimization, so `256 is 256` happens to be `True`. Beyond 256 (or dynamically parsed values), Python allocates fresh objects, making `is` return `False`.",
    proTip: "Rule of thumb: ONLY use `is` / `is not` for `None`, `True`, `False`, or sentinel objects.",
  },
  {
    id: "bug-12-unbound-local-error",
    number: 12,
    title: "`UnboundLocalError` on Outer Counter",
    difficulty: "Intermediate",
    category: "Scope & Closures",
    categoryChoices: [
      "Scope & Closures",
      "Builtins & Exceptions",
      "Mutable Default",
      "Numbers & Equality",
    ],
    symptom:
      "Calling `next_id()` crashes with `UnboundLocalError: cannot access local variable 'counter'` even though `counter = 0` exists above.",
    buggyCode: `def make_counter():
    counter = 0
    def next_id():
        counter += 1
        return counter
    return next_id

inc = make_counter()
print(inc(), inc())`,
    fixedCode: `def make_counter():
    counter = 0
    def next_id():
        nonlocal counter
        counter += 1
        return counter
    return next_id

inc = make_counter()
print(inc(), inc())`,
    buggyOutput: `UnboundLocalError: cannot access local variable 'counter' where it is not associated with a value`,
    expectedOutput: `1 2`,
    fixOptions: [
      {
        id: "a",
        label: "Declare `nonlocal counter` inside `next_id()`",
        patchSummary: "Allows rebinding the enclosing function's variable",
        code: `def make_counter():
    counter = 0
    def next_id():
        nonlocal counter
        counter += 1
        return counter
    return next_id`,
        isCorrect: true,
        feedback:
          "`nonlocal counter` tells Python's compiler that `counter` belongs to the enclosing `make_counter` scope rather than creating a new local.",
      },
      {
        id: "b",
        label: "Declare `global counter` inside `next_id()`",
        patchSummary: "`counter` is not a module global — raises NameError",
        code: `    def next_id():
        global counter
        counter += 1`,
        isCorrect: false,
        feedback:
          "`counter` lives in `make_counter`'s local scope, not module globals, so `global counter` causes `NameError`.",
      },
      {
        id: "c",
        label: "Rewrite `counter += 1` as `counter = counter + 1`",
        patchSummary: "Still binds `counter` as a local variable at compile time",
        code: `    def next_id():
        counter = counter + 1`,
        isCorrect: false,
        feedback:
          "Any assignment to a name inside a function marks it local for the entire function body.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "nonlocal\\s+counter", hint: "Add `nonlocal counter` inside `next_id()` before modifying it." },
      ],
      mustNotInclude: [
        { pattern: "global\\s+counter", hint: "`counter` is in an enclosing function scope, so use `nonlocal` instead of `global`." },
      ],
    },
    whyPythonDoesThis:
      "Python determines variable scope statically at compile time. Because `counter += 1` assigns to `counter` inside `next_id`, the compiler marks `counter` as a local variable — so reading it on the right-hand side fails before any local value is bound.",
    proTip: "For stateful counters in larger codebases, a tiny class or `itertools.count(1)` is often even clearer than `nonlocal`.",
  },
  {
    id: "bug-13-inplace-sort-returns-none",
    number: 13,
    title: "`list.sort()` Returns `None`",
    difficulty: "Core",
    category: "Mutation & Aliasing",
    categoryChoices: [
      "Mutation & Aliasing",
      "Iteration & Slicing",
      "Builtins & Exceptions",
      "Numbers & Equality",
    ],
    symptom:
      "Indexing `ordered[0]` throws `TypeError: 'NoneType' object is not subscriptable`.",
    buggyCode: `latencies = [42, 17, 89, 23]
ordered = latencies.sort()
print("Fastest:", ordered[0])`,
    fixedCode: `latencies = [42, 17, 89, 23]
ordered = sorted(latencies)
print("Fastest:", ordered[0])`,
    buggyOutput: `TypeError: 'NoneType' object is not subscriptable`,
    expectedOutput: `Fastest: 17`,
    fixOptions: [
      {
        id: "a",
        label: "Use `ordered = sorted(latencies)` to return a new sorted list",
        patchSummary: "Leaves `latencies` untouched and returns a new list",
        code: `latencies = [42, 17, 89, 23]
ordered = sorted(latencies)
print("Fastest:", ordered[0])`,
        isCorrect: true,
        feedback:
          "`sorted()` accepts any iterable and returns a new sorted list without mutating the original.",
      },
      {
        id: "b",
        label: "Use `ordered = latencies.reverse()`",
        patchSummary: "Also mutates in-place and returns `None`",
        code: `ordered = latencies.reverse()`,
        isCorrect: false,
        feedback:
          "`.reverse()` also mutates in-place and returns `None` — and doesn't sort!",
      },
      {
        id: "c",
        label: "Pass `ordered = latencies.sort(reverse=False)`",
        patchSummary: "Still returns `None`",
        code: `ordered = latencies.sort(reverse=False)`,
        isCorrect: false,
        feedback:
          "Passing `reverse=False` does not change `.sort()`'s return value; it always returns `None`.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(ordered\\s*=\\s*sorted\\(latencies\\)|latencies\\.sort\\(\\)\\s*\\n[\\s\\S]*latencies\\[0\\])", hint: "Use `ordered = sorted(latencies)` (or call `latencies.sort()` on its own line and index `latencies[0]`)." },
      ],
      mustNotInclude: [
        { pattern: "ordered\\s*=\\s*latencies\\.sort\\(", hint: "Do not assign the return value of `latencies.sort()` because it is always `None`." },
      ],
    },
    whyPythonDoesThis:
      "Guido van Rossum designed Python's mutating collection methods (`list.sort`, `list.append`, `list.reverse`, `dict.update`) to return `None` as a deliberate reminder that they mutate the object in place rather than returning a new copy.",
    proTip: "Memorize the pair: `.sort()` / `.reverse()` mutate in place (`None`); `sorted()` / `reversed()` leave the original untouched.",
  },
  {
    id: "bug-14-single-element-tuple",
    number: 14,
    title: "Missing Trailing Comma in 1-Tuple",
    difficulty: "Core",
    category: "Builtins & Exceptions",
    categoryChoices: [
      "Builtins & Exceptions",
      "Numbers & Equality",
      "Iteration & Slicing",
      "Mutable Default",
    ],
    symptom:
      "Iterating `for port in ALLOWED_PORTS:` fails with `TypeError: 'int' object is not iterable`.",
    buggyCode: `ALLOWED_PORTS = (443)
for port in ALLOWED_PORTS:
    print(f"Open: {port}")`,
    fixedCode: `ALLOWED_PORTS = (443,)
for port in ALLOWED_PORTS:
    print(f"Open: {port}")`,
    buggyOutput: `TypeError: 'int' object is not iterable`,
    expectedOutput: `Open: 443`,
    fixOptions: [
      {
        id: "a",
        label: "Add the trailing comma: `ALLOWED_PORTS = (443,)`",
        patchSummary: "In Python, the comma — not parentheses — creates a tuple",
        code: `ALLOWED_PORTS = (443,)
for port in ALLOWED_PORTS:
    print(f"Open: {port}")`,
        isCorrect: true,
        feedback:
          "`(443,)` creates a 1-element `tuple` (`len == 1`), so iterating yields `443` cleanly.",
      },
      {
        id: "b",
        label: "Wrap in double parentheses `((443))`",
        patchSummary: "Still just grouping parentheses around an int",
        code: `ALLOWED_PORTS = ((443))`,
        isCorrect: false,
        feedback:
          "Any number of nested parentheses without a comma still evaluates to the plain integer `443`.",
      },
      {
        id: "c",
        label: "Use `tuple(443)`",
        patchSummary: "`tuple()` requires an iterable argument",
        code: `ALLOWED_PORTS = tuple(443)`,
        isCorrect: false,
        feedback:
          "`tuple(443)` immediately raises `TypeError: 'int' object is not iterable` too.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "ALLOWED_PORTS\\s*=\\s*(\\(\\s*443\\s*,\\s*\\)|\\[\\s*443\\s*\\]|\\{\\s*443\\s*\\})", hint: "Add a trailing comma `(443,)` so Python parses it as a 1-element tuple." },
      ],
      mustNotInclude: [
        { pattern: "ALLOWED_PORTS\\s*=\\s*\\(\\s*443\\s*\\)", hint: "`(443)` without a comma is just an `int`." },
      ],
    },
    whyPythonDoesThis:
      "Parentheses do double duty in Python: mathematical grouping `(2 + 3) * 4` and tuple display. To keep `(443)` unambiguous as an integer expression, Python's grammar makes the COMMA the tuple operator (with empty `()` as the sole special case).",
    proTip: "This bug is infamous in SQL parameterization (`cursor.execute(sql, (user_id,))`) and Django `INSTALLED_APPS` tuples!",
  },
  {
    id: "bug-15-list-remove-during-iteration",
    number: 15,
    title: "Skipping Elements While Removing From List",
    difficulty: "Senior",
    category: "Iteration & Slicing",
    categoryChoices: [
      "Iteration & Slicing",
      "Mutation & Aliasing",
      "Scope & Closures",
      "Mutable Default",
    ],
    symptom:
      "Removing even numbers from `[2, 4, 5, 6, 8]` leaves `4` and `8` behind!",
    buggyCode: `nums = [2, 4, 5, 6, 8]
for n in nums:
    if n % 2 == 0:
        nums.remove(n)
print(nums)`,
    fixedCode: `nums = [2, 4, 5, 6, 8]
nums = [n for n in nums if n % 2 != 0]
print(nums)`,
    buggyOutput: `[4, 5, 8]`,
    expectedOutput: `[5]`,
    fixOptions: [
      {
        id: "a",
        label: "Filter into a new list comprehension `[n for n in nums if n % 2 != 0]`",
        patchSummary: "O(n) clean pass with zero index shifting",
        code: `nums = [2, 4, 5, 6, 8]
nums = [n for n in nums if n % 2 != 0]
print(nums)`,
        isCorrect: true,
        feedback:
          "List comprehension runs in linear O(n) time (vs O(n²) for repeated `.remove()`) and never skips adjacent elements.",
      },
      {
        id: "b",
        label: "Use `del nums[nums.index(n)]` inside the same loop",
        patchSummary: "Still shifts indices left during forward iteration",
        code: `for n in nums:
    if n % 2 == 0:
        del nums[nums.index(n)]`,
        isCorrect: false,
        feedback:
          "Deleting by index shifts all remaining items left, so the iterator still jumps over the next adjacent item.",
      },
      {
        id: "c",
        label: "Use `enumerate(nums)` and call `nums.pop(i)`",
        patchSummary: "Popping shifts later indices and raises IndexError or skips",
        code: `for i, n in enumerate(nums):
    if n % 2 == 0:
        nums.pop(i)`,
        isCorrect: false,
        feedback:
          "Forward popping mutates the list underneath `enumerate`, causing skipped elements or `IndexError`.",
      },
    ],
    editorCheck: {
      mustInclude: [
        { pattern: "(\\[[^\\]]+for\\s+\\w+\\s+in\\s+nums\\s+if|for\\s+\\w+\\s+in\\s+nums\\[:\\]|list\\(nums\\)|reversed\\()", hint: "Use a list comprehension `[n for n in nums if n % 2 != 0]` or iterate a slice copy `nums[:]`." },
      ],
      mustNotInclude: [
        { pattern: "for\\s+\\w+\\s+in\\s+nums\\s*:[\\s\\S]*?nums\\.(remove|pop)\\(", hint: "Do not remove elements from `nums` while iterating directly over `nums`." },
      ],
    },
    whyPythonDoesThis:
      "A list iterator simply tracks an internal integer index `0, 1, 2, ...`. When `nums.remove(2)` deletes index 0, `4` shifts down into index 0 — then the iterator advances to index 1 (`5`), completely jumping over `4`!",
    proTip: "If you must mutate the original list object in place (preserving external references), use slice assignment: `nums[:] = [n for n in nums if n % 2 != 0]`.",
  },
];
