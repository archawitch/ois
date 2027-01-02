import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { numberToThaiBaht, numberToEnglishBaht } from "../thai-baht.ts";
import { calculateThaiTax, simulateExtraDeduction } from "../thai-tax.ts";
import { generatePromptPayPayload, crc16Ccitt } from "../promptpay.ts";
import { convertEnToTh, convertThToEn, autoSwapKeyboardLayout } from "../kedmanee.ts";
import { countWorkdays, addWorkdays } from "../thai-holidays.ts";
import { calculateHomeLoan, calculateFlatRateLoan } from "../loan.ts";
import {
  normalizeRect,
  getElementBounds,
  getContentBounds,
  hitTestElement,
  rectsIntersect,
  exportWhiteboardSvg,
  migrateWhiteboardStorage,
  MAX_BOARDS,
  MAX_BOARD_NAME_LENGTH,
} from "../whiteboard.ts";
import { parseTableInput, formatTable } from "../table-parser.ts";
import { parseMarkdown, extractHeadings, sanitizeUrl } from "../markdown.ts";
import {
  DEFAULT_APP_NAME,
  APP_NAME_MAX_LENGTH,
  validateAppName,
  normalizeStoredAppName,
} from "../app-name.ts";

describe("thai-baht", () => {
  it("handles zero and special Thai reading rules", () => {
    assert.equal(numberToThaiBaht(0), "ศูนย์บาทถ้วน");
    assert.equal(numberToThaiBaht(1), "หนึ่งบาทถ้วน");
    assert.equal(numberToThaiBaht(11), "สิบเอ็ดบาทถ้วน");
    assert.equal(numberToThaiBaht(21), "ยี่สิบเอ็ดบาทถ้วน");
    assert.equal(numberToThaiBaht(101), "หนึ่งร้อยเอ็ดบาทถ้วน");
    assert.equal(numberToThaiBaht(1_000_001), "หนึ่งล้านเอ็ดบาทถ้วน");
    assert.equal(numberToThaiBaht(35_420.75), "สามหมื่นห้าพันสี่ร้อยยี่สิบบาทเจ็ดสิบห้าสตางค์");
    assert.equal(numberToThaiBaht(100.01), "หนึ่งร้อยบาทหนึ่งสตางค์");
    assert.equal(numberToThaiBaht(-50), "ลบห้าสิบบาทถ้วน");
  });

  it("converts to English Baht text", () => {
    assert.equal(numberToEnglishBaht(0), "Zero Baht only");
    assert.equal(numberToEnglishBaht(35_000), "Thirty-five thousand Baht only");
    assert.equal(numberToEnglishBaht(120.5), "One hundred twenty Baht and fifty Satang");
  });
});

describe("thai-tax", () => {
  it("returns 0 tax when net taxable income <= 150,000", () => {
    const res = calculateThaiTax({ monthlySalary: 25_000 });
    // gross = 300k, expense = 100k, personal = 60k -> net = 140k
    assert.equal(res.netTaxableIncome, 140_000);
    assert.equal(res.annualTax, 0);
    assert.equal(res.marginalRate, 0);
  });

  it("calculates progressive brackets accurately", () => {
    const res = calculateThaiTax({ monthlySalary: 50_000 });
    // gross = 600k, expense = 100k, personal = 60k -> net = 440k
    // 0-150k: 0, 150k-300k: 7,500, 300k-440k: 14,000 -> total 21,500
    assert.equal(res.netTaxableIncome, 440_000);
    assert.equal(res.annualTax, 21_500);
    assert.equal(res.marginalRate, 10);
  });

  it("enforces statutory caps (life+health <= 100k, retirement <= 500k)", () => {
    const res = calculateThaiTax({
      monthlySalary: 300_000,
      lifeInsurance: 90_000,
      healthInsurance: 25_000,
      pvdAnnual: 300_000,
      rmf: 400_000,
      pensionInsurance: 200_000,
    });
    const health = res.deductionBreakdown.find((d) => d.key === "health");
    const rmf = res.deductionBreakdown.find((d) => d.key === "rmf");
    const pension = res.deductionBreakdown.find((d) => d.key === "pension");
    assert.equal(health?.allowed, 10_000);
    assert.equal(rmf?.allowed, 200_000);
    assert.equal(pension?.allowed, 0);
  });

  it("simulates tax saved from extra deduction", () => {
    const sim = simulateExtraDeduction({ monthlySalary: 50_000 }, 20_000);
    assert.equal(sim.taxSaved, 2_000);
    assert.equal(sim.effectiveDiscountPct, 10);
  });
});

