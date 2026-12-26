export interface DrillCard {
  id: string;
  category: string;
  prompt: string;
  code?: string;
  answer: string;
  snippet?: string;
  gotcha: string;
  choices: string[];
  correctIndex: number;
}

export interface CheatSheetItem {
  id: string;
  category: string;
  title: string;
  syntax: string;
  description: string;
  tags: string[];
}

export interface Sm2CardState {
  box: number; // 1..5 Leitner box
  reps: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: number; // epoch ms
  lapses: number;
}

export interface DrillProgressState {
  cards: Record<string, Sm2CardState>;
  totalReviewed: number;
  totalCorrect: number;
  drillXp: number;
  sessionStreak: number;
  bestSessionStreak: number;
}

export const PYTHON_DRILL_STORAGE_KEY = "python30days_commute_drill_v1";

export const DEFAULT_DRILL_STATE: DrillProgressState = {
  cards: {},
  totalReviewed: 0,
  totalCorrect: 0,
  drillXp: 0,
  sessionStreak: 0,
  bestSessionStreak: 0,
};

export function loadDrillState(): DrillProgressState {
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

export function saveDrillState(state: DrillProgressState): void {
  try {
    localStorage.setItem(PYTHON_DRILL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export type ReviewRating = "again" | "good" | "easy";

export function applySm2Review(
  prev: DrillProgressState,
  cardId: string,
  rating: ReviewRating,
  now = Date.now()
): { next: DrillProgressState; xpDelta: number } {
  const existing: Sm2CardState = prev.cards[cardId] ?? {
    box: 1,
    reps: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewAt: 0,
    lapses: 0,
  };

  const dayMs = 86_400_000;
  let nextCard: Sm2CardState;
  let xpDelta = 0;
  let isCorrect = false;

  if (rating === "again") {
    xpDelta = 5;
    nextCard = {
      box: 1,
      reps: 0,
      intervalDays: 0,
      easeFactor: Math.max(1.3, Number((existing.easeFactor - 0.2).toFixed(2))),
      nextReviewAt: now + 60_000, // re-surface in 1 minute
      lapses: existing.lapses + 1,
    };
  } else if (rating === "good") {
    isCorrect = true;
    xpDelta = 15;
    const reps = existing.reps + 1;
    const intervalDays =
      reps === 1
        ? 1
        : reps === 2
        ? 3
        : Math.max(4, Math.round(existing.intervalDays * existing.easeFactor));
    nextCard = {
      box: Math.min(5, existing.box + 1),
      reps,
      intervalDays,
      easeFactor: existing.easeFactor,
      nextReviewAt: now + intervalDays * dayMs,
      lapses: existing.lapses,
    };
  } else {
    isCorrect = true;
    xpDelta = 25;
    const reps = existing.reps + 1;
    const ef = Math.min(3.0, Number((existing.easeFactor + 0.15).toFixed(2)));
    const intervalDays =
      reps === 1
        ? 4
        : reps === 2
        ? 8
        : Math.max(10, Math.round(existing.intervalDays * ef * 1.25));
    nextCard = {
      box: Math.min(5, existing.box + 2),
      reps,
      intervalDays,
      easeFactor: ef,
      nextReviewAt: now + intervalDays * dayMs,
      lapses: existing.lapses,
    };
  }

  const nextStreak = isCorrect ? prev.sessionStreak + 1 : 0;

  return {
    xpDelta,
    next: {
      cards: { ...prev.cards, [cardId]: nextCard },
      totalReviewed: prev.totalReviewed + 1,
      totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
      drillXp: prev.drillXp + xpDelta,
      sessionStreak: nextStreak,
      bestSessionStreak: Math.max(prev.bestSessionStreak, nextStreak),
    },
  };
}

export function getDueCards(
  deck: DrillCard[],
  state: DrillProgressState,
  now = Date.now()
): DrillCard[] {
  return deck.filter((card) => {
    const meta = state.cards[card.id];
    if (!meta) return true;
    return meta.nextReviewAt <= now;
  });
}

export const PYTHON_DRILL_CARDS: DrillCard[] = [
  {
    id: "py-mut-default",
    category: "Gotchas",
    prompt: "Why is `def add(item, bag=[]):` a classic Python bug?",
    code: "def add(item, bag=[]):\n    bag.append(item)\n    return bag",
    answer: "Default arguments are evaluated ONCE at function definition time, so all calls share the same list object.",
    snippet: "def add(item, bag=None):\n    bag = [] if bag is None else bag\n    bag.append(item)\n    return bag",
    gotcha: "Use `None` as sentinel for mutable defaults (list, dict, set).",
    choices: [
      "The default list is created once and mutated across every call",
      "Python raises a SyntaxError on mutable defaults",
      "Lists cannot be passed as keyword arguments",
      "The list gets garbage-collected before return",
    ],
    correctIndex: 0,
  },
  {
    id: "py-is-vs-eq",
    category: "Gotchas",
    prompt: "What is the exact difference between `==` and `is` in Python?",
    code: "a = [1, 2]\nb = [1, 2]\nprint(a == b, a is b)",
    answer: "`==` checks value equality (`__eq__`), while `is` checks object identity (`id(a) == id(b)`). Output: `True False`.",
    snippet: "if value is None:  # Always use `is` for None/True/False singletons",
    gotcha: "Never rely on CPython small-int/string interning with `is`; use `is` only for singletons like `None`.",
    choices: [
      "`==` compares values; `is` compares memory identity",
      "`is` compares values; `==` compares types",
      "They are identical for lists and tuples",
      "`is` coerces types automatically",
    ],
    correctIndex: 0,
  },
  {
    id: "py-slice-reverse",
    category: "Slicing",
    prompt: "What does `s[1:6:2]` return when `s = 'abcdefg'`?",
    code: "s = 'abcdefg'\nprint(s[1:6:2])",
    answer: "`'bdf'` — starts at index 1 (`b`), stops before index 6, stepping by 2.",
    snippet: "rev = seq[::-1]          # reverse copy\nevens = seq[::2]         # every 2nd item",
    gotcha: "Slice stop index is always exclusive and out-of-range slices never raise `IndexError`.",
    choices: ["'bdf'", "'aceg'", "'bcd'", "'bdfg'"],
    correctIndex: 0,
  },
  {
    id: "py-dict-get",
    category: "Dicts & Sets",
    prompt: "How do you safely read key `'port'` from a dict with default `8080` without mutating it?",
    code: "cfg = {'host': 'localhost'}",
    answer: "Use `cfg.get('port', 8080)`. Unlike `setdefault`, `.get()` does not insert the key.",
    snippet: "port = cfg.get('port', 8080)",
    gotcha: "`cfg['port']` raises `KeyError`; `cfg.setdefault('port', 8080)` mutates `cfg`.",
    choices: [
      "cfg.get('port', 8080)",
      "cfg['port'] ?? 8080",
      "cfg.fetch('port', 8080)",
      "cfg.setdefault('port', 8080)",
    ],
    correctIndex: 0,
  },
  {
    id: "py-dict-merge",
    category: "Dicts & Sets",
    prompt: "In Python 3.9+, what does `a | b` do when `a` and `b` are dicts?",
    code: "a = {'x': 1, 'y': 2}\nb = {'y': 9, 'z': 3}\nprint(a | b)",
    answer: "Returns a new merged dict where right-hand keys override left-hand keys: `{'x': 1, 'y': 9, 'z': 3}`.",
    snippet: "merged = defaults | overrides\ndefaults |= overrides  # in-place merge",
    gotcha: "Non-mutating `|` beats `{**a, **b}` for readability; use `|=` to update in place.",
    choices: [
      "Merges into a new dict; keys in `b` win on collision",
      "Raises TypeError because `|` is only for sets",
      "Merges into a new dict; keys in `a` win on collision",
      "Mutates `a` and returns None",
    ],
    correctIndex: 0,
  },
  {
    id: "py-list-vs-gen",
    category: "Comprehensions",
    prompt: "What is the key runtime difference between `[x*x for x in range(10**6)]` and `(x*x for x in range(10**6))`?",
    answer: "The list comprehension allocates all 1M items in memory immediately; the generator expression yields one item lazily in O(1) memory.",
    snippet: "total = sum(x * x for x in range(1_000_000))  # zero intermediate list",
    gotcha: "Generators are single-pass iterators — once exhausted, iterating again yields nothing.",
    choices: [
      "List builds all items in RAM now; generator computes lazily in O(1) space",
      "Generator returns a tuple in memory",
      "Generator runs on multiple CPU cores automatically",
      "List comprehension cannot have an `if` filter",
    ],
    correctIndex: 0,
  },
  {
    id: "py-unpacking",
    category: "Core Syntax",
    prompt: "What does `head, *mid, tail = [10, 20, 30, 40]` bind `mid` to?",
    code: "head, *mid, tail = [10, 20, 30, 40]",
    answer: "`mid` becomes `[20, 30]` — starred unpacking targets ALWAYS collect a `list` (even if 0 or 1 items).",
    snippet: "first, *rest = items\n_, *middle, last = records",
    gotcha: "You can only have one starred target per unpacking assignment.",
    choices: ["[20, 30]", "(20, 30)", "20", "Raises ValueError"],
    correctIndex: 0,
  },
  {
    id: "py-zip-strict",
    category: "Stdlib",
    prompt: "How do you make `zip(a, b)` raise `ValueError` instead of silently truncating mismatched lengths (Python 3.10+)?",
    code: "list(zip([1, 2], [10, 20, 30], strict=True))",
    answer: "Pass `strict=True` to `zip()`. Without it, `zip` stops at the shortest iterable.",
    snippet: "for k, v in zip(keys, vals, strict=True):\n    ...",
    gotcha: "Use `itertools.zip_longest(a, b, fillvalue=None)` when you want padding instead.",
    choices: [
      "Pass `strict=True` to `zip()`",
      "Pass `exact=True` to `zip()`",
      "Wrap `zip()` in `assert_equal()`",
      "Use `zip_strict()` from builtins",
    ],
    correctIndex: 0,
  },
  {
    id: "py-late-binding",
    category: "Gotchas",
    prompt: "What does `[f() for f in [lambda: i for i in range(3)]]` evaluate to?",
    code: "funcs = [lambda: i for i in range(3)]\nprint([f() for f in funcs])",
    answer: "`[2, 2, 2]` — closures capture the loop variable `i` by reference, not its value at creation.",
    snippet: "funcs = [lambda i=i: i for i in range(3)]  # binds current value -> [0, 1, 2]",
    gotcha: "Fix late-binding closures with a default arg `i=i` or `functools.partial`.",
    choices: ["[2, 2, 2]", "[0, 1, 2]", "[0, 0, 0]", "Raises NameError"],
    correctIndex: 0,
  },
  {
    id: "py-walrus",
    category: "Core Syntax",
    prompt: "What does the walrus operator `:=` (assignment expression) allow?",
    code: "while (line := fp.readline()):\n    process(line)",
    answer: "Assigns a value to a variable inside an expression (`if`, `while`, comprehensions) and returns that value.",
    snippet: "clean = [y for x in data if (y := parse(x)) is not None]",
    gotcha: "Avoid recomputing expensive calls twice inside comprehension filters.",
    choices: [
      "Assign and return a value inside an expression",
      "Declare an immutable constant",
      "Perform deep copy assignment",
      "Check type annotations at runtime",
    ],
    correctIndex: 0,
  },
  {
    id: "py-shallow-copy",
    category: "Gotchas",
    prompt: "What happens after `grid = [[0]*3]*2; grid[0][0] = 9`?",
    code: "grid = [[0] * 3] * 2\ngrid[0][0] = 9\nprint(grid)",
    answer: "`[[9, 0, 0], [9, 0, 0]]` — `* 2` duplicates the SAME inner list reference twice!",
    snippet: "grid = [[0] * 3 for _ in range(2)]  # independent row lists",
    gotcha: "Never build 2D lists with `[[0]*cols]*rows`; always use a comprehension.",
    choices: [
      "[[9, 0, 0], [9, 0, 0]]",
      "[[9, 0, 0], [0, 0, 0]]",
      "[[9, 9, 9], [0, 0, 0]]",
      "Raises TypeError",
    ],
    correctIndex: 0,
  },
  {
    id: "py-tuple-singleton",
    category: "Core Syntax",
    prompt: "Which expression creates a 1-element tuple in Python?",
    answer: "`(42,)` — the trailing comma makes the tuple, not the parentheses.",
    snippet: "single = (42,)   # type(single) is tuple\nnot_tup = (42)   # type(not_tup) is int",
    gotcha: "Watch out for stray trailing commas in assignments: `x = 1,` silently creates a tuple!",
    choices: ["(42,)", "(42)", "tuple(42)", "[42,]"],
    correctIndex: 0,
  },
  {
    id: "py-pathlib",
    category: "Stdlib",
    prompt: "How do you join paths and read UTF-8 text cleanly with `pathlib`?",
    code: "from pathlib import Path",
    answer: "Use the `/` operator and `.read_text()`: `(Path('data') / 'cfg.json').read_text(encoding='utf-8')`.",
    snippet: "p = Path.home() / 'logs' / 'app.log'\ntext = p.read_text(encoding='utf-8')",
    gotcha: "`pathlib.Path` works cross-platform and replaces most `os.path` + `open()` boilerplate.",
    choices: [
      "(Path('data') / 'cfg.json').read_text(encoding='utf-8')",
      "Path.join('data', 'cfg.json').read()",
      "Path('data' + 'cfg.json').open_text()",
      "Path('data').cat('cfg.json')",
    ],
    correctIndex: 0,
  },
  {
    id: "py-counter",
    category: "Stdlib",
    prompt: "Which `collections` helper counts hashable items and gives the top N immediately?",
    answer: "`collections.Counter(iterable).most_common(n)` computes frequencies in O(N) time.",
    snippet: "from collections import Counter\ntop3 = Counter(words).most_common(3)",
    gotcha: "`Counter` returns `0` for missing keys instead of raising `KeyError`.",
    choices: [
      "collections.Counter(items).most_common(n)",
      "collections.deque(items).top(n)",
      "collections.OrderedDict(items).rank(n)",
      "itertools.count(items, n)",
    ],
    correctIndex: 0,
  },
  {
    id: "py-dataclass",
    category: "OOP & Typing",
    prompt: "What does `@dataclass(frozen=True, slots=True)` provide in Python 3.10+?",
    answer: "Auto-generates `__init__`, `__repr__`, `__eq__`, makes instances immutable/hashable (`frozen`), and cuts RAM + speeds attribute lookup (`slots`).",
    snippet: "from dataclasses import dataclass\n\n@dataclass(frozen=True, slots=True)\nclass Point:\n    x: float\n    y: float",
    gotcha: "Frozen dataclasses can be stored as dictionary keys and inside sets.",
    choices: [
      "Immutable, hashable, memory-compact value class with auto dunder methods",
      "Serializes the class automatically to SQLite",
      "Converts the class into a thread-safe singleton",
      "Enforces runtime type checking on every attribute access",
    ],
    correctIndex: 0,
  },
  {
    id: "py-fstring-debug",
    category: "Core Syntax",
    prompt: "What does `x = 42; print(f'{x=}')` print?",
    code: "x = 42\nprint(f'{x=}')",
    answer: "`x=42` — the `=` specifier prints both the expression text and its evaluated repr!",
    snippet: "print(f'{user_id=}, {latency_ms=:.2f}')",
    gotcha: "Fastest zero-dependency debugging trick in Python 3.8+.",
    choices: ["x=42", "42", "'x'=42", "Raises SyntaxError"],
    correctIndex: 0,
  },
  {
    id: "py-for-else",
    category: "Core Syntax",
    prompt: "When does the `else:` block of a `for ... else:` loop execute?",
    code: "for x in nums:\n    if x < 0:\n        break\nelse:\n    print('all non-negative')",
    answer: "ONLY when the loop finishes naturally WITHOUT hitting a `break` statement (think 'no-break').",
    snippet: "for item in items:\n    if match(item):\n        break\nelse:\n    handle_not_found()",
    gotcha: "Even if the iterable is empty, `else:` still runs because no `break` occurred.",
    choices: [
      "When the loop completes without executing `break`",
      "Only when the iterable is empty",
      "Only when `break` is triggered",
      "When an exception is raised inside the loop",
    ],
    correctIndex: 0,
  },
  {
    id: "py-set-ops",
    category: "Dicts & Sets",
    prompt: "What does `{1, 2, 3} ^ {2, 3, 4}` return?",
    code: "print({1, 2, 3} ^ {2, 3, 4})",
    answer: "`{1, 4}` — symmetric difference (elements in either set, but NOT both).",
    snippet: "a | b  # union\na & b  # intersection\na - b  # difference\na ^ b  # symmetric diff",
    gotcha: "Note: `{}` creates an empty dict; use `set()` for an empty set!",
    choices: ["{1, 4}", "{2, 3}", "{1, 2, 3, 4}", "{1}"],
    correctIndex: 0,
  },
  {
    id: "py-lru-cache",
    category: "Stdlib",
    prompt: "How do you memoize a pure recursive function with one stdlib decorator?",
    answer: "`@functools.cache` (unbounded, 3.9+) or `@functools.lru_cache(maxsize=256)`.",
    snippet: "from functools import cache\n\n@cache\ndef fib(n: int) -> int:\n    return n if n < 2 else fib(n - 1) + fib(n - 2)",
    gotcha: "All arguments to cached functions must be hashable (tuples ok, lists not ok).",
    choices: [
      "@functools.cache or @functools.lru_cache",
      "@itertools.memoize",
      "@collections.cached",
      "@builtins.memo",
    ],
    correctIndex: 0,
  },
  {
    id: "py-context-mgr",
    category: "OOP & Typing",
    prompt: "Why should file I/O and locks always use a `with` block?",
    answer: "Guarantees `__exit__` runs to close/release the resource even if an exception is raised inside the block.",
    snippet: "with open('data.txt', encoding='utf-8') as f:\n    lines = f.read().splitlines()",
    gotcha: "Create custom context managers in 4 lines with `@contextlib.contextmanager` + `yield`.",
    choices: [
      "Guarantees cleanup via `__exit__` even on exceptions",
      "Loads the entire file asynchronously in a background thread",
      "Prevents other processes from reading the file",
      "Automatically catches and silences all IOErrors",
    ],
    correctIndex: 0,
  },
  {
    id: "py-floor-div",
    category: "Gotchas",
    prompt: "What does `-7 // 2` evaluate to in Python?",
    code: "print(-7 // 2)",
    answer: "`-4` — Python's `//` floors toward negative infinity (`-3.5 -> -4`), unlike C's truncation toward zero (`-3`).",
    snippet: "int(-7 / 2)   # -3 (truncate toward zero)\n-7 // 2       # -4 (floor toward -inf)",
    gotcha: "This ensures `a == (a // b) * b + (a % b)` always holds and `%` keeps the divisor's sign.",
    choices: ["-4", "-3", "-3.5", "3"],
    correctIndex: 0,
  },
  {
    id: "py-sort-key",
    category: "Core Syntax",
    prompt: "What is the difference between `items.sort()` and `sorted(items)`?",
    answer: "`items.sort()` mutates the list in place and returns `None`; `sorted(items)` accepts any iterable and returns a new list.",
    snippet: "by_len = sorted(words, key=lambda w: (len(w), w))",
    gotcha: "Python's Timsort is stable — equal keys preserve their original relative order.",
    choices: [
      "`.sort()` mutates in place & returns `None`; `sorted()` returns a new list",
      "`sorted()` mutates in place; `.sort()` returns a copy",
      "`.sort()` works on dicts and sets directly",
      "`sorted()` is O(N^2) while `.sort()` is O(N log N)",
    ],
    correctIndex: 0,
  },
  {
    id: "py-enumerate",
    category: "Comprehensions",
    prompt: "How do you loop over `names` with 1-based numbering Pythonically?",
    answer: "`for idx, name in enumerate(names, start=1):` — cleaner and safer than `range(len(names))`.",
    snippet: "for i, name in enumerate(names, start=1):\n    print(f'{i}. {name}')",
    gotcha: "Prefer `enumerate()` and `zip()` over manual index counters.",
    choices: [
      "for i, name in enumerate(names, start=1):",
      "for i, name in names.enumerate(1):",
      "for name, i in index(names, 1):",
      "for i in range(1, names):",
    ],
    correctIndex: 0,
  },
  {
    id: "py-asyncio-gather",
    category: "Async & Modern",
    prompt: "How do you run multiple async coroutines concurrently and collect all their results?",
    answer: "`results = await asyncio.gather(coro1(), coro2())` (or `async with asyncio.TaskGroup()` in 3.11+).",
    snippet: "a, b = await asyncio.gather(fetch_user(1), fetch_posts(1))",
    gotcha: "Calling `await` sequentially inside a loop does NOT run tasks concurrently.",
    choices: [
      "await asyncio.gather(c1(), c2())",
      "await [c1(), c2()]",
      "asyncio.parallel(c1(), c2())",
      "yield from asyncio.all(c1(), c2())",
    ],
    correctIndex: 0,
  },
];

export const PYTHON_CHEAT_SHEET: CheatSheetItem[] = [
  // Comprehensions & Slicing
  {
    id: "cs-list-comp",
    category: "Comprehensions",
    title: "Filtered List Comprehension",
    syntax: "[x * x for x in nums if x % 2 == 0]",
    description: "Transform & filter into a list in one expressive pass.",
    tags: ["list", "filter", "map", "loop"],
  },
  {
    id: "cs-dict-comp",
    category: "Comprehensions",
    title: "Invert / Transform Dictionary",
    syntax: "{v: k for k, v in mapping.items() if v is not None}",
    description: "Swap keys & values or rebuild dicts cleanly.",
    tags: ["dict", "invert", "comprehension"],
  },
  {
    id: "cs-flatten",
    category: "Comprehensions",
    title: "Flatten 2D List",
    syntax: "[item for row in matrix for item in row]",
    description: "Outer loop first, inner loop second; or `itertools.chain.from_iterable(matrix)`.",
    tags: ["nested", "matrix", "flatten"],
  },
  {
    id: "cs-gen-exp",
    category: "Comprehensions",
    title: "Lazy Generator Sum / Any / All",
    syntax: "any(u.is_admin for u in users)",
    description: "Short-circuits on first match with O(1) memory.",
    tags: ["generator", "any", "all", "lazy"],
  },
  {
    id: "cs-slice-idioms",
    category: "Comprehensions",
    title: "Slicing & Shallow Copy Idioms",
    syntax: "rev = a[::-1]  # reverse\nlast3 = a[-3:] # tail\ncopy = a[:]    # shallow copy",
    description: "Zero-IndexError slicing on lists, tuples, and strings.",
    tags: ["slice", "reverse", "copy"],
  },
  // Strings & Formatting
  {
    id: "cs-fstring-fmt",
    category: "Strings & F-Strings",
    title: "F-String Precision, Thousands & Alignment",
    syntax: "f'{price:,.2f}'  # '1,234.50'\nf'{name:>12}'   # right-align 12\nf'{ratio:.1%}'  # '87.5%'",
    description: "Built-in format mini-language for numbers, percentages, and tables.",
    tags: ["f-string", "format", "float", "pad"],
  },
  {
    id: "cs-fstring-debug",
    category: "Strings & F-Strings",
    title: "Self-Documenting Debug F-String",
    syntax: "print(f'{status=}, {len(items)=}')",
    description: "Prints variable name and value directly (Python 3.8+).",
    tags: ["debug", "print", "f-string"],
  },
  {
    id: "cs-str-join",
    category: "Strings & F-Strings",
    title: "Fast String Join & Prefix/Suffix Strip",
    syntax: "', '.join(tags)\ns.removeprefix('https://').removesuffix('/')",
    description: "O(N) string concatenation and safe exact prefix/suffix removal (3.9+).",
    tags: ["join", "removeprefix", "strip"],
  },
  {
    id: "cs-regex",
    category: "Strings & F-Strings",
    title: "Regex Find & Named Capture Groups",
    syntax: "import re\nm = re.search(r'(?P<user>\\w+)@(?P<host>[\\w.-]+)', text)\nm.groupdict() if m else None",
    description: "Extract structured fields cleanly using raw strings `r'...'`.",
    tags: ["re", "regex", "match", "parse"],
  },
  // Dicts, Sets & Collections
  {
    id: "cs-dict-merge",
    category: "Dicts & Stdlib",
    title: "Dict Merge Operator (3.9+)",
    syntax: "cfg = defaults | env_overrides\ncfg |= cli_flags",
    description: "Right-hand keys override left; `|=` updates in place.",
    tags: ["dict", "merge", "union"],
  },
  {
    id: "cs-counter",
    category: "Dicts & Stdlib",
    title: "Frequency Counting with Counter",
    syntax: "from collections import Counter\ncounts = Counter(tokens)\ntop5 = counts.most_common(5)",
    description: "Count occurrences and rank top items in one line.",
    tags: ["collections", "counter", "frequency"],
  },
  {
    id: "cs-defaultdict",
    category: "Dicts & Stdlib",
    title: "Group Items with defaultdict(list)",
    syntax: "from collections import defaultdict\nby_dept = defaultdict(list)\nfor u in users:\n    by_dept[u.dept].append(u)",
    description: "Auto-initializes missing buckets without key checks.",
    tags: ["collections", "group", "dict"],
  },
  {
    id: "cs-deque",
    category: "Dicts & Stdlib",
    title: "O(1) Queue / Sliding Window with deque",
    syntax: "from collections import deque\nrecent = deque(maxlen=100)\nrecent.append(event)\noldest = recent.popleft()",
    description: "Fast double-ended queue with automatic fixed-size ring buffer.",
    tags: ["queue", "bfs", "sliding-window", "deque"],
  },
  {
    id: "cs-itertools",
    category: "Dicts & Stdlib",
    title: "itertools Batched, Chain & Product",
    syntax: "from itertools import batched, chain, product\nlist(batched(range(7), 3))  # [(0,1,2),(3,4,5),(6,)]\nlist(chain.from_iterable(nested))",
    description: "Memory-efficient iterator algebra (`batched` added in Python 3.12).",
    tags: ["itertools", "batch", "chunk", "chain"],
  },
  {
    id: "cs-functools",
    category: "Dicts & Stdlib",
    title: "Memoization & Partial Application",
    syntax: "from functools import cache, partial\n@cache\ndef solve(n): ...\nint_hex = partial(int, base=16)",
    description: "Zero-boilerplate caching and argument pre-binding.",
    tags: ["functools", "cache", "partial", "memoize"],
  },
  // Files, JSON & Paths
  {
    id: "cs-pathlib",
    category: "Files & Data",
    title: "pathlib Read, Write & Recursive Glob",
    syntax: "from pathlib import Path\nroot = Path('src')\npy_files = list(root.rglob('*.py'))\n(root / 'out.txt').write_text('done\\n', encoding='utf-8')",
    description: "Modern object-oriented filesystem paths across OSes.",
    tags: ["pathlib", "glob", "file", "io"],
  },
  {
    id: "cs-json",
    category: "Files & Data",
    title: "Read / Pretty-Write JSON",
    syntax: "import json\ndata = json.loads(Path('in.json').read_text())\nPath('out.json').write_text(json.dumps(data, indent=2, sort_keys=True))",
    description: "Deterministic human-readable JSON serialization.",
    tags: ["json", "serialize", "parse"],
  },
  {
    id: "cs-csv",
    category: "Files & Data",
    title: "Stream CSV Rows as Dictionaries",
    syntax: "import csv\nwith open('data.csv', newline='', encoding='utf-8') as f:\n    rows = list(csv.DictReader(f))",
    description: "Access columns by header name safely with `newline=''`.",
    tags: ["csv", "dictreader", "table"],
  },
  {
    id: "cs-datetime",
    category: "Files & Data",
    title: "Timezone-Aware UTC Datetime & ISO-8601",
    syntax: "from datetime import datetime, timezone\nnow = datetime.now(timezone.utc)\niso = now.isoformat()\nparsed = datetime.fromisoformat(iso)",
    description: "Avoid naive `utcnow()` (deprecated); always attach `timezone.utc`.",
    tags: ["datetime", "utc", "iso", "time"],
  },
  // Functions, OOP & Typing
  {
    id: "cs-dataclass",
    category: "OOP & Typing",
    title: "Immutable Slotted Dataclass",
    syntax: "from dataclasses import dataclass, field\n@dataclass(frozen=True, slots=True)\nclass Job:\n    id: str\n    tags: tuple[str, ...] = ()",
    description: "Low-memory, hashable value objects with clean `__repr__`.",
    tags: ["dataclass", "slots", "frozen", "class"],
  },
  {
    id: "cs-typing",
    category: "OOP & Typing",
    title: "Modern PEP 604 Type Hints (3.10+)",
    syntax: "def find(items: list[str], key: str | None = None) -> dict[str, int]: ...",
    description: "Use built-in generics (`list[...]`, `dict[...]`) and `X | None` union syntax.",
    tags: ["typing", "annotations", "union", "mypy"],
  },
  {
    id: "cs-match",
    category: "OOP & Typing",
    title: "Structural Pattern Matching (3.10+)",
    syntax: "match event:\n    case {'type': 'click', 'x': x, 'y': y}:\n        handle(x, y)\n    case _:\n        ignore()",
    description: "Destructure dicts, sequences, and dataclasses with guard clauses.",
    tags: ["match", "case", "pattern"],
  },
  {
    id: "cs-contextmanager",
    category: "OOP & Typing",
    title: "Generator Context Manager",
    syntax: "from contextlib import contextmanager\n@contextmanager\ndef timer(label):\n    t0 = time.perf_counter()\n    try: yield\n    finally: print(f'{label}: {time.perf_counter()-t0:.3f}s')",
    description: "Build reusable `with` blocks using `try / yield / finally`.",
    tags: ["contextlib", "with", "timer"],
  },
  // CLI, Testing & Env
  {
    id: "cs-venv",
    category: "CLI & Tooling",
    title: "Create & Activate Virtual Environment",
    syntax: "python3 -m venv .venv && source .venv/bin/activate",
    description: "Isolate project dependencies cleanly per repo.",
    tags: ["venv", "pip", "cli", "env"],
  },
  {
    id: "cs-http-server",
    category: "CLI & Tooling",
    title: "One-Line Local HTTP File Server",
    syntax: "python3 -m http.server 8000 --bind 127.0.0.1",
    description: "Serve the current folder instantly on localhost.",
    tags: ["http", "server", "cli", "oneliner"],
  },
  {
    id: "cs-json-tool",
    category: "CLI & Tooling",
    title: "Pretty-Print JSON in Terminal",
    syntax: "curl -s https://api.github.com | python3 -m json.tool",
    description: "Zero-install JSON formatter & validator in any shell.",
    tags: ["json", "cli", "pipe", "pretty"],
  },
  {
    id: "cs-subprocess",
    category: "CLI & Tooling",
    title: "Run Shell Command Safely with Capture",
    syntax: "import subprocess\nres = subprocess.run(['git', 'status', '-s'], capture_output=True, text=True, check=True)\nprint(res.stdout)",
    description: "Avoid `shell=True` injection; pass argument list with `check=True`.",
    tags: ["subprocess", "shell", "exec"],
  },
  {
    id: "cs-argparse",
    category: "CLI & Tooling",
    title: "Minimal CLI Script with argparse",
    syntax: "import argparse\np = argparse.ArgumentParser()\np.add_argument('file'); p.add_argument('-v', '--verbose', action='store_true')\nargs = p.parse_args()",
    description: "Auto-generates `--help`, flags, and positional parsing.",
    tags: ["argparse", "cli", "flags"],
  },
];
