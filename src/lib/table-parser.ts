export type TableFormat = "md" | "csv" | "json";
export type DetectedTableFormat = "md" | "tsv" | "csv" | "empty";

const MD_SEPARATOR_LINE_RE = /^\s*\|?[\s:]*-{2,}[\s:]*(?:\|[\s:]*-{2,}[\s:]*)*\|?\s*$/;
const MD_SEPARATOR_CELL_RE = /^:?-{2,}:?$/;

function splitMarkdownRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);

  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isMarkdownSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => MD_SEPARATOR_CELL_RE.test(c));
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuote && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuote = !inQuote;
      }
    } else if (ch === "," && !inQuote) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseTableInput(input: string): {
  rows: string[][];
  detectedFormat: DetectedTableFormat;
} {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { rows: [], detectedFormat: "empty" };
  }

  const hasMdSeparator = lines.length >= 2 && MD_SEPARATOR_LINE_RE.test(lines[1]);
  const looksLikePipeTable =
    lines[0].includes("|") &&
    (hasMdSeparator ||
      lines.every((l) => {
        const t = l.trim();
        return t.startsWith("|") && t.endsWith("|");
      }));

  if (looksLikePipeTable) {
    const rows = lines
      .map(splitMarkdownRow)
      .filter((cells) => !isMarkdownSeparatorRow(cells));
    return { rows, detectedFormat: "md" };
  }

  if (lines[0].includes("\t")) {
    return {
      rows: lines.map((line) => line.split("\t").map((c) => c.trim())),
      detectedFormat: "tsv",
    };
  }

  return {
    rows: lines.map(parseCsvLine),
    detectedFormat: "csv",
  };
}

export function formatTable(rows: string[][], format: TableFormat): string {
  if (rows.length === 0) return "";
  const [header, ...body] = rows;

  if (format === "md") {
    const escapeMd = (c: string) => c.replaceAll("|", "\\|");
    const sep = header.map(() => "---");
    return [
      `| ${header.map(escapeMd).join(" | ")} |`,
      `| ${sep.join(" | ")} |`,
      ...body.map((r) => `| ${header.map((_, i) => escapeMd(r[i] ?? "")).join(" | ")} |`),
    ].join("\n");
  }

  if (format === "csv") {
    return rows
      .map((r) =>
        header
          .map((_, i) => {
            const c = r[i] ?? "";
            return /[,"\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c;
          })
          .join(",")
      )
      .join("\n");
  }

  const objects = body.map((r) => {
    const obj: Record<string, string> = {};
    header.forEach((h, i) => {
      obj[h || `col${i + 1}`] = r[i] ?? "";
    });
    return obj;
  });
  return JSON.stringify(objects, null, 2);
}
