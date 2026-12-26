# KernelLabs

Maths, code and chemistry at the core.

Offline-first notes app: React, TipTap, KaTeX, Tauri.

## Run
    npm install
    npm run dev          # browser, stores notes in IndexedDB
    npm run tauri dev    # desktop, stores notes in SQLite (needs Rust)
    npm test

The desktop build needs the Tauri prerequisites: https://tauri.app/start/prerequisites/

## AI pipeline API
The pipeline backend requires an OpenRouter API key. Set it in the environment before starting the Spring Boot process:

    # PowerShell
    $env:OPENROUTER_API_KEY = "your-key"
    cd ..\kernellabs-api
    .\mvnw.cmd spring-boot:run

Do not commit the key or place it in `application.yaml`.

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

Backspace straight after a conversion brings your text back. Click an equation to edit it.
`Ctrl+K` opens search and commands. `Ctrl+N` makes a new note (desktop; browsers keep this key for themselves).

## Where things live
- `src/editor/mathRules.ts`: shortcuts and snippets
- `src/editor/extensions.ts`: editor features. Add your Excalidraw node here
- `src/editor/commands.ts`: the `/` menu
- `src/storage/`: saving and search

## Adding Excalidraw
Install `@excalidraw/excalidraw`, make a TipTap node with a React node view, keep the drawing's
elements in a node attribute, add the node in `extensions.ts` and an entry in `commands.ts`.
It then saves with the note like everything else.
