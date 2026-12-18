import { readFileSync } from "node:fs";

const sources = {
  adr: ["docs/decisions.md", /^## /],
  lesson: ["docs/lessons.md", /^### /],
  ui: ["src/ui/StyleguideView.svelte", /<section\b/],
  progress: ["docs/progress.md", /^- \*\*20/],
  history: ["docs/archive/styleguide-history.md", /^- \*\*/],
  harness: ["docs/harness-roadmap.md", /^## H-/],
} as const;

export function sections(kind: keyof typeof sources, filter: string) {
  const [path, heading] = sources[kind];
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const hits: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!heading.test(line)) continue;
    let end = i + 1;
    while (end < lines.length && !heading.test(lines[end] ?? "")) {
      const current = lines[end++];
      if (kind === "ui" && current?.includes("</section>")) break;
    }
    const body = lines.slice(i, end).join("\n");
    if (!filter)
      hits.push(
        `${i + 1} ${kind === "ui" ? body.match(/id="sg-([^"]+)"/)?.[1] : line}`,
      );
    else {
      const exact = /^(ADR-\d+|L-\d+|H-\d+)$/i.test(filter);
      if (kind === "ui" && body.includes(`id="sg-${filter}"`)) return [body];
      if ((exact ? line : body).toLowerCase().includes(filter.toLowerCase()))
        hits.push(body);
    }
  }
  return hits;
}
if (import.meta.main) {
  const [, , kind, ...query] = process.argv;
  if (!kind || !Object.hasOwn(sources, kind))
    throw new Error(
      "Use adr, lesson, ui, progress, harness or history with an optional literal search",
    );
  const hits = sections(kind as keyof typeof sources, query.join(" "));
  if (!hits.length) throw new Error("No match. Omit the query for the index.");
  console.log(hits.join("\n"));
}
