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
}

if (import.meta.main) {
  try {
    validateState();
    console.log("OK: documentation budgets and local links.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
