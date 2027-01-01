---
name: empirical-research
description: Falsification-first evaluation workflow for new ois feature requests, tools, or refactors. Evaluate against design-principles and project-goals before writing code.
---

# ois Empirical Research Workflow

Every new feature request, tool idea, or refactor must be tested against `design-principles` (`P1`–`P7`) and `project-goals` (`G1`–`G5`) using the cheapest decisive check before writing implementation code.

## Evaluation Workflow

1. **State the Hypothesis:** One sentence describing the repetitive Thai office pain point solved and how it saves time.
2. **Check Non-Negotiables (`P1`–`P7`):** Does it require a DB, account, external API, AI slop UI, or non-office bloat?
3. **Run Cheapest Falsifying Check:** Check whether browser APIs handle it offline, whether existing libs in `src/lib/` can be reused, and verify the math/spec from official references.
4. **Emit One Strict Verdict:** Exactly one of:
   - `ADOPT` — Build as proposed.
   - `ADAPT` — Build a narrower, local-first, or cleaner version.
   - `REJECT` — Do not build; explain which principle/goal failed.
   - `ASK` — User preference is genuinely ambiguous and changes scope.

## Mandatory Output Format

```markdown
### Empirical Check: <Idea Name>
- **Hypothesis:** <who wastes time doing what>
- **Principle / Goal Check:** <P#, G#>
- **Cheapest Evidence:** <spec/API/reference check>
- **Verdict:** ADOPT | ADAPT | REJECT | ASK — <1-line reason>
```

## Reference Synthesis (Popular All-in-One Utilities)

Evaluated against IT-Tools (`it-tools.tech`), OmniTools (`omnitools.app`), 10015 Tools, Thai Office Kit, and iTAX:
- **Adopted UX patterns:** Instant live filter + category pills on directory page, direct Pin/Star toggle on tool cards, `⌘K` Command Palette, explicit `"ทำงานในเบราว์เซอร์ 100% · ไม่เก็บข้อมูลบนเซิร์ฟเวอร์"` trust badge on sensitive tools, blue ink default (`#1B47A8`) for Thai official certified copies (`สำเนาถูกต้อง`) and signatures.
- **Rejected UX patterns:** Marketing landing pages, ad banners, login prompts, server-side file processing, cluttered mega-grids with developer-only toys.

## Initial Evaluation Log (ois v1)

| Idea | Verdict | Key Reason |
| :--- | :--- | :--- |
| 1. OT Calculator (`ot`) | ADOPT | High-frequency Thai office pain (`P4`, `P5`, `P6`); pure math + monthly log |
| 2. Salary & Tax ภ.ง.ด.91 (`salary-tax`) | ADOPT | Uses Salary Profile (`P4`); pure statutory math (`P5`); zero uploads (`P3`) |
| 3. Job Offer Compare (`offer-compare`) | ADOPT | Reuses `calculateThaiTax` (`P4`, `G5`); compares true hourly rate incl. commute |
| 4. Bill Split + PromptPay QR (`bill-split`) | ADOPT | Everyday team lunch pain; EMVCo PromptPay CRC16 works 100% offline (`P3`, `P5`) |
| 5. VAT & Withholding Tax (`vat-wht`) | ADOPT | Frequent PO/receipt check; reuses Thai Baht text (`P5`, `G5`) |
| 6. Thai/English Baht Text (`baht-text`) | ADOPT | Batch Excel mode removes manual formula hunting (`P5`, `P6`) |
| 7. Workday & Holiday Planner (`workdays`) | ADOPT | Probation 119d / notice 30d / long-weekend bridge leave (`P5`) |
| 8. Global Timezone Planner (`timezone`) | ADOPT | Visual overlap bar for regional meetings (`P7` Intl APIs) |
| 9. Focus Timer (`timer`) | ADOPT | Zero-dep Web Audio chime + live tab title (`P7`) |
| 10. Office Message Templates (`templates`) | ADOPT | Copy-ready Thai/EN messages + personal templates in `localStorage` (`P6`) |
| 11. Meeting Notes (`meeting-notes`) | ADOPT | Structured decisions + action items + LINE/MD/Print export (`P3`, `P6`) |
| 12. Text Cleaner & Kedmanee Fix (`text-tools`) | ADOPT | Thai word count (`Intl.Segmenter`), EN↔TH swap, TSV↔CSV↔MD↔JSON (`P5`, `P7`) |
| 13. Local PDF Tools (`pdf-tools`) | ADOPT | `pdf-lib` runs 100% offline for sensitive company PDFs (`P3`) |
| 14. Batch Image Compress/Resize (`image-tools`) | ADOPT | Offline Canvas resize/convert (`P3`, `P7`) |
| 15. Certified Copy Watermark (`watermark`) | ADOPT | Thai ID/bankbook blue ink + cross-lines + redact boxes, 100% offline (`P3`, `P5`) |
| 16. QR Generator (`qr-tools`) | ADOPT | URL/Wi-Fi/PromptPay SVG & PNG via `qrcode` (`P3`, `P6`) |
| 17. Home & Car Loan Calculator (`loan`) | ADOPT | Real Thai reducing-balance (with extra payment) + flat-rate EIR (`P5`) |
| 18. Transparent Signature Pad (`signature`) | ADOPT | Offline blue/black ink pad with auto-trimmed PNG export (`P3`, `P5`, `P7`) |
| 19. Local Whiteboard (`whiteboard`) | ADOPT | Custom zero-dep Canvas vector engine (clean/sketch, pan/zoom, inline text, undo/redo, PNG/SVG/JSON) (`P3`, `P7`) |
| `@excalidraw/excalidraw` package | REJECT | Multi-MB bundle & React 19 peer mismatch; custom Canvas covers all must-have features cleanly (`P7`, `G1`) |
| Cloud Sync / User Auth / DB | ADAPT | Replaced with local JSON export/import backup to satisfy `P3` |
| Built-in AI Chatbot | REJECT | Requires API keys/network/server; violates `P3` and `P2` |
| Developer Toys (JWT/Hash/Regex/Cron) | REJECT | Already served by IT-Tools; dilutes Thai office focus (`P1`) |
