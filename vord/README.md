# Vord

Maths, code and chemistry at the core.

Offline-first notes app: React, TipTap, KaTeX, Tauri.

## Run
    npm install
    npm run dev          # browser, stores notes in IndexedDB
    npm run tauri dev    # desktop, stores notes in SQLite (needs Rust)
    npm test

The desktop build needs the Tauri prerequisites: https://tauri.app/start/prerequisites/

## What draws you in

The first launch opens on the **landing page**: a calculus tour on millimetre paper, navy and paper white with
derivative orange and integral green. Everything on it is live, not a screenshot:

- **Hero** – a tangent line sweeps along `sin x` (or three other curves) while the derivative is traced beside it, with
  the slope read off live. Play/pause and a speed slider sit under the plots.
- **Derivatives** – drag the orange point on `x³ − 3x` and the dots you leave behind *are* the derivative. A secant
  slider (`h`) shows it closing in on the tangent; the limit definition has hoverable terms.
- **Integrals** – Riemann rectangles re-fit smoothly as the partition slider moves, with left/midpoint/right/trapezoid
  samples, draggable bounds, and the accumulation function `F(x)` drawn beside it.
- **Limits** – drag the orange ε handle and δ snaps to the widest window that works, then flashes green to confirm.
  Turn auto-fit off and widen δ by hand to see the escaping part of the curve turn red.
- **Step-through proofs** – press `N` or `→` anywhere in a proof card and each step moves the picture with it.
- **Practice** – six applied problems (related rates, optimisation, area, distance from velocity, limits, an ε–δ proof)
  with a hint ladder and worked solutions. *Practice in a note* opens the problem in the editor as a problem block.

Every plot zooms with the scroll wheel about the cursor, pans by dragging, and keeps a labelled 1-2-5 grid at any zoom.
The page is also reachable later from the **Vord** brand mark or `Ctrl+Shift+H`; the header's *My notes* returns to work.

## What a user likes

- **Maths that types itself.** `a/b` + space is a fraction, `sqrt(x)` a root, `theta` a θ, `[1,2;3,4]` a matrix.
  Backspace straight after a conversion brings the text back; click any equation to edit it in a visual editor.
- **Exam-ready blocks.** Definition, Theorem, Proof, Example, Note, Tip, Warning and Question callouts, each with a
  colour, a badge, a title and an optional fold. Problem blocks keep hints behind a button and show the solution last;
  fill-in templates (theorem, worked example, common mistake, formula card) and a block maker cover anything else.
- **Code that reads like code.** Code blocks run on CodeMirror with 23 languages, a full syntax palette, completion,
  bracket matching, delimiter checks, line numbers and a copy button. Code in AI output is highlighted too.
- **Toolbar that knows the state.** Bold, lists, headings and code block light up when the cursor is in them, every
  tool carries its shortcut, and a status line counts words and characters.
- **Selection that is easy to see.** Text selection, CodeMirror selection, block selection (`Esc`, then `↑`/`↓`,
  `Shift` for several) and the `/` menu all share one accent tint.
- **Plans the work.** To-dos inside pages flow into a Tasks database with **Today** (due and overdue), a calendar you
  drag tasks onto, and **Goals** broken into tasks with a progress bar; a **Graph** of pages, links and tags, **Books**
  that collect pages and smaller books, **Source control** with versions to restore, and a **Solutions** workspace where
  maths is written by tapping.
