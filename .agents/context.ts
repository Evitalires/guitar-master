import { readFileSync } from "node:fs";

const sources = {
  adr: ["docs/decisions.md", /^## /],
  lesson: ["docs/lessons.md", /^### /],
  ui: ["src/ui/StyleguideView.svelte", /<section\b/],
  progress: ["docs/progress.md", /^- \*\*20/],
  history: ["docs/archive/styleguide-history.md", /^- \*\*/],
  harness: ["docs/harness-roadmap.md", /^## H-/],
} as const;

const identifiers: Partial<Record<keyof typeof sources, RegExp>> = {
  harness: /^## (H-\d+)(?=\s|$)/i,
  adr: /^## (?:\d+\.\s+)?(ADR-\d+)(?=[:\s]|$)/i,
  lesson: /^### (?:\[[^\]]+\]\s+)?(L-\d+)(?=[:\s]|$)/i,
};

export function sections(kind: keyof typeof sources, filter: string) {
  const [path, heading] = sources[kind];
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const hits: string[] = [];
  const exact = /^(ADR|L|H)-\d+$/i.test(filter) ? identifiers[kind] : undefined;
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
      if (kind === "ui" && body.includes(`id="sg-${filter}"`)) return [body];
      if (
        exact
          ? exact.exec(line)?.[1]?.toLowerCase() === filter.toLowerCase()
          : body.toLowerCase().includes(filter.toLowerCase())
      )
        hits.push(body);
    }
  }
  return hits;
}

export function contextPage(args: string[]) {
  let budget = 8192;
  let offset = 0;
  const queries: string[][] = [[]];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    if (arg === "--also") queries.push([]);
    else if (arg === "--bytes" || arg === "--offset") {
      const raw = args[++i] ?? "";
      const value = Number(raw);
      if (
        !/^\d+$/.test(raw) ||
        !Number.isSafeInteger(value) ||
        (arg === "--bytes" && value === 0)
      )
        throw Error(`Invalid ${arg}`);
      if (arg === "--bytes") budget = value;
      else offset = value;
    } else queries.at(-1)?.push(arg);
  }
  const hits = new Set<string>();
  const seen = new Set<string>();
  for (const [kind, ...terms] of queries) {
    if (!kind || !Object.hasOwn(sources, kind))
      throw Error("Expected adr, lesson, ui, progress, harness or history");
    const filter = terms.join(" ");
    const id = JSON.stringify([kind, filter]);
    if (seen.has(id)) continue;
    seen.add(id);
    const found = sections(kind as keyof typeof sources, filter);
    if (!found.length)
      throw Error(`No match for ${kind} ${filter}. Omit filter for index.`);
    for (const hit of found) hits.add(hit);
  }
  const entries = [...hits];
  if (offset >= entries.length) throw Error("Offset outside results");
  let bytes = 0;
  let end = offset;
  while (end < entries.length) {
    const size = Buffer.byteLength(entries[end] ?? "") + 1;
    if (bytes + size > budget) break;
    bytes += size;
    end++;
  }
  const pending = entries[end];
  return {
    text: entries
      .slice(offset, end)
      .map((hit) => `${hit}\n`)
      .join(""),
    bytes,
    remaining: entries.length - end,
    next:
      pending === undefined
        ? null
        : {
            offset: end,
            minBytes: Buffer.byteLength(pending) + 1,
            heading: pending.split("\n", 1)[0]?.slice(0, 100),
          },
  };
}
if (typeof import.meta.main !== "boolean")
  throw Error(
    "This entry point requires Bun or Node with import.meta.main support",
  );

if (import.meta.main) {
  try {
    const page = contextPage(process.argv.slice(2));
    process.stdout.write(page.text);
    if (page.next) {
      console.error(
        `Incomplete: ${page.remaining} pending. Repeat query with --offset ${page.next.offset} --bytes ${Math.max(8192, page.next.minBytes)} or larger. Next: ${page.next.heading}`,
      );
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Context error");
    process.exitCode = 1;
  }
}
