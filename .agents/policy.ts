import { existsSync, readFileSync } from "node:fs";
import { type Model, type Provider, type Work, catalog } from "./catalog.ts";
type Strategy = "economy" | "balanced" | "quality";
type Preferences = {
  strategy: Strategy;
  disabledProviders: Provider[];
  preferLocalForSimpleTasks: boolean;
};

const balanced: Record<Work, Model[]> = {
  mechanical: ["deepseek", "luna", "sol"],
  implementation: ["sol", "sol61", "astra"],
  visual: ["hydrogen", "sol", "astra"],
  architecture: ["astra", "astra62"],
};
export const policies: Record<Strategy, Record<Work, Model[]>> = {
  balanced,
  economy: {
    ...balanced,
    implementation: ["deepseek", "sol", "sol61"],
    visual: ["sol", "hydrogen", "astra"],
  },
  quality: {
    ...balanced,
    mechanical: ["sol", "luna", "deepseek"],
    implementation: ["astra", "sol", "astra62"],
    visual: ["hydrogen", "astra", "sol"],
  },
};
export function preferences(value: unknown): Preferences {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Expected routing preferences object");
  const config = {
    strategy: "balanced",
    disabledProviders: [],
    preferLocalForSimpleTasks: true,
    ...value,
  };
  if (
    Object.keys(config).some(
      (k) =>
        ![
          "strategy",
          "disabledProviders",
          "preferLocalForSimpleTasks",
        ].includes(k),
    ) ||
    typeof config.strategy !== "string" ||
    !Object.hasOwn(policies, config.strategy) ||
    typeof config.preferLocalForSimpleTasks !== "boolean" ||
    !Array.isArray(config.disabledProviders) ||
    config.disabledProviders.some(
      (p) => !Object.values(catalog).some(([provider]) => provider === p),
    )
  )
    throw Error("Invalid routing preferences");
  return config as Preferences;
}

export function localPreferences() {
  const file = ".agents/routing.local";
  return preferences(
    existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {},
  );
}
