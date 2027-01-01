---
name: design-principles
description: Durable non-negotiable decision-making rules for ois. Consult before designing UI, choosing libraries, adding tools, or making architectural trade-offs.
---

# ois Design Principles

These 7 principles are durable, non-negotiable rules adapted from @poteto's Elemental Agent Skills pattern. Every architectural, UX, or feature trade-off in ois MUST cite which principle(s) drove the decision and what alternative was rejected.

## Principles

- **P1 — Zero Friction, Zero Marketing:** Open directly into a usable desk. No hero banners, no sign-up walls, no onboarding carousels, no marketing slogans.
- **P2 — Crisp Daylight Instrument (Zero-Slop Utility):** Pure white light canvas (`#FFFFFF`) with `#F5F5F7` recessed wells and `#111113` ink; deep `#0E0F11` dark canvas with `#181A1F` wells and `#F3F4F6` ink. Single Thai-designed typeface **`Anuphan`** (Cadson Demak) + **`IBM Plex Mono`** strictly for tabular numbers/code. Monochrome ink primary CTA (`#111113` / `#F3F4F6`); color strictly carries data (emerald `#0E7A4B`/`#34D399` gains, crimson `#C92A2A`/`#F87171` deductions/errors). Strict 4-size type scale (`12/14/20/32px`), 6-step spacing (`4/8/12/16/24/32px`), 2 radii (`6px`/`8px`), unified `max-w-[960px]`, unified unit `บาท`. Zero beige/terracotta/serif cliché, zero normal-state badge clutter. Consult `unslop-ui` (50 checks) before shipping UI edits.
- **P3 — Local-First Privacy (No DB, No Uploads):** All data stays in `localStorage` under `ois:v1:*` or is processed in-memory via Canvas / `pdf-lib`. No backend database, no authentication, no external uploads, no tracking scripts.
- **P4 — Enter Once, Reuse Everywhere:** Shared user defaults (base salary, workdays/month, hours/day, PVD %, SSO wage cap, payday) live in one Salary Profile and automatically populate OT, Salary & Tax, Offer Compare, and Payday Countdown.
- **P5 — Thai Office Ground Truth:** Formulas, calendars, and defaults match real Thai workplace rules: Labor Protection Act OT rates (`1.0x / 1.5x / 3.0x`), ภ.ง.ด.91 tax brackets and statutory caps, Royal Society Thai Baht text (`บาทถ้วน/สตางค์`), EMVCo PromptPay CRC16, Thai public holidays (2569–2570), Kedmanee ↔ QWERTY keyboard map, blue ink for official copies (`#1B47A8`), reducing-balance vs flat-rate loans.
- **P6 — Copy-Paste & Keyboard First:** Every calculator produces clean plain-text summaries ready for LINE, Slack, HR emails, or Excel/Google Sheets with 1-click Copy. `⌘K` / `Ctrl+K` Command Palette reaches every tool instantly.
- **P7 — Native Web Platform First:** Use native HTML/CSS capabilities (`<dialog>`, CSS `light-dark()`, `:has()`, `Intl.Segmenter`, `Intl.NumberFormat`, Canvas, Web Audio API) before pulling in heavy third-party UI libraries.

## Mandatory Checklist

When making any design or architecture choice:
- [ ] Identify the exact principle(s) (`P1`–`P7`) governing the choice.
- [ ] Explicitly note the rejected alternative (why it violated a principle).
- [ ] Confirm no violation of `P2` (anti-AI-slop) or `P3` (local-first privacy).
- [ ] Confirm keyboard/copy usability (`P6`) and native platform usage (`P7`).

## Mandatory Output Format

```markdown
### Decision Check (design-principles)
- **Choice:** <what was chosen>
- **Driven by:** <P# — principle name>
- **Rejected:** <alternative rejected and which principle it violated>
```
