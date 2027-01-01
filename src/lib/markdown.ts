export type MarkdownInline =
  | { type: "text"; value: string }
  | { type: "bold"; inlines: MarkdownInline[] }
  | { type: "italic"; inlines: MarkdownInline[] }
  | { type: "strike"; inlines: MarkdownInline[] }
  | { type: "code"; value: string }
  | { type: "link"; href: string; inlines: MarkdownInline[] };

export type TableAlign = "left" | "center" | "right";

export interface MarkdownListItem {
  checked: boolean | null;
  inlines: MarkdownInline[];
}

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; text: string; inlines: MarkdownInline[] }
  | { type: "paragraph"; inlines: MarkdownInline[] }
  | { type: "code"; lang: string; content: string }
  | { type: "blockquote"; blocks: MarkdownBlock[] }
  | { type: "list"; ordered: boolean; items: MarkdownListItem[] }
  | { type: "table"; headers: MarkdownInline[][]; alignments: TableAlign[]; rows: MarkdownInline[][][] }
  | { type: "hr" };

export interface HeadingEntry {
  level: number;
  id: string;
  text: string;
}

const BLOCKED_SCHEME_RE = /^(?:javascript|vbscript|data):/i;
const ALLOWED_SCHEME_RE = /^(?:https?:|mailto:|#|\/)/i;
const EXPLICIT_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

export function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/[\u0000-\u0020]+/g, "");
  if (!normalized || normalized.startsWith("//")) return null;
  if (BLOCKED_SCHEME_RE.test(normalized)) return null;
  if (ALLOWED_SCHEME_RE.test(normalized)) return trimmed;
  if (!EXPLICIT_SCHEME_RE.test(normalized)) return trimmed;
  return null;
}

