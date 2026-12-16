# CLAUDE.md — Virtual Physics Lab

Interactive CBSE/NCERT Class XII Physics lab (2026–27): 72 experiment modules, 15 board practicals, a circuit bench.
Every apparatus is a live simulator: control → physics model → instrument → reading → graph → notebook.
Live: https://anveshix.github.io/virtual-physics-lab/ · Full handover: `docs/HANDOVER.md` (read the section you need).

## Stack and commands (Node 22)
React 18 + Vite + TypeScript strict; SVG/Canvas 2D (Three.js only for genuine 3D); Vitest + Playwright.
- `npm run typecheck`, `npm run lint`, `npm test` — run all three before every push.
- `npm run catalogue -- --check` after adding or renaming an experiment (regenerates `*.meta.ts`).
- `npm run build` / `npm run build:portable` (one offline file in `portable/`); `npm run audit` = real-Chromium layout audit.
- Deploy: push to `main` → `.github/workflows/deploy.yml` → GitHub Pages.

## Map
- `src/physics-engine/` pure model, SI units, no React. `physics.test.ts` pins NCERT/CODATA anchor values.
- `src/simulations/experiments/<slug>.tsx` ONE file per experiment: exports `meta`, `definition`, `education`,
  `compute`, `renderStage`, default component. Reference: `ohms-law.tsx`.
- `src/components/` shell, StageKit controls, instruments, bench. `src/i18n/` en/hi (fallback-safe).

## Rules that must not be broken
1. Physics is the single source of truth: the view only draws what `compute` returns. No static diagrams or faked readings.
2. `meta` is the only source for listing fields; never hand-copy them. `catalogue.test.ts` checks the CBSE practical table.
3. Every new formula gets an anchor test with a textbook value. Units stay SI inside the engine.
4. Offline: the portable build must run from `file://` with no network.
5. Accessibility is a feature: keyboard, ARIA values, 360 px with no horizontal scroll, reduced motion.

## Working style
- Think before coding, keep changes small and surgical, define how you will verify. Full text:
  `.claude/skills/karpathy-guidelines/SKILL.md` (MIT, © forrestchang).
- One task = one branch = one PR. PR text: Before / After in plain words, then How.
- Bilingual: English with the Hindi term in brackets, e.g. Refraction (अपवर्तन).
- New physics content is marked "teacher review needed" in the PR until a teacher checks it. Keep this file under 40 lines.
