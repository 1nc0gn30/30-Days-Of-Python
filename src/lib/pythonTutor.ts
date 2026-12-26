import type { Lesson } from "../data/curriculum";
import { DAY_EXERCISES } from "../data/exercises";

export const DEFAULT_ZOTH_BOT_URL = "https://zothos.tailb0828c.ts.net:8190";

interface ErrorGuide {
  pattern: RegExp;
  name: string;
  explanation: string;
  fix: string;
}

const ERROR_GUIDES: ErrorGuide[] = [
  {
    pattern: /indentationerror|indent/i,
    name: "IndentationError",
    explanation:
      "Python uses consistent leading spaces (4 spaces per level) instead of curly braces to group code blocks under `if`, `for`, `while`, `def`, and `class`.",
    fix: "Make sure every line inside a block has the exact same 4-space indent (use the `Tab` quick-key on mobile), and never mix tabs and spaces.",
  },
  {
    pattern: /syntaxerror|syntax|colon|eol while scanning|unterminated/i,
    name: "SyntaxError",
    explanation:
      "Python couldn't parse a statement — usually from a missing colon (`:`), unclosed quote/parenthesis, or using `=` instead of `==` in a condition.",
    fix: "Check the line reported in the error AND the line immediately above it for unclosed `()`, `[]`, quotes, or missing `:`.",
  },
  {
    pattern: /nameerror|not defined/i,
    name: "NameError",
    explanation:
      "You referenced a variable or function name before defining it, or misspelled its capitalization (Python is case-sensitive).",
    fix: "Verify the exact spelling and ensure the variable is assigned before the line that reads it.",
  },
  {
    pattern: /typeerror|concatenate|unsupported operand|not callable|not subscriptable/i,
    name: "TypeError",
    explanation:
      "An operation received incompatible types (for example, adding a `str` and an `int`, calling a non-function, or trying to modify an immutable tuple).",
    fix: "Inspect values with `type(x)` and convert explicitly (`str(x)`, `int(x)`) or use an f-string like `f\"Age: {age}\"`.",
  },
  {
    pattern: /valueerror|invalid literal/i,
    name: "ValueError",
    explanation:
      "A function received an argument of the right type but an invalid value (such as `int(\"abc\")` or unpacking the wrong number of items).",
    fix: "Validate user/string input before conversion or guard with `try ... except ValueError:`.",
  },
  {
    pattern: /attributeerror|has no attribute/i,
    name: "AttributeError",
    explanation:
      "You accessed a method or property that doesn't exist on that object type (for example, calling `.append()` on a `tuple` or `None`).",
    fix: "Check the value's actual type (`print(type(obj))`) — remember `list.sort()` returns `None` in-place!",
  },
  {
    pattern: /keyerror/i,
    name: "KeyError",
    explanation:
      "You looked up a dictionary key with `d[key]` that doesn't exist in that dictionary.",
    fix: "Use `d.get(key, default)` or wrap the lookup in `try ... except KeyError:`.",
  },
  {
    pattern: /indexerror|out of range/i,
    name: "IndexError",
    explanation:
      "Your index went past the start or end of a list/string. Remember Python lists start at index `0` and end at `len(items) - 1`.",
    fix: "Check `len(items)` or use negative indexing (`items[-1]` for the last element).",
  },
  {
    pattern: /zerodivisionerror|divide by zero/i,
    name: "ZeroDivisionError",
    explanation: "You divided or took modulo by `0`.",
    fix: "Guard with `if divisor != 0:` or catch `ZeroDivisionError` in a `try/except` block.",
  },
  {
    pattern: /unboundlocalerror/i,
    name: "UnboundLocalError",
    explanation:
      "A function tried to read a local variable before assigning to it (often because you modified an outer variable inside a function without `nonlocal` or returning a new value).",
    fix: "Pass the variable as a parameter and `return` the updated value instead of mutating globals.",
  },
  {
    pattern: /recursionerror|maximum recursion/i,
    name: "RecursionError",
    explanation:
      "A recursive function called itself too many times without reaching a base case.",
    fix: "Ensure your base case (`if n <= 1: return ...`) is checked first and every recursive step shrinks the problem.",
  },
  {
    pattern: /modulenotfounderror|importerror/i,
    name: "ModuleNotFoundError",
    explanation:
      "Python couldn't locate the imported module name, or the module isn't installed in your active virtual environment.",
    fix: "Verify spelling, activate your `venv`, and install external packages with `pip install <pkg>`. In this browser sandbox, core Python built-ins and `math`/`json`/`re`/`random`/`datetime` work locally.",
  },
  {
    pattern: /execution limit exceeded|infinite loop/i,
    name: "Infinite Loop Guard",
    explanation:
      "A `while` loop never made its condition `False`, so the sandbox stopped it to keep your browser responsive.",
    fix: "Update the loop counter or state variable inside the `while` block (e.g., `i += 1`) or add a `break` condition.",
  },
];

