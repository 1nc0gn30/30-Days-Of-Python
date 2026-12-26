# 30 Days of Python

Interactive 30-day Python 3 study web app in React and TypeScript with an in-browser practice sandbox and 60 quizzes.

## What It Does

- **30 Structured Lessons (`src/data/curriculum.ts`):** Organizes Python 3 topics into four weekly phases covering Foundations (Days 1–7), Data & Functions (Days 8–14), Modules & OOP (Days 15–21), and Modern Python & Capstone (Days 22–30).
- **In-Browser Python Practice Lab (`src/lib/pythonSandbox.ts`, `src/components/PracticeLab.tsx`):** Evaluates a client-side Python 3 subset supporting `print()`, variables, arithmetic, f-strings, conditionals, lists, dicts, tuples, sets, loops, functions, list comprehensions, `try/except`, classes, decorators, generators, lambdas, and `math`/`random`/`json`/`re`/`datetime` helpers with task checks and live variable inspection.
- **60 Knowledge-Check Quizzes (`src/data/exercises.ts`):** Provides two multiple-choice questions with explanations for each day, saving progress in `localStorage`.
- **Zero-Key Local Tutor (`src/lib/pythonTutor.ts`, `src/components/AITutor.tsx`):** Answers syntax queries, diagnoses common errors (`IndentationError`, `SyntaxError`, `NameError`, `TypeError`, `KeyError`, `IndexError`, `ZeroDivisionError`), and offers hints and reference solutions locally, with optional Gemini BYOK support (`@google/genai`).
- **Curriculum Search & Navigation (`src/components/Sidebar.tsx`, `src/components/LessonView.tsx`):** Filters days by keyword, concept, or status (`All`, `Todo`, `Done`), supports `?day=N` deep-links, and navigates with `Alt+Left` and `Alt+Right`.

## Tech Stack & Structure

- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react`, `motion`, `react-markdown`
- **Optional AI / Tooling:** `@google/genai`, `tsx`, `dotenv`, `express`
- **Hosting:** Static SPA output (`dist/`) configured via `netlify.toml` and `public/_redirects`

| Path | Purpose |
| :--- | :--- |
| `src/App.tsx` | Root application shell, state persistence, and keyboard shortcuts |
| `src/components/` | `LessonView`, `PracticeLab`, `AITutor`, `Sidebar`, and `Onboarding` views |
| `src/data/` | 30-day `curriculum.ts`, 60-question `exercises.ts`, and `wisdom.ts` |
| `src/lib/` | Client-side `pythonSandbox.ts` evaluator, `pythonTutor.ts`, and `utils.ts` |
| `public/` | Static icons, `manifest.json`, `robots.txt`, `sitemap.xml`, and `_redirects` |
| `tests/app.test.ts` | Automated tests for curriculum, sandbox, tutor, and deployment checks |

## Quickstart

```bash
git clone https://github.com/1nc0gn30/30-Days-Of-Python.git
cd 30-Days-Of-Python
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:3000`.

### Verification & Build

```bash
npm run lint    # TypeScript type-check (tsc --noEmit)
npm test        # Run tests/app.test.ts via tsx
npm run build   # Build production bundle into dist/
npm run preview # Preview the built bundle locally
```

---

Engineered by Neal Frazier Tech ([@1nc0gn30](https://github.com/1nc0gn30)) • [NullAI Platform](https://nullai.tech)

---

**Ecosystem:** [nullai.tech](https://nullai.tech) · [zoth.tech](https://zoth.tech) · [1nc0gn30.si](https://1nc0gn30.si) · [nealfrazier.tech](https://www.nealfrazier.tech)
