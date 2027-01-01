---
name: unslop-ui
description: Find and fix the 50 habits that make an interface look AI-generated, based on Gökhan Kurt's 5-part "How to unslop your UI" series (x.com/gkurttech). Run before shipping any screen or when a UI looks generic, cluttered, templated, or AI-made.
---

# Unslop UI (50 Checks)

Adapted from Gökhan Kurt's 5-part video series **"How to unslop your UI"** (`x.com/gkurttech`) and `una/unslop-ui`.

If something on the screen isn't useful, remove it. Keep the rest consistent, and make it fit the product.

## Execution Protocol

1. **Look before reading code.** Open every screen at real widths (`1440px`, `390px`), in light and dark, including empty, filtered, and long-text states.
2. **Measure, don't eyeball.** Inspect `getBoundingClientRect()` left/right edges, gaps, distinct `fontSize` count, and distinct `borderRadius` count.
3. **Go through Groups 1–5 in order.** Delete first so you don't polish things you're about to remove.
4. **Take a second deletion-only pass.** Ask of each remaining element: would anyone miss it?
5. **Re-check** accessibility names, widths, light/dark, and URL state persistence.
6. **Report:** `Fixed`, `Left alone` (and why), `Not checked`, and an honest slop score (`0%–100%`).

## 1. Decoration (#1–#13)

1. Colored stripe down the left of rows/cards (`border-l-2`/`border-l-4`) → drop it; use space or a quiet fill.
2. Gradients, glows, and colored shadows → one flat color.
3. Emoji standing in for icons → one set of line icons, same size & stroke (or words).
4. Sparkle icons on AI features → plain words, no icon.
5. Pulsing "live" dots on static elements → only on real live state.
6. Different colors for icons/tags/subtitles just for variety → neutral by default; color means data/state only.
7. Boxes inside boxes and borders around every group → group with space and a heading; at most one line between groups.
8. Illustrated/generated stand-ins for photos → real photo or plain empty space.
9. Arrow after words on a button → just the words (chevrons are for rows that open something).
10. Grid lines or dots behind pages → plain background.
11. `01`, `02`, `03` beside unordered items → drop the numbers.
12. **Cream/beige page + serif headings + terracotta button cliché** → derive palette and typeface from the product itself.
13. Unchanged generator defaults (`Inter` everywhere + gratuitous Lucide icons on every control) → pick a purposeful typeface and use icons sparingly.

## 2. Words (#14–#24)

14. Helper line under every title/field that repeats the label → delete it.
15. Slogans as headings → name the thing plainly.
16. Hype words (`supercharge`, `elevate`, `seamless`, `ยกระดับ`) → say what it does and stop.
17. Small pill or tracked eyebrow label above headings → delete it.
18. Buttons called `Submit`, `OK`, `Confirm` → verb + object (`บันทึกโปรไฟล์`, `เพิ่มรายการ`).
19. Decorative slashes, pilcrows, dashes, trailing dots → plain punctuation.
20. Stats nobody measured → show real content or nothing.
21. **Mixed formats for the same kind of value** (`บ.`, `฿`, `30k` mixed) → one format everywhere (`บาท`).
22. Vague errors (`Oops! Something went wrong`) → say what failed and how to fix it.
23. System jargon on screen → words users actually say.
24. Greeting banners (`Good morning!`, date/clock clutter on tool launcher) → start directly with the content.

## 3. Hierarchy (#25–#33)

25. Several filled buttons competing in one view → one filled button for the main action.
26. Status badge on every normal row → badge only exceptions.
27. New font size for every element → strict 3–4 sizes (`12px`, `14px`, `20px`, `32px`).
28. Unrequested stats, filters, metadata → delete until main content comes first.
29. Mixed controls for the same kind of choice → one control pattern per job.
30. Poor action placement (total far from copy/pay button) → place total directly above the primary action.
31. Flat wall of equally sized text → one strong numeric anchor per calculation view.
32. "Quick actions" box far from what it affects → put controls next to what they change.
33. Cluttered brand lists with duplicate buttons → clean unified layout.

## 4. Alignment (#34–#42)

34. Left edges, field widths, and buttons off by 1–8px → shared column edges, measured.
35. Content width changing between pages → same `max-w-[960px]` container everywhere.
36. Random gaps → strict scale (`4, 8, 12, 16, 24, 32px`).
37. Screens that look like different apps → identical header, title size, radius, button shape.
38. Left-aligned numeric columns → right-aligned, fixed decimals, `tabular-nums`.
39. Nested unrelated corner radii → strict 2-radius system (`6px` controls, `8px` containers).
40. **Facts strung on one line with `·`, `|`, or `/`** → separate rows or columns.
41. Text wrapped into narrow strips beside wide controls → give text width or stack cleanly.
42. Equal gaps everywhere → 3 distinct distances (`8px` pair, `16px` items, `24–32px` groups).

## 5. Behavior (#43–#50)

43. Only tiny link/icon clickable → full row/card opens it, inner controls still work independently.
44. Rows with no hover cue → subtle fill inside `@media (hover: hover)`.
45. Dialog opening another dialog → flat inline controls inside one dialog.
46. Elements shifting when data/media loads → reserve final dimensions when guaranteed; zero space when absent.
47. Mismatched loading states / premature empty states → match final footprint; show empty only after hydration.
48. Needless "Success!" messages for actions visible right on screen → let the state change itself speak.
49. Section fade-in/slide-in on scroll → render immediately.
50. **Filters, search, and tabs lost on reload** → sync to URL query params (`useQueryParam`) so reload & Back work.

Also: quiet thin scrollbars (`scrollbar-width: thin`, `scrollbar-gutter: stable`).

## Quick Searches

| Looking for | Search for |
| --- | --- |
| Decorative stripes | `border-l-`, `border-left:` |
| Beige/terracotta AI cliché | `#f6f3ec`, `#f4f1ea`, `#faf7f2`, `#c83e2b`, `#d97757`, `font-serif` |
| Eyebrows / tracked caps | `tracking-wide`, `tracking-wider`, `uppercase` |
| Mixed currency units | `฿`, `บ\.`, `\d+k` |
| Fact-stringing | ` · `, ` \| ` |
| Extra font sizes | `text-\[10px\]`, `text-\[11px\]`, `text-base`, `text-lg`, `text-2xl` |
| Hover without media query | `hover:bg-` on interactive list rows |
| Lost URL state | `useState` for tabs/filters/search without `useQueryParam` |
