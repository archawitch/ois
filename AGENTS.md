# ois — Agent Guide

ois is a local-first, zero-DB Next.js utility web app built for Thai office workers.

## Elemental Agent Skills (Poteto Framework)

Before designing, changing architecture, adding a new tool, or claiming work is complete, consult the workspace skills in `.agents/skills/`:

1. [design-principles](.agents/skills/design-principles/SKILL.md) — Durable decision rules (`P1`–`P7`). Cite the driving principle and rejected alternative for every architectural/UI trade-off.
2. [project-goals](.agents/skills/project-goals/SKILL.md) — Measurable targets (`G1`–`G5`) and required before/after metrics table.
3. [empirical-research](.agents/skills/empirical-research/SKILL.md) — Falsification-first workflow for new ideas. Conclude with `ADOPT`, `ADAPT`, `REJECT`, or `ASK`.
4. [unslop-ui](.agents/skills/unslop-ui/SKILL.md) — 5-group, 10-check visual cleanup pass (adapted from Gökhan Kurt & Flavio Copes) applied to every screen.

## Hard Checks & Commands

- `npm test` — Pure-logic unit tests (`node --test src/lib/__tests__/core.test.ts`).
- `npm run verify:guardrails` — Scans `src/` and `.agents/skills/` for anti-AI-slop copy, forbidden purple/neon gradients, unauthorized network calls (`fetch`/`XHR`), registry completeness, and skill frontmatter validity.
- `npm run lint && npm run build` — ESLint + TypeScript + Next.js production build.

## Web Platform & Browser Conventions

- **Dark mode**: Uses `<meta name="color-scheme" content="light dark">` + CSS `light-dark()` + `:root:has(...)` override per Modern Web Guidance, with inline FOUC-prevention script.
- **Modals**: Native `<dialog>` controlled via `showModal()`/`close()` refs (no `role="dialog"`, no `aria-modal`, `closedby="any"` with Safari pointer-outside fallback).
- **Storage**: All client state uses `ois:v1:*` keys in `localStorage` (plus `"color-scheme"` for theme override).
- **Fonts**: `Anuphan` (UI & headings, Thai-designed by Cadson Demak) + `IBM Plex Mono` (tabular numbers/code) via `next/font/google`.
- **Aesthetic**: Crisp Daylight Instrument — pure white `#FFFFFF` / `#0E0F11` dark canvas, `#F5F5F7` / `#181A1F` recessed result wells, monochrome ink primary CTA, color strictly for data, 4-size type scale (`12/14/20/32px`), 2 radii (`6px`/`8px`), `max-w-[960px]`, unified `บาท` unit, URL-synced tabs/filters.