describe("promptpay", () => {
  it("builds valid EMVCo payload for mobile with amount and CRC16", () => {
    const payload = generatePromptPayPayload("081-234-5678", 125.5);
    assert.ok(payload.startsWith("00020101021229370016A00000067701011101130066812345678"));
    assert.ok(payload.includes("5303764"));
    assert.ok(payload.includes("5406125.50"));
    assert.ok(payload.includes("5802TH"));
    const body = payload.slice(0, -4);
    const crc = payload.slice(-4);
    assert.equal(crc, crc16Ccitt(body));
  });

  it("builds valid EMVCo payload for 13-digit national ID", () => {
    const payload = generatePromptPayPayload("1234567890123");
    assert.ok(payload.includes("02131234567890123"));
    assert.ok(payload.startsWith("000201010211"));
    assert.equal(payload.slice(-4), crc16Ccitt(payload.slice(0, -4)));
  });
});

describe("kedmanee", () => {
  it("converts EN->TH and TH->EN accurately", () => {
    assert.equal(convertEnToTh("l;ylfu"), "สวัสดี");
    assert.equal(convertThToEn("้ำสสน"), "hello");
    assert.deepEqual(autoSwapKeyboardLayout("l;ylfu"), { result: "สวัสดี", direction: "en-to-th" });
    assert.deepEqual(autoSwapKeyboardLayout("้ำสสน"), { result: "hello", direction: "th-to-en" });
  });
});

describe("thai-holidays", () => {
  it("counts workdays excluding weekends and Songkran 2027", () => {
    const res = countWorkdays("2027-04-12", "2027-04-16");
    // Mon 12 (work), Tue 13-Thu 15 (Songkran), Fri 16 (work)
    assert.equal(res.calendarDays, 5);
    assert.equal(res.workdays, 2);
    assert.equal(res.holidayDays, 3);
  });

  it("adds workdays skipping weekends and holidays", () => {
    const next = addWorkdays("2027-04-12", 1);
    assert.equal(next, "2027-04-16");
  });
});

describe("loan", () => {
  it("calculates reducing-balance home loan and prepayment savings", () => {
    const res = calculateHomeLoan({
      principal: 3_000_000,
      annualRatePct: 3.5,
      years: 30,
      extraMonthlyPayment: 5_000,
    });
    assert.ok(res.monthlyPayment > 13_400 && res.monthlyPayment < 13_500);
    assert.ok(res.interestSaved > 500_000);
    assert.ok(res.monthsSaved > 100);
    assert.equal(res.yearlySchedule.at(-1)?.endingBalance, 0);
  });

  it("calculates flat-rate car loan and equivalent EIR", () => {
    const res = calculateFlatRateLoan({
      price: 1_000_000,
      downPayment: 200_000,
      flatAnnualRatePct: 2.5,
      months: 60,
    });
    assert.equal(res.financedAmount, 800_000);
    assert.equal(res.totalInterest, 100_000);
    assert.equal(res.monthlyPayment, 15_000);
    // Flat 2.5% over 5 years is roughly ~4.7% effective APR
    assert.ok(res.equivalentEirPct > 4.5 && res.equivalentEirPct < 4.9);
  });
});

