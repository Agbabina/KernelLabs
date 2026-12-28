# Fonts

Kernel Labs ships its fonts as self-hosted files installed through npm
(`@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`,
`@fontsource/caveat`), so there are no external font requests and the app works offline.

This folder is for **optional local overrides**. Drop a `.ttf` file here with one of the
names below and it takes precedence over the bundled font — no code changes needed:

| File                    | Font              | Used for                          |
| ----------------------- | ----------------- | -------------------------------- |
| `PlusJakartaSans.ttf`   | Plus Jakarta Sans | The whole application UI         |
| `JetBrainsMono.ttf`     | JetBrains Mono    | Code blocks and technical content |
| `Caveat.ttf`           | Caveat            | The handwriting editor font       |

The `.ttf` files are intentionally gitignored so each machine can carry its own copies.

## Fonts stored here
- `SpaceGrotesk.woff2`: Space Grotesk, © The Space Grotesk Project Authors, SIL Open Font License 1.1.
- `Excalifont-*.woff2`: Excalifont from the Excalidraw project, SIL Open Font License 1.1.