function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[`*_~()[\]{}!?.:;,"'/\\]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "section";
}

function makeUniqueSlug(text: string, counts: Map<string, number>): string {
  const base = slugifyHeading(text);
  const count = counts.get(base) ?? 0;
  counts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

export function parseInline(input: string): MarkdownInline[] {
  const out: MarkdownInline[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = out[out.length - 1];
    if (prev && prev.type === "text") {
      prev.value += chunk;
    } else {
      out.push({ type: "text", value: chunk });
    }
  };

  while (i < input.length) {
    // Escaped punctuation
    if (input[i] === "\\" && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!~|]/.test(input[i + 1])) {
      pushText(input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code span
    if (input[i] === "`") {
      const end = input.indexOf("`", i + 1);
      if (end !== -1) {
        out.push({ type: "code", value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Link [label](url)
    if (input[i] === "[") {
      const closeBracket = input.indexOf("]", i + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === "(") {
        const closeParen = input.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const labelRaw = input.slice(i + 1, closeBracket);
          const urlRaw = input.slice(closeBracket + 2, closeParen);
          const safeHref = sanitizeUrl(urlRaw);
          if (safeHref) {
            out.push({ type: "link", href: safeHref, inlines: parseInline(labelRaw) });
          } else {
            pushText(labelRaw);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold **...** or __...__
    if (
      (input[i] === "*" && input[i + 1] === "*") ||
      (input[i] === "_" && input[i + 1] === "_")
    ) {
      const marker = input.slice(i, i + 2);
      const end = input.indexOf(marker, i + 2);
      if (end !== -1 && end > i + 2) {
        out.push({ type: "bold", inlines: parseInline(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (input[i] === "~" && input[i + 1] === "~") {
      const end = input.indexOf("~~", i + 2);
      if (end !== -1 && end > i + 2) {
        out.push({ type: "strike", inlines: parseInline(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Italic *...* or _..._
    if (input[i] === "*" || input[i] === "_") {
      const marker = input[i];
      // Avoid breaking snake_case words on "_"
      const prevChar = i > 0 ? input[i - 1] : " ";
      const isValidOpen = marker === "*" || !/[A-Za-z0-9]/.test(prevChar);
      if (isValidOpen) {
        const end = input.indexOf(marker, i + 1);
        if (end !== -1 && end > i + 1 && input[i + 1] !== " " && input[end - 1] !== " ") {
          out.push({ type: "italic", inlines: parseInline(input.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
    }

    pushText(input[i]);
    i++;
  }

  return out;
}

function splitPipeRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += s[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseTableSeparator(line: string): TableAlign[] | null {
  if (!line.includes("|") && !/^\s*:?-{3,}:?\s*$/.test(line)) return null;
  const cells = splitPipeRow(line);
  if (cells.length === 0) return null;
  const alignments: TableAlign[] = [];
  for (const c of cells) {
    if (!/^:?-{2,}:?$/.test(c)) return null;
    if (c.startsWith(":") && c.endsWith(":")) alignments.push("center");
    else if (c.endsWith(":")) alignments.push("right");
    else alignments.push("left");
  }
  return alignments;
}

const FENCE_RE = /^(`{3,}|~{3,})\s*([^\s`~]*)\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;
const HR_RE = /^\s*(?:-\s*){3,}$|^\s*(?:\*\s*){3,}$|^\s*(?:_\s*){3,}$/;
const UL_RE = /^\s*[-*+]\s+(.*)$/;
const OL_RE = /^\s*\d+[.)]\s+(.*)$/;
const TASK_RE = /^\[([ xX])\]\s+(.*)$/;

function parseBlocks(lines: string[], slugCounts: Map<string, number>): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.trim().match(FENCE_RE);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, content: codeLines.join("\n") });
      continue;
    }

    // Heading
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const text = headingMatch[2].trim();
      blocks.push({
        type: "heading",
        level,
        id: makeUniqueSlug(text, slugCounts),
        text,
        inlines: parseInline(text),
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", blocks: parseBlocks(quoteLines, slugCounts) });
      continue;
    }

    // GFM pipe table
    if (line.includes("|") && i + 1 < lines.length) {
      const alignments = parseTableSeparator(lines[i + 1]);
      if (alignments) {
        const rawHeaders = splitPipeRow(line);
        const colCount = Math.max(rawHeaders.length, alignments.length);
        const normAligns: TableAlign[] = Array.from(
          { length: colCount },
          (_, idx) => alignments[idx] ?? "left"
        );
        const headers = Array.from({ length: colCount }, (_, idx) =>
          parseInline(rawHeaders[idx] ?? "")
        );
        i += 2;
        const rows: MarkdownInline[][][] = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
          const rawRow = splitPipeRow(lines[i]);
          rows.push(
            Array.from({ length: colCount }, (_, idx) => parseInline(rawRow[idx] ?? ""))
          );
          i++;
        }
        blocks.push({ type: "table", headers, alignments: normAligns, rows });
        continue;
      }
    }

    // Unordered / Task list
    if (UL_RE.test(line)) {
      const items: MarkdownListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].match(UL_RE);
        if (!m) break;
        const taskMatch = m[1].match(TASK_RE);
        if (taskMatch) {
          items.push({
            checked: taskMatch[1].toLowerCase() === "x",
            inlines: parseInline(taskMatch[2]),
          });
        } else {
          items.push({ checked: null, inlines: parseInline(m[1]) });
        }
        i++;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    // Ordered list
    if (OL_RE.test(line)) {
      const items: MarkdownListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].match(OL_RE);
        if (!m) break;
        items.push({ checked: null, inlines: parseInline(m[1]) });
        i++;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    // Paragraph (stop at blank or start of another block)
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim()) {
      const cur = lines[i];
      if (
        paraLines.length > 0 &&
        (FENCE_RE.test(cur.trim()) ||
          HEADING_RE.test(cur) ||
          HR_RE.test(cur) ||
          /^\s*>\s?/.test(cur) ||
          UL_RE.test(cur) ||
          OL_RE.test(cur))
      ) {
        break;
      }
      paraLines.push(cur.trim());
      i++;
    }
    blocks.push({ type: "paragraph", inlines: parseInline(paraLines.join(" ")) });
  }

  return blocks;
}

export function parseMarkdown(input: string): MarkdownBlock[] {
  if (!input.trim()) return [];
  const normalized = input.replace(/\r\n?/g, "\n");
  return parseBlocks(normalized.split("\n"), new Map<string, number>());
}

export function extractHeadings(blocks: MarkdownBlock[]): HeadingEntry[] {
  const out: HeadingEntry[] = [];
  for (const b of blocks) {
    if (b.type === "heading") {
      out.push({ level: b.level, id: b.id, text: b.text });
    } else if (b.type === "blockquote") {
      out.push(...extractHeadings(b.blocks));
    }
  }
  return out;
}
