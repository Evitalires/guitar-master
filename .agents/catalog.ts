// Keep historical keys stable even when a policy stops recommending a model.
export const catalog = {
  astra: ["codex", "gpt-6.3-astra"],
  astra62: ["codex", "gpt-6.2-astra"],
  sol: ["codex", "gpt-6.2-sol"],
  sol61: ["codex", "gpt-6.1-sol"],
  luna: ["codex", "gpt-6-luna"],
  hydrogen: ["antigravity", "gemini-4-hydrogen"],
  deepseek: ["opencode", "opencode/deepseek-v4.1-flash-free"],
} as const;
export type Model = keyof typeof catalog;
export const categories = [
  "mechanical",
  "implementation",
  "visual",
  "architecture",
] as const;
export type Work = (typeof categories)[number];
export type Provider = (typeof catalog)[Model][0];
export function isWork(value: string): value is Work {
  return categories.some((category) => category === value);
}
export function modelKey(s: string): Model {
  const key = Object.keys(catalog).find(
    (k) => k === s || catalog[k as Model][1] === s,
  );
  if (!key) throw Error("Unknown model. Use bun run route --catalog");
  return key as Model;
}