describe("whiteboard", () => {
  it("normalizes rects and computes element/content bounds", () => {
    assert.deepEqual(normalizeRect(100, 80, -40, -30), { x: 60, y: 50, w: 40, h: 30 });
    const rectEl = {
      id: "r1",
      type: "rect" as const,
      seed: 1,
      x: 100,
      y: 80,
      w: -40,
      h: -30,
      strokeColor: "auto" as const,
      fillStyle: "none" as const,
      strokeWidth: 2.5 as const,
      roughness: "clean" as const,
    };
    const arrowEl = {
      id: "a1",
      type: "arrow" as const,
      seed: 2,
      x: 100,
      y: 100,
      w: 100,
      h: 0,
      strokeColor: "blue" as const,
      fillStyle: "none" as const,
      strokeWidth: 2.5 as const,
      roughness: "sketch" as const,
    };
    assert.deepEqual(getElementBounds(rectEl), { minX: 60, minY: 50, maxX: 100, maxY: 80 });
    assert.deepEqual(getContentBounds([rectEl, arrowEl]), { minX: 60, minY: 50, maxX: 200, maxY: 100 });
    assert.equal(hitTestElement(rectEl, 80, 65), true);
    assert.equal(hitTestElement(rectEl, 200, 200), false);
    assert.equal(hitTestElement(arrowEl, 150, 102), true);
    assert.equal(hitTestElement(arrowEl, 150, 140), false);
  });

  it("checks rectangle intersection for marquee selection", () => {
    const a = { minX: 10, minY: 10, maxX: 100, maxY: 80 };
    assert.equal(rectsIntersect(a, { minX: 50, minY: 40, maxX: 140, maxY: 120 }), true);
    assert.equal(rectsIntersect(a, { minX: 20, minY: 20, maxX: 50, maxY: 50 }), true);
    assert.equal(rectsIntersect(a, { minX: 100, minY: 80, maxX: 150, maxY: 120 }), true);
    assert.equal(rectsIntersect(a, { minX: 101, minY: 10, maxX: 200, maxY: 80 }), false);
    assert.equal(rectsIntersect(a, { minX: 10, minY: 81, maxX: 100, maxY: 150 }), false);
  });

  it("exports valid cropped SVG markup", () => {
    const svg = exportWhiteboardSvg(
      [
        {
          id: "r1",
          type: "rect",
          seed: 1,
          x: 10,
          y: 10,
          w: 100,
          h: 60,
          text: "Hello <UI>",
          strokeColor: "blue",
          fillStyle: "tint",
          strokeWidth: 2.5,
          roughness: "clean",
        },
      ],
      false
    );
    assert.ok(svg.startsWith("<svg "));
    assert.ok(svg.includes('viewBox="-14 -14 148 108"'));
    assert.ok(svg.includes("Hello &lt;UI&gt;"));
    assert.ok(svg.endsWith("</svg>"));
  });

  it("migrates legacy arrays and enforces multi-board limits", () => {
    const legacy = migrateWhiteboardStorage([
      {
        id: "r1",
        type: "rect",
        seed: 1,
        x: 0,
        y: 0,
        w: 50,
        h: 40,
        strokeColor: "auto",
        fillStyle: "none",
        strokeWidth: 2.5,
        roughness: "clean",
      },
    ]);
    assert.equal(legacy.version, 2);
    assert.equal(legacy.boards.length, 1);
    assert.equal(legacy.activeBoardId, "board-1");
    assert.equal(legacy.boards[0].elements.length, 1);

    const many = migrateWhiteboardStorage({
      version: 2,
      activeBoardId: "missing",
      boards: Array.from({ length: 8 }, (_, i) => ({
        id: `b${i}`,
        name: "A".repeat(MAX_BOARD_NAME_LENGTH + 10),
        elements: [],
      })),
    });
    assert.equal(many.boards.length, MAX_BOARDS);
    assert.equal(many.activeBoardId, "b0");
    assert.equal(many.boards[0].name.length, MAX_BOARD_NAME_LENGTH);

    const empty = migrateWhiteboardStorage(null);
    assert.equal(empty.boards.length, 1);
    assert.equal(empty.boards[0].name, "บอร์ด 1");
  });
});

describe("table-parser", () => {
  it("parses Markdown pipe tables with alignment separators and escaped pipes", () => {
    const md = [
      "| ชื่อ | แผนก | เงินเดือน |",
      "| :--- | :---: | ---: |",
      "| เอก | การตลาด \\| PR | 35000 |",
      "| มิ้นท์ | บัญชี | 42000 |",
    ].join("\n");
    const parsed = parseTableInput(md);
    assert.equal(parsed.detectedFormat, "md");
    assert.equal(parsed.rows.length, 3);
    assert.equal(parsed.rows[1][1], "การตลาด | PR");
    assert.equal(
      formatTable(parsed.rows, "csv"),
      "ชื่อ,แผนก,เงินเดือน\nเอก,การตลาด | PR,35000\nมิ้นท์,บัญชี,42000"
    );
    const json = JSON.parse(formatTable(parsed.rows, "json")) as Array<Record<string, string>>;
    assert.equal(json.length, 2);
    assert.equal(json[0]["แผนก"], "การตลาด | PR");
    assert.equal(json[1]["เงินเดือน"], "42000");
    assert.ok(formatTable(parsed.rows, "md").includes("\\|"));
  });

  it("parses TSV and quoted CSV accurately", () => {
    const tsv = parseTableInput("a\tb\n1\t2");
    assert.equal(tsv.detectedFormat, "tsv");
    assert.deepEqual(tsv.rows, [["a", "b"], ["1", "2"]]);

    const csv = parseTableInput('name,note\n"Somchai, Jr.","said ""hi"""');
    assert.equal(csv.detectedFormat, "csv");
    assert.deepEqual(csv.rows, [["name", "note"], ["Somchai, Jr.", 'said "hi"']]);
  });
});

