import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
function read(file: string) {
  return readFileSync(file, "utf8");
}
export function validateLinks(
  file: string,
  source: string,
  root = process.cwd(),
) {
  for (const link of source.matchAll(/\]\(([^)#\n]+)(?:#[^)]*)?\)/g)) {
    const raw = link[1]?.trim();
    if (!raw || /^https?:\/\//i.test(raw)) continue;
    const target = resolve(root, dirname(file), decodeURIComponent(raw));
    const local = relative(root, target);
    if (isAbsolute(local) || local.startsWith("..") || !existsSync(target))
      throw Error(`${file}: missing local link ${raw}`);
  }
}
function validateLesson(root: string, id: string) {
  const path = resolve(root, "docs/lessons.md");
  const blocks = existsSync(path) ? read(path).split(/^### /m).slice(1) : [];
  const matches = blocks.filter(
    (block) => block.match(/^\[\d{4}-\d\d-\d\d\] (L-\d+)\b/)?.[1] === id,
  );
  const lesson = matches[0] ?? "";
  const complete = ["Síntoma", "Causa raíz", "Regla preventiva"].every(
    (label) => {
      const prefix = `- **${label}:** `;
      return lesson
        .split(/\r?\n/)
        .some(
          (line) => line.startsWith(prefix) && line.slice(prefix.length).trim(),
        );
    },
  );
  if (matches.length !== 1 || !complete)
    throw Error(
      `docs/lessons.md: ${id} needs one entry with symptom, root cause and preventive rule`,
    );
}

// Check only the newest closure. Older entries predate these fields.
function validateClosure(root: string, progress: string) {
  const latest = progress.split(/^- \*\*20/m)[1] ?? "";
  const bullets = latest
    .split(/\r?\n/)
    .filter((line) => /^ {2}- /.test(line))
    .map((line) => line.slice(4));
  const parts = bullets.flatMap((line) => line.split(" | "));
  function field(name: string) {
    const prefix = `${name} · `;
    const values = parts.filter((part) => part.startsWith(prefix));
    if (values.length !== 1 || !values[0]?.slice(prefix.length).trim())
      throw Error(
        `docs/progress.md: review required, expected one ${name} field in newest entry`,
      );
    return values[0].slice(prefix.length).trim();
  }
  field("Cambios");
  const checks = field("Verificación");
  if (
    !/\bbun(?:x)?\s+\S+/.test(checks) ||
    !/\b\d+\s+(?:pruebas?|aserciones?|errores?|archivos?|fallos?|avisos?)\b/i.test(
      checks,
    )
  )
    throw Error(
      "docs/progress.md: Verificación needs a Bun command and measured counts",
    );
  field("Visual");
  const incident = field("Incidente");
  if (incident !== "ninguno") {
    if (!/^L-\d+(?:,\s*L-\d+)*$/.test(incident))
      throw Error(
        "docs/progress.md: incident review required, cite a three-point L-NNN lesson or explicitly declare ninguno",
      );
    for (const id of incident.split(/,\s*/)) validateLesson(root, id);
  }
  if (bullets.length < 3 || bullets.length > 5)
    throw Error("docs/progress.md: expected 3-5 bullets in newest entry");
}
export function validateState(root = process.cwd()) {
  const current = read(resolve(root, "docs/current.md"));
  const progress = read(resolve(root, "docs/progress.md"));
  if (!current.trim() || current.length > 1400)
    throw Error("docs/current.md must fit 1,400 characters");
  const count = progress.match(/^- \*\*20/gm)?.length ?? 0;
  if (count < 1 || count > 5)
    throw Error(`docs/progress.md: expected 1-5 dated entries, found ${count}`);
  validateLinks("docs/current.md", current, root);
  validateLinks("docs/progress.md", progress, root);
  validateClosure(root, progress);
  return JSON.stringify([current, progress]);
}

if (typeof import.meta.main !== "boolean")
  throw Error(
    "This entry point requires Bun or Node with import.meta.main support",
  );

if (import.meta.main) {
  try {
    validateState();
    console.log("OK: documentation budgets, links and closure.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