interface ConceptGuide {
  pattern: RegExp;
  title: string;
  summary: string;
  snippet: string;
}

const CONCEPT_GUIDES: ConceptGuide[] = [
  {
    pattern: /\b(list comprehension|comprehension)\b/i,
    title: "List Comprehensions",
    summary:
      "A concise way to build lists in one readable expression: `[transform for item in iterable if condition]`.",
    snippet: "evens_squared = [n * n for n in range(1, 11) if n % 2 == 0]\nprint(evens_squared)",
  },
  {
    pattern: /\b(f-string|fstring|format string)\b/i,
    title: "f-Strings (Formatted String Literals)",
    summary:
      "Prefix a string with `f` and embed any Python expression inside `{...}`. Supports precision formatting like `{pi:.2f}`.",
    snippet: 'name, score = "Ada", 98.456\nprint(f"{name} scored {score:.1f}%")',
  },
  {
    pattern: /\b(slic|slice|\[::|\[::-1\])\b/i,
    title: "Sequence Slicing (`seq[start:stop:step]`)",
    summary:
      "`start` is inclusive, `stop` is exclusive, and `step` sets the stride. Use `[::-1]` to reverse any list or string.",
    snippet: 'word = "Python"\nprint(word[:3], word[-2:], word[::-1])',
  },
  {
    pattern: /\b(lambda|anonymous function)\b/i,
    title: "Lambda Functions",
    summary:
      "Small single-expression functions (`lambda args: expr`), ideal as `key=` callbacks for `sorted()`, `min()`, or `max()`.",
    snippet: 'pairs = [("b", 2), ("a", 5), ("c", 1)]\nprint(sorted(pairs, key=lambda p: p[1]))',
  },
  {
    pattern: /\b(decorator|@)\b/i,
    title: "Decorators",
    summary:
      "A decorator wraps a function to add behavior (logging, timing, caching) without modifying the function's body.",
    snippet: 'def trace(fn):\n    def wrapper(*args):\n        print("Calling", fn.__name__)\n        return fn(*args)\n    return wrapper',
  },
  {
    pattern: /\b(generator|yield)\b/i,
    title: "Generators & `yield`",
    summary:
      "Using `yield` produces values lazily one at a time instead of building a full list in memory.",
    snippet: "def countdown(n):\n    while n > 0:\n        yield n\n        n -= 1\nprint(list(countdown(3)))",
  },
  {
    pattern: /\b(dict|dictionary|items\(\)|keys\(\))\b/i,
    title: "Dictionaries (`dict`)",
    summary:
      "Key-value hash maps with O(1) average lookup. Iterate pairs with `for k, v in d.items():` and read safely with `d.get(k, default)`.",
    snippet: 'counts = {"py": 30, "c": 30}\nfor lang, days in counts.items():\n    print(f"{lang}: {days} days")',
  },
  {
    pattern: /\b(args|kwargs|\*args|\*\*kwargs)\b/i,
    title: "`*args` and `**kwargs`",
    summary:
      "`*args` collects extra positional arguments as a tuple; `**kwargs` collects extra keyword arguments as a dict.",
    snippet: "def summarize(*nums, **meta):\n    return sum(nums), meta\nprint(summarize(1, 2, 3, topic='math'))",
  },
];

function extractCodeBlocks(markdown: string): string[] {
  const blocks: string[] = [];
  const regex = /```(?:python|bash)?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(markdown)) !== null) {
    blocks.push(m[1].trim());
  }
  return blocks;
}

function extractSections(markdown: string): { heading: string; body: string }[] {
  const parts = markdown.split(/^##\s+/m).slice(1);
  return parts.map((chunk) => {
    const [firstLine, ...rest] = chunk.split("\n");
    return {
      heading: firstLine.trim(),
      body: rest.join("\n").trim(),
    };
  });
}

function describePythonLine(rawLine: string, lineNum: number): string | null {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  const indent = rawLine.length - rawLine.trimStart().length;
  const scope = indent > 0 ? " (inside block)" : "";

  if (/^def\s+(\w+)\s*\(([^)]*)\):/.test(trimmed)) {
    const m = trimmed.match(/^def\s+(\w+)\s*\(([^)]*)\):/);
    return `- **Line ${lineNum}**: Defines function \`${m?.[1]}\` taking parameters \`(${m?.[2] || ""})\`${scope}.`;
  }
  if (/^class\s+(\w+)/.test(trimmed)) {
    const m = trimmed.match(/^class\s+(\w+)/);
    return `- **Line ${lineNum}**: Declares class \`${m?.[1]}\` blueprint${scope}.`;
  }
  if (/^for\s+(.+)\s+in\s+(.+):/.test(trimmed)) {
    const m = trimmed.match(/^for\s+(.+)\s+in\s+(.+):/);
    return `- **Line ${lineNum}**: Loops \`${m?.[1]}\` over every element of \`${m?.[2]}\`${scope}.`;
  }
  if (/^while\s+(.+):/.test(trimmed)) {
    const m = trimmed.match(/^while\s+(.+):/);
    return `- **Line ${lineNum}**: Repeats its indented block while \`${m?.[1]}\` stays truthy${scope}.`;
  }
  if (/^(if|elif)\s+(.+):/.test(trimmed)) {
    const m = trimmed.match(/^(if|elif)\s+(.+):/);
    return `- **Line ${lineNum}**: Branches with \`${m?.[1]}\` when \`${m?.[2]}\` evaluates to \`True\`${scope}.`;
  }
  if (/^else:/.test(trimmed)) {
    return `- **Line ${lineNum}**: Fallback branch when previous conditions were \`False\`${scope}.`;
  }
  if (/^return\b/.test(trimmed)) {
    return `- **Line ${lineNum}**: Exits the function and sends back \`${trimmed.replace(/^return\s*/, "") || "None"}\`${scope}.`;
  }
  if (/^print\s*\(/.test(trimmed)) {
    return `- **Line ${lineNum}**: Displays formatted output to stdout (\`${trimmed}\`)${scope}.`;
  }
  if (/^(?:from\s+\S+\s+)?import\s+/.test(trimmed)) {
    return `- **Line ${lineNum}**: Imports module bindings (\`${trimmed}\`).`;
  }
  if (/^try:|^except\b|^finally:/.test(trimmed)) {
    return `- **Line ${lineNum}**: Exception handling guard (\`${trimmed}\`).`;
  }
  if (/^[A-Za-z_]\w*\s*=\s*.+/.test(trimmed)) {
    const [lhs, ...rhsParts] = trimmed.split("=");
    return `- **Line ${lineNum}**: Binds variable \`${lhs.trim()}\` to \`${rhsParts.join("=").trim()}\`${scope}.`;
  }
  return `- **Line ${lineNum}**: Evaluates \`${trimmed}\`${scope}.`;
}

export function buildCodeWalkthrough(code: string, title: string): string {
  const lines = code.split("\n");
  const steps = lines
    .map((line, i) => describePythonLine(line, i + 1))
    .filter((s): s is string => Boolean(s))
    .slice(0, 10);

  if (steps.length === 0) {
    return `No executable statements found to walk through for **${title}**.`;
  }

  return [
    `### Line-by-Line Walkthrough · ${title}`,
    ...steps,
    "",
    "Try tweaking one variable or condition in the **Practice Lab** and re-running to verify how each step changes the output.",
  ].join("\n");
}

export function generateLocalTutorReply(
  question: string,
  lesson: Lesson,
  currentCode?: string
): string {
  const q = question.trim();
  const lower = q.toLowerCase();
  const exercise = DAY_EXERCISES[lesson.id];
  const sections = extractSections(lesson.content);
  const codeBlocks = extractCodeBlocks(lesson.content);

  // 1. Specific Python error diagnostics
  for (const guide of ERROR_GUIDES) {
    if (guide.pattern.test(q)) {
      return [
        `### Debugging \`${guide.name}\``,
        guide.explanation,
        "",
        `**How to fix it:** ${guide.fix}`,
        "",
        exercise
          ? `For **Day ${lesson.id} (${lesson.title})**, compare your snippet against the starter code in the Practice Lab or ask for a **walkthrough**.`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  // 2. Code walkthrough request (or user pasted multi-line Python code)
  const looksLikeCode = q.includes("\n") && /(def |for |if |print\(|=)/.test(q);
  if (looksLikeCode) {
    return buildCodeWalkthrough(q, `Your Snippet (Day ${lesson.id})`);
  }
  if (/\b(walkthrough|walk through|line by line|explain my code|trace|step by step)\b/i.test(lower)) {
    const snippet = currentCode?.trim() || exercise?.solutionCode || codeBlocks[0] || "";
    if (snippet) {
      return buildCodeWalkthrough(snippet, `Day ${lesson.id}: ${lesson.title}`);
    }
  }

  // 3. Solution / example request
  if (/\b(solution|answer|solve|show me|example code|working example)\b/i.test(lower) && exercise) {
    return [
      `Here is a working reference solution for **Day ${lesson.id}: ${lesson.title}**:`,
      "",
      "```python",
      exercise.solutionCode,
      "```",
      "",
      `**Why it works:** It exercises ${exercise.concepts.map((c) => `\`${c}\``).join(", ")}. Tap **Solution** in the Practice Lab to load it and experiment.`,
    ].join("\n");
  }

  // 4. Hint / task / stuck request
  if (/\b(hint|stuck|task|exercise|help|start|challenge)\b/i.test(lower) && exercise) {
    const checklist = exercise.validation.codeMustInclude?.length
      ? `\n**Required building blocks:** ${exercise.validation.codeMustInclude.map((t) => `\`${t.trim()}\``).join(", ")}`
      : "";
    return [
      `### Hint for Day ${lesson.id}: ${lesson.title}`,
      exercise.checkHint,
      checklist,
      "",
      `**Key concepts:** ${exercise.concepts.map((c) => `\`${c}\``).join(" · ")}`,
      "",
      "Run the starter code in the **Practice Lab** first, then change one line at a time and hit **Check Task**.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // 5. Pitfalls / mistakes / gotchas
  if (/\b(pitfall|mistake|gotcha|avoid|wrong|careful)\b/i.test(lower)) {
    const pitfallLine = lesson.content.match(
      /###\s*(?:⚠️|💡)[^\n]*\n([\s\S]*?)(?:\n###|\n---|$)/
    );
    if (pitfallLine) {
      return [
        `### Watch Out on Day ${lesson.id} (${lesson.title})`,
        pitfallLine[1].trim(),
        "",
        "Run small experiments in the Practice Lab to verify edge cases before marking the day complete.",
      ].join("\n");
    }
  }

  // 6. Core concept dictionary
  for (const concept of CONCEPT_GUIDES) {
    if (concept.pattern.test(q)) {
      return [
        `### ${concept.title}`,
        concept.summary,
        "",
        "```python",
        concept.snippet,
        "```",
      ].join("\n");
    }
  }

  // 7. Keyword match against lesson sections
  const queryWords = lower
    .replace(/[^a-z0-9_\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          "what",
          "how",
          "does",
          "why",
          "can",
          "you",
          "the",
          "for",
          "this",
          "with",
          "explain",
          "about",
          "simply",
        ].includes(w)
    );

  let bestSection: { heading: string; body: string; score: number } | null = null;
  for (const sec of sections) {
    const haystack = `${sec.heading} ${sec.body}`.toLowerCase();
    let score = 0;
    for (const w of queryWords) {
      if (sec.heading.toLowerCase().includes(w)) score += 3;
      else if (haystack.includes(w)) score += 1;
    }
    if (score > 0 && (!bestSection || score > bestSection.score)) {
      bestSection = { ...sec, score };
    }
  }

  if (bestSection) {
    const excerpt = bestSection.body.split("\n---")[0].trim();
    return [
      `### ${bestSection.heading} (Day ${lesson.id})`,
      excerpt,
      "",
      "Ask for a **walkthrough**, a **hint**, or paste an error traceback anytime.",
    ].join("\n");
  }

  // 8. General grounded lesson summary & syntax overview
  const firstCode = codeBlocks[0] || exercise?.starterCode || "";
  return [
    `### Day ${lesson.id}: ${lesson.title}`,
    lesson.summary,
    "",
    exercise
      ? `**Core concepts:** ${exercise.concepts.map((c) => `\`${c}\``).join(", ")}`
      : "",
    firstCode ? "\n```python\n" + firstCode + "\n```" : "",
    "",
    exercise ? `**Today's task:** ${exercise.checkHint}` : "",
    "",
    "_Running 100% offline with the built-in Python Rule-Based Tutor. Optional Zoth Bot OS relay can be enabled in Settings when online._",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function queryZothBotOS(
  endpoint: string,
  question: string,
  lesson: Lesson,
  currentCode?: string
): Promise<string | null> {
  const base = endpoint.trim().replace(/\/+$/, "");
  if (!base) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const prompt = `You are a concise Python 3 tutor helping with Day ${lesson.id}: ${lesson.title}.
Summary: ${lesson.summary}
${currentCode ? `Learner code:\n\`\`\`python\n${currentCode}\n\`\`\`\n` : ""}
Question: ${question}
Answer concisely in Markdown.`;

    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: prompt, context: `python-day-${lesson.id}` }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text =
      data?.reply ||
      data?.response ||
      data?.message ||
      data?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim().length > 0 ? text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getQuickPrompts(lesson: Lesson): string[] {
  return [
    `Explain ${lesson.title} simply`,
    "Give me a hint for today's task",
    "Walk through today's code line by line",
    "What is a common pitfall here?",
    "Show me a working example",
  ];
}