- **Stays out of the way.** Hide the sidebar (`Ctrl+\`), focus mode (`Ctrl+Shift+F`), typewriter mode, handwriting,
  drawings, a command palette that also navigates (`Ctrl+K`), light and dark themes, and reduced-motion preferences
  respected throughout.
- **Local first.** Notes stay on the machine: IndexedDB in the browser, SQLite in the desktop app. No account.

## Workflow

1. **Start** from the landing page: *Start a note* for a blank page, or *Practice in a note* to keep a problem with its
   hints and checklist. Pages sit in the sidebar tree; `+` on a row makes a subpage.
2. **Write** prose as usual; maths inline with `$…$`, display equations with `$$` + space or the toolbar's Σ button.
   `/` opens the block menu (headings, matrices, integrals, callouts, code, tables, problems).
3. **Structure** with callouts: `[!definition]`, `[!theorem]`, `[!proof]` typed at the start of a line, or the toolbar's
   *Insert block* list. The ⌃⌄ button makes any callout collapsible.
4. **Code** with the language picker (or leave it on *auto*). Copy with the button; the linter flags unbalanced
   brackets and broken strings as you type.
5. **Study**: to-dos inside pages flow into the Tasks database; Pipelines chain AI cards into notes; the Study view
   revises problems. The landing page's labs are the fastest way to demonstrate a concept in class.
6. **Find** anything with `Ctrl+K`: notes by text, plus *Go to Home / Pipelines / Study*.

## Keyboard

| Key | Does |
| --- | --- |
| `Ctrl+K` | Search and commands |
| `Ctrl+N` | New note (desktop; browsers keep this key) |
| `Ctrl+\` | Hide or show the sidebar |
| `Ctrl+Shift+H` | Landing page |
| `Ctrl+Shift+F` | Focus mode |
| `Esc` | Select the current block; `Esc` again clears |
| `N` / `→`, `P` / `←`, `R` | Step proofs on the landing page (point at the card first) |
| `Ctrl+B` `Ctrl+I` `Ctrl+Shift+S` | Bold, italic, strikethrough |
| `Ctrl+Alt+1..3` | Headings |
| `Ctrl+Shift+7/8/9` | Numbered, bullet, to-do lists |
| `Ctrl+Alt+C` | Code block |

## Typing shortcuts
| Type | Get |
| --- | --- |
| `a/b` then space | fraction |
| `sqrt(x)` | square root |
| `theta` then space | θ |
| `RR` `NN` `ZZ` `->` `<=` then space | ℝ ℕ ℤ → ≤ |
| `[1,2;3,4]` | matrix |
| `$e^x$` | inline equation |
| `$$` then space on an empty line | display equation |
| `/` | command menu |
| `>` `[!note]` `text` then space | callout |

## AI pipeline API
The pipeline backend requires an OpenRouter API key. Set it in the environment before starting the Spring Boot process:

    # PowerShell
    $env:OPENROUTER_API_KEY = "your-key"
    cd ..\vord-api
    .\mvnw.cmd spring-boot:run

Do not commit the key or place it in `application.yaml`.

## Where things live
- `src/landing/`: the calculus page. `calculus.ts` and `plot.ts` are the pure maths and view code;
  `usePlotCanvas.ts` handles zoom, pan and the grid; `Hero.tsx`, `DerivativeLab.tsx`, `IntegralLab.tsx`, `LimitLab.tsx`
  are the labs; `problems.ts` holds the practice data and builds the note a problem opens as.
- `src/editor/mathRules.ts`: shortcuts and snippets
- `src/editor/extensions.ts`: editor features. Add your Excalidraw node here
- `src/editor/commands.ts`: the `/` menu
- `src/editor/Callout.tsx`: callout types, colours and the fold
- `src/blocks/`: fill-in block templates and the block maker
- `src/goals/`, `src/graph/`, `src/solutions/`: the Goals, Graph and Solutions views
- `src/editor/codeTools.ts`: the language registry; `CodeBlockView.tsx` draws the code editor
- `src/pipelines/highlight.ts`: highlight.js registry shared by the editor and AI output
- `src/storage/`: saving and search

## Adding Excalidraw
Install `@excalidraw/excalidraw`, make a TipTap node with a React node view, keep the drawing's
elements in a node attribute, add the node in `extensions.ts` and an entry in `commands.ts`.
It then saves with the note like everything else.