describe("app-name", () => {
  it("accepts English letters A-Z and a-z up to 25 characters", () => {
    assert.deepEqual(validateAppName(DEFAULT_APP_NAME), { ok: true, value: DEFAULT_APP_NAME });
    assert.deepEqual(validateAppName("OisApp"), { ok: true, value: "OisApp" });
    assert.deepEqual(validateAppName("myApp"), { ok: true, value: "myApp" });
    assert.deepEqual(validateAppName("A".repeat(APP_NAME_MAX_LENGTH)), {
      ok: true,
      value: "A".repeat(APP_NAME_MAX_LENGTH),
    });
  });

  it("rejects empty, Thai, digits, spaces, symbols, and over-length names", () => {
    assert.equal(validateAppName("").ok, false);
    assert.equal(validateAppName("ชื่อแอป").ok, false);
    assert.equal(validateAppName("app123").ok, false);
    assert.equal(validateAppName("my app").ok, false);
    assert.equal(validateAppName("my-app").ok, false);
    assert.equal(validateAppName("A".repeat(APP_NAME_MAX_LENGTH + 1)).ok, false);
  });

  it("falls back to default app name when stored value is invalid or legacy", () => {
    assert.equal(normalizeStoredAppName("MyDesk"), "MyDesk");
    assert.equal(normalizeStoredAppName("ohisasjetmam"), DEFAULT_APP_NAME);
    assert.equal(normalizeStoredAppName("ชื่อแอป"), DEFAULT_APP_NAME);
    assert.equal(normalizeStoredAppName("bad123"), DEFAULT_APP_NAME);
    assert.equal(normalizeStoredAppName(undefined), DEFAULT_APP_NAME);
  });
});

describe("markdown", () => {
  it("parses headings, TOC, inline formatting, links, code, tables, lists, and blockquotes", () => {
    const md = [
      "# หัวข้อหลัก",
      "",
      "ข้อความ **หนา** *เอียง* ~~ขีด~~ `code` และ [ปลอดภัย](https://example.com) กับ [อันตราย](javascript:alert(1))",
      "",
      "> อ้างอิง",
      "",
      "## รายการ",
      "",
      "- [x] เสร็จ",
      "- [ ] ยังไม่เสร็จ",
      "",
      "| ชื่อ | ค่า |",
      "| :--- | ---: |",
      "| เอ | 10 |",
      "",
      "```ts",
      "const x = 1;",
      "```",
    ].join("\n");

    const blocks = parseMarkdown(md);
    const headings = extractHeadings(blocks);
    assert.equal(headings.length, 2);
    assert.equal(headings[0].level, 1);
    assert.equal(headings[1].level, 2);

    const para = blocks.find((b) => b.type === "paragraph");
    assert.ok(para && para.type === "paragraph");
    assert.ok(para.inlines.some((n) => n.type === "bold"));
    assert.ok(para.inlines.some((n) => n.type === "italic"));
    assert.ok(para.inlines.some((n) => n.type === "strike"));
    assert.ok(para.inlines.some((n) => n.type === "code" && n.value === "code"));
    const safeLink = para.inlines.find((n) => n.type === "link");
    assert.ok(safeLink && safeLink.type === "link" && safeLink.href === "https://example.com");
    assert.ok(!para.inlines.some((n) => n.type === "link" && n.href.includes("javascript:")));

    assert.ok(blocks.some((b) => b.type === "blockquote"));
    const list = blocks.find((b) => b.type === "list");
    assert.ok(list && list.type === "list" && list.items[0].checked === true && list.items[1].checked === false);

    const table = blocks.find((b) => b.type === "table");
    assert.ok(table && table.type === "table");
    assert.deepEqual(table.alignments, ["left", "right"]);
    assert.equal(table.rows.length, 1);

    const code = blocks.find((b) => b.type === "code");
    assert.ok(code && code.type === "code" && code.lang === "ts" && code.content === "const x = 1;");
  });

  it("sanitizes unsafe URL schemes", () => {
    assert.equal(sanitizeUrl("https://example.com/a"), "https://example.com/a");
    assert.equal(sanitizeUrl("mailto:test@example.com"), "mailto:test@example.com");
    assert.equal(sanitizeUrl("#section-1"), "#section-1");
    assert.equal(sanitizeUrl("javascript:alert(1)"), null);
    assert.equal(sanitizeUrl("java\tscript:alert(1)"), null);
    assert.equal(sanitizeUrl("//evil.com"), null);
    assert.equal(sanitizeUrl("data:text/html,<h1>x</h1>"), null);
    assert.equal(sanitizeUrl("vbscript:msgbox(1)"), null);
  });
});
