export const directory = "docs/initiatives";
const slug = "[a-z0-9]+(?:-[a-z0-9]+)*";
const token = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const recordPath = new RegExp(`^${directory}/([^/]+)\\.md$`);
export const oid = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const hasControls = (value: string, limit: number) =>
  [...value].some((character) => character.charCodeAt(0) <= limit);
export function localRef(value: string): boolean {
  return (
    value.startsWith("refs/heads/") &&
    !hasControls(value, 32) &&
    !/[~^:?*\[\\]/.test(value) &&
    !value.includes(String.fromCharCode(127)) &&
    !value.includes("..") &&
    !value.includes("@{") &&
    !value.endsWith(".") &&
    value
      .split("/")
      .every((part) => part && !part.startsWith(".") && !part.endsWith(".lock"))
  );
}

export function pointer(value: string) {
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value);
      if (!/\s/.test(value) && url.hostname && !url.username && !url.password)
        return { url: value };
    } catch {
      return;
    }
    return;
  }
  const match = /^(?:git:([a-f0-9]+):)?([^#]+)(?:#([^#\s]+))?$/.exec(value);
  const path = match?.[2];
  const commit = match?.[1];
  if (
    !path ||
    (commit && !oid.test(commit)) ||
    /[:\\]/.test(path) ||
    hasControls(path, 31) ||
    path
      .split("/")
      .some(
        (part) =>
          !part ||
          part === "." ||
          part === ".." ||
          part.toLowerCase() === ".git",
      )
  )
    return;
  return { path, commit, anchor: match?.[3] };
}

const sections = [
  "Blockers",
  "Dependencies",
  "Approval gates",
  "Open items",
  "Evidence",
  "History",
] as const;
type Section = (typeof sections)[number];
const dimensions = {
  implementation: [
    "planned",
    "in-progress",
    "implemented",
    "cancelled",
    "unknown",
  ],
  verification: ["pending", "passed", "failed", "not-required", "unknown"],
  approval: ["pending", "approved", "rejected", "not-required", "unknown"],
  integration: ["pending", "integrated", "not-required", "unknown"],
};
const keys = [
  "schema",
  "id",
  "owner",
  "owner-ref",
  "authority",
  "phase",
  "implementation",
  "verification",
  "approval",
  "integration",
  "next-action",
] as const;
type Fields = Record<(typeof keys)[number], string>;
type Row = { fields: string[]; line: number };
export type Initiative = {
  path: string;
  meta: Fields;
  sections: Record<Section, Row[]>;
  evidence: Row[];
};
const widths = [3, 5, 5, 4, 3, 5];
const disposition = ["resolved", "transferred", "cancelled"];
const dated = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

export function parseRecord(path: string, source: string): Initiative {
  const fail = (line: number, rule: string): never => {
    throw new Error(`${path}:${line}: ${rule}`);
  };
  const lines = source.replaceAll("\r\n", "\n").split("\n");
  if (!source.endsWith("\n") || /[\r\0\uFFFD]/.test(lines.join("\n")))
    fail(1, "expected UTF-8 Markdown with a final newline");
  if (!/^# \S(?:.*\S)?$/.test(lines[0] ?? "") || lines[1] !== "")
    fail(1, "expected title and blank line");
  const meta = {} as Fields;
  let index = 2;
  for (const key of keys) {
    const prefix = `- ${key}: `;
    const line = lines[index] ?? "";
    const value = line.slice(prefix.length);
    if (!line.startsWith(prefix) || !value || value.trim() !== value)
      fail(index + 1, `expected ${key}`);
    meta[key] = value;
    index++;
  }
  const slugPattern = new RegExp(`^${slug}$`);
  if (meta.schema !== "1") fail(3, "unsupported schema");
  if (!slugPattern.test(meta.id) || recordPath.exec(path)?.[1] !== meta.id)
    fail(4, "id must match the record filename");
  if (!/^[A-Za-z0-9._-]+$/.test(meta.owner)) fail(5, "invalid owner");
  if (!localRef(meta["owner-ref"])) fail(6, "expected full local owner ref");
  const authority = pointer(meta.authority);
  if (meta.authority.includes(", ") || (!authority?.url && !authority?.commit))
    fail(7, "expected committed Git or HTTPS authority evidence");
  if (!token.test(meta.phase)) fail(8, "invalid phase");
  for (const key of Object.keys(dimensions) as (keyof typeof dimensions)[]) {
    if (!dimensions[key].includes(meta[key]))
      fail(keys.indexOf(key) + 3, `invalid ${key}`);
  }
  const lists = {} as Record<Section, Row[]>;
  const evidence: Row[] = [{ fields: [meta.authority], line: 7 }];
  const itemIds = new Set<string>();
  for (const [sectionIndex, section] of sections.entries()) {
    if (
      lines[index] !== "" ||
      lines[index + 1] !== `## ${section}` ||
      lines[index + 2] !== ""
    )
      fail(index + 1, `expected blank lines around ## ${section}`);
    index += 3;
    const rows: Row[] = [];
    lists[section] = rows;
    if (lines[index] === "- none") {
      index++;
      continue;
    }
    while (lines[index]?.startsWith("- ")) {
      const line = index + 1;
      const fields = (lines[index] ?? "").slice(2).split(" | ");
      index++;
      if (
        fields.length !== widths[sectionIndex] ||
        fields.some((field) => !field || field.trim() !== field)
      )
        fail(line, `invalid ${section} row`);
      const [first = "", second = "", third = "", fourth = ""] = fields;
      if (sectionIndex < 4) {
        if (!token.test(first) || itemIds.has(first))
          fail(line, "invalid or duplicate item ID");
        itemIds.add(first);
      }
      if (
        section === "Dependencies" &&
        (!new RegExp(`^(initiative|external):${slug}$`).test(second) ||
          !["pending", "satisfied", "unknown"].includes(third))
      )
        fail(line, "invalid dependency target or state");
      if (
        section === "Approval gates" &&
        !["pending", "approved", "rejected"].includes(third)
      )
        fail(line, "invalid gate state");
      if (
        section === "Open items" &&
        !["requirement", "defect", "decision", "validation"].includes(second)
      )
        fail(line, "invalid obligation kind");
      if (
        section === "History" &&
        (!dated(first) ||
          !token.test(second) ||
          ![...disposition, "checkpoint", "handoff"].includes(third))
      )
        fail(line, "invalid history date, subject or event");
      if (
        section === "History" &&
        third === "transferred" &&
        !new RegExp(
          `^(initiative|external):${slug}#[A-Za-z0-9][A-Za-z0-9._-]*$`,
        ).test(fourth)
      )
        fail(line, "transfer requires destination and item ID");
      const pointers = (fields.at(-1) ?? "").split(", ");
      if (pointers.some((value) => !pointer(value)))
        fail(line, "invalid evidence pointer");
      evidence.push({ fields: pointers, line });
      rows.push({ fields, line });
    }
    if (!rows.length) fail(index + 1, `expected ${section} rows or - none`);
  }
  if (lines.slice(index).some(Boolean))
    fail(index + 1, "unexpected content after History");
  const record = { path, meta, sections: lists, evidence };
  if (
    lists["Approval gates"].some(({ fields }) => fields[2] !== "approved") &&
    ["approved", "not-required"].includes(meta.approval)
  )
    fail(11, "aggregate approval requires all required gates");
  for (const key of Object.keys(dimensions) as (keyof typeof dimensions)[]) {
    if (
      [
        "passed",
        "approved",
        "integrated",
        "cancelled",
        "not-required",
      ].includes(meta[key]) &&
      !lists.Evidence.some(({ fields }) => fields[0] === `${meta.phase}/${key}`)
    )
      fail(
        keys.indexOf(key) + 3,
        `missing Evidence scope ${meta.phase}/${key}`,
      );
  }
  if (
    meta["next-action"] === "none" &&
    !["complete", "cancelled"].includes(displayStatus(record))
  )
    fail(13, "next action required for an open phase");
  if (meta["next-action"] === "none" && outstanding(record).size)
    fail(13, "next action required for outstanding items");
  return record;
}

function outstanding(record: Initiative): Map<string, number> {
  const items = new Map<string, number>();
  for (const section of sections.slice(0, 4)) {
    for (const { fields, line } of record.sections[section]) {
      if (
        (section === "Dependencies" && fields[2] === "satisfied") ||
        (section === "Approval gates" && fields[2] === "approved")
      )
        continue;
      if (fields[0]) items.set(fields[0], line);
    }
  }
  return items;
}

export function lostItems(before: Initiative, after: Initiative): string[] {
  const current = new Set(
    sections
      .slice(0, 4)
      .flatMap((section) =>
        after.sections[section].map(({ fields }) => fields[0]),
      ),
  );
  const existingHistory = new Set(
    before.sections.History.map(({ fields }) => fields.join(" | ")),
  );
  return [...outstanding(before)].flatMap(([id, line]) =>
    current.has(id) ||
    after.sections.History.some(
      ({ fields }) =>
        fields[1] === id &&
        disposition.includes(fields[2] ?? "") &&
        !existingHistory.has(fields.join(" | ")),
    )
      ? []
      : [
          `${after.path}:${line}: missing disposition for ${id} (previous record line)`,
        ],
  );
}

export function displayStatus({ meta, sections }: Initiative): string {
  if (
    sections.Blockers.length ||
    sections.Dependencies.some(({ fields }) => fields[2] === "pending") ||
    sections["Approval gates"].some(({ fields }) => fields[2] === "rejected") ||
    meta.verification === "failed" ||
    meta.approval === "rejected"
  )
    return "blocked";
  if (sections.Dependencies.some(({ fields }) => fields[2] === "unknown"))
    return "unknown";
  if (meta.implementation !== "implemented")
    return meta.implementation === "in-progress"
      ? "implementing"
      : meta.implementation;
  if (meta.verification === "unknown") return "unknown";
  if (meta.verification === "pending") return "awaiting verification";
  if (meta.approval === "unknown") return "unknown";
  if (
    meta.approval === "pending" ||
    sections["Approval gates"].some(({ fields }) => fields[2] === "pending")
  )
    return "awaiting approval";
  if (meta.integration === "unknown") return "unknown";
  if (meta.integration === "pending") return "awaiting integration";
  return sections["Open items"].length ? "open items" : "complete";
}
