---
name: project-goals
description: Measurable success metrics and automated guardrails for ois. Use before shipping changes, adding tools, or claiming a subsystem is done.
---

# ois Project Goals & Guardrails

Concrete metrics and hard checks that define what "good" means for ois. Always report before/after evidence rather than prose assurances.

## Goals

- **G1 — Time-to-Answer:** Live calculations update synchronously (< 50ms) with zero submit buttons where instant output makes sense, and ≤ 3 interactions from opening a tool to copying a LINE/HR/Excel-ready result.
- **G2 — Domain Math Accuracy:** 100% pass rate on `npm test` covering Thai Baht text, Thai PIT tax & caps, PromptPay EMVCo CRC16, Kedmanee keyboard swap, Thai workday/holiday math, and reducing-balance / flat-rate loans.
- **G3 — Automated Guardrail Compliance:** 0 violations from `npm run verify:guardrails` across anti-AI-slop copy, forbidden purple/neon gradients, unauthorized network calls (`fetch`/`XHR`), missing/stubbed tool routes, and elemental skill integrity.
- **G4 — Runtime & Multi-Viewport Quality:** 0 TypeScript errors, 0 ESLint errors, 0 hydration warnings, 0 console errors across desktop (`1440px`) and mobile (`390px`) in both light and dark modes, with zero horizontal overflow.
- **G5 — Low-Friction Extensibility:** Adding a new office tool requires ≤ 2 core registrations (`src/lib/tools-registry.ts` + `src/app/tools/[slug]/page.tsx`) plus the self-contained tool component in `src/components/tools/`.

## Mandatory Checklist

Before declaring any task or milestone done:
- [ ] Run `npm test` and record exact pass/fail counts.
- [ ] Run `npm run verify:guardrails` and record exact violation count.
- [ ] Run `npm run lint && npm run build` and confirm exit code `0`.
- [ ] Verify rendered UI in browser (light + dark, desktop + mobile) for visual/hydration issues.

## Mandatory Output Format

```markdown
### Goal Check (project-goals)
| Goal | Baseline / Target | Actual | Status |
| :--- | :--- | :--- | :--- |
| G1 Time-to-Answer | < 50ms live, ≤ 3 clicks | ... | PASS/FAIL |
| G2 Domain Math | 100% tests pass | X / Y pass | PASS/FAIL |
| G3 Guardrails | 0 violations | N violations | PASS/FAIL |
| G4 Runtime & Build | 0 TS/lint/console errors | ... | PASS/FAIL |
| G5 Extensibility | ≤ 2 registry files | ... | PASS/FAIL |
```
