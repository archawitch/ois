import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const SKILLS_DIR = path.join(ROOT, ".agents", "skills");

function walk(dir, exts = [".ts", ".tsx", ".css", ".js", ".mjs"]) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      results.push(...walk(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function rel(file) {
  return path.relative(ROOT, file).replaceAll("\\", "/");
}

const checks = [];

function record(id, name, violations) {
  checks.push({ id, name, violations, passed: violations.length === 0 });
}

const srcFiles = walk(SRC_DIR);

// Check 1: Anti-AI-Slop copywriting
const bannedCopy = [
  "ปลดล็อกศักยภาพ",
  "อัจฉริยะ",
  "ยกระดับการทำงาน",
  "ระดับเวิลด์คลาส",
  "AI-Powered",
  "Ultimate Productivity",
  "Supercharge",
  "✨",
  "🚀",
];
const copyViolations = [];
for (const file of srcFiles) {
  if (file.includes("__tests__")) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    for (const phrase of bannedCopy) {
      if (line.includes(phrase)) {
        copyViolations.push(`${rel(file)}:${idx + 1} contains banned phrase "${phrase}"`);
      }
    }
  });
}
record("G3.1", "Anti-AI-Slop Copy", copyViolations);

// Check 2: Forbidden purple/neon gradient classes
const bannedStyles = [
  "from-purple-",
  "via-purple-",
  "to-purple-",
  "from-violet-",
  "to-violet-",
  "from-pink-",
  "to-pink-",
  "bg-gradient-to-",
  "bg-linear-to-",
];
const styleViolations = [];
for (const file of srcFiles) {
  if (file.includes("__tests__")) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    for (const token of bannedStyles) {
      if (line.includes(token)) {
        styleViolations.push(`${rel(file)}:${idx + 1} contains forbidden gradient class "${token}"`);
      }
    }
  });
}
record("G3.2", "Anti-AI-Slop Gradients", styleViolations);

// Check 3: Local-first privacy (no fetch/XHR in tools or lib)
const privacyDirs = [path.join(SRC_DIR, "components", "tools"), path.join(SRC_DIR, "lib")];
const privacyViolations = [];
const networkPattern = /\b(fetch\s*\(|new\s+XMLHttpRequest|axios\.|navigator\.sendBeacon)/;
for (const dir of privacyDirs) {
  for (const file of walk(dir)) {
    if (file.includes("__tests__")) continue;
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (networkPattern.test(line)) {
        privacyViolations.push(`${rel(file)}:${idx + 1} contains disallowed network call: ${line.trim()}`);
      }
    });
  }
}
record("G3.3", "Local-First Privacy (P3)", privacyViolations);

// Check 4: Registry completeness & no stub tools
const registryPath = path.join(SRC_DIR, "lib", "tools-registry.ts");
const toolPagePath = path.join(SRC_DIR, "app", "tools", "[slug]", "page.tsx");
const toolViolations = [];
if (!fs.existsSync(registryPath)) {
  toolViolations.push("Missing src/lib/tools-registry.ts");
} else if (!fs.existsSync(toolPagePath)) {
  toolViolations.push("Missing src/app/tools/[slug]/page.tsx");
} else {
  const regContent = fs.readFileSync(registryPath, "utf8");
  const pageContent = fs.readFileSync(toolPagePath, "utf8");
  const slugMatches = [...regContent.matchAll(/slug:\s*["']([^"']+)["']/g)].map((m) => m[1]);
  if (slugMatches.length === 0) {
    toolViolations.push("No tool slugs found in tools-registry.ts");
  }
  for (const slug of slugMatches) {
    const quoted = new RegExp(`["']${slug}["']`);
    if (!quoted.test(pageContent)) {
      toolViolations.push(`Slug "${slug}" from tools-registry.ts is not wired in src/app/tools/[slug]/page.tsx`);
    }
  }
  const toolFiles = walk(path.join(SRC_DIR, "components", "tools"));
  const stubPattern = /\b(Coming soon|TODO:|FIXME:|placeholder tool)\b/i;
  for (const file of toolFiles) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (stubPattern.test(line)) {
        toolViolations.push(`${rel(file)}:${idx + 1} contains stub marker: ${line.trim()}`);
      }
    });
  }
}
record("G3.4", "Tool Registry & Completeness", toolViolations);

// Check 5: Elemental Skills Integrity (incl. unslop-ui)
const requiredSkills = ["design-principles", "project-goals", "empirical-research", "unslop-ui"];
const skillViolations = [];
for (const name of requiredSkills) {
  const skillFile = path.join(SKILLS_DIR, name, "SKILL.md");
  if (!fs.existsSync(skillFile)) {
    skillViolations.push(`Missing .agents/skills/${name}/SKILL.md`);
    continue;
  }
  const content = fs.readFileSync(skillFile, "utf8");
  if (!/^---\r?\n[\s\S]*?\bname:\s*/.test(content) || !/\bdescription:\s*/.test(content)) {
    skillViolations.push(`.agents/skills/${name}/SKILL.md is missing valid YAML frontmatter (name + description)`);
  }
}
record("G3.5", "Elemental Skills Integrity", skillViolations);

// Check 6: UI Unslop Checks (Gökhan Kurt 50-check enforcement)
const unslopViolations = [];
const stripPattern = /\bborder-l-(?:2|4)\b/;
const eyebrowPattern = /\btracking-wide(?:r|st)?\b/;
const beigeTerracottaHexes = ["#f6f3ec", "#f4f1ea", "#faf7f2", "#c83e2b", "#d97757", "#e86854"];
const badgeSpamFiles = [
  path.join(SRC_DIR, "components", "AppShell.tsx"),
  path.join(SRC_DIR, "components", "ToolHeader.tsx"),
];
const badgeSpamPhrases = ["ทำงานในเครื่อง 100%", "ทำงานในเบราว์เซอร์ 100%"];
for (const file of srcFiles) {
  if (file.includes("__tests__")) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    if (stripPattern.test(line)) {
      unslopViolations.push(`${rel(file)}:${idx + 1} contains decorative border-left strip`);
    }
    if (file.includes("/components/") && eyebrowPattern.test(line)) {
      unslopViolations.push(`${rel(file)}:${idx + 1} contains tracked eyebrow class`);
    }
    for (const hex of beigeTerracottaHexes) {
      if (lower.includes(hex)) {
        unslopViolations.push(`${rel(file)}:${idx + 1} contains banned beige/terracotta cliché hex "${hex}"`);
      }
    }
  });
}
for (const file of badgeSpamFiles) {
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    for (const phrase of badgeSpamPhrases) {
      if (line.includes(phrase)) {
        unslopViolations.push(`${rel(file)}:${idx + 1} contains normal-state badge spam "${phrase}"`);
      }
    }
  });
}
record("G3.6", "UI Unslop Checks", unslopViolations);

// Print crisp report table
console.log("\nohisasjetmam Guardrails Check");
console.log("─────────────────────────────────────────────────────────");
let totalViolations = 0;
for (const c of checks) {
  const badge = c.passed ? "PASS" : "FAIL";
  console.log(`[${badge}] ${c.id.padEnd(5)} ${c.name.padEnd(32)} (${c.violations.length} violations)`);
  for (const v of c.violations) {
    console.log(`       └─ ${v}`);
  }
  totalViolations += c.violations.length;
}
console.log("─────────────────────────────────────────────────────────");
if (totalViolations > 0) {
  console.error(`FAILED: ${totalViolations} guardrail violation(s) found.\n`);
  process.exit(1);
}
console.log(`OK: All ${checks.length} guardrail checks passed (0 violations).\n`);
