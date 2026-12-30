import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { verifyStop } from "../verify.ts";

interface HookPayload {
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  hookEventName?: string;
  cwd?: string;
  workspacePaths?: string[];
  continuationActive?: boolean;
  terminationReason?: string;
  toolCall?: {
    name?: string;
    args?: Record<string, unknown>;
  };
}

const HEX_ALLOWLIST = new Set([
  "src/renderer/palette.ts",
  "src/ui/styles/theme.css",
]);

function normalizeRel(root: string, targetPath: string): string {
  const abs = path.isAbsolute(targetPath)
    ? targetPath
    : path.resolve(root, targetPath);
  return path.relative(root, abs).replaceAll("\\", "/");
}

function getTargetPath(args: Record<string, unknown>): string {
  const candidate =
    args.file_path ??
    args.filePath ??
    args.Path ??
    args.TargetFile ??
    args.path ??
    args.target_file ??
    "";
  return typeof candidate === "string" ? candidate : "";
}

function handlePre(payload: HookPayload, root: string): unknown {
  const toolName = payload.toolCall?.name ?? "";
  const args = payload.toolCall?.args ?? {};

  if (["run_command", "exec_command", "Bash"].includes(toolName)) {
    const cmd = String(args.CommandLine ?? args.command ?? args.cmd ?? "");
    if (
      /docs[\\/]test\.md/i.test(cmd) &&
      /(>|Set-Content|Add-Content|Clear-Content|Move-Item|Copy-Item|Rename-Item|Out-File|Remove-Item|rm\b|del\b|mv\b|ren\b)/i.test(
        cmd,
      )
    ) {
      return {
        decision: "deny",
        reason:
          "Blocked by docs/permissions.md: docs/test.md is read-only during execution.",
      };
    }
    if (/\bgit\s+(push|reset\s+--hard|clean\s+-fd|rebase)\b/i.test(cmd)) {
      return {
        decision: "force_ask",
        reason:
          "Tier-3 git operation (docs/permissions.md) requires explicit human approval.",
      };
    }
    return { decision: "allow" };
  }

  if (toolName === "apply_patch") {
    const patch = String(args.input ?? args.patch ?? "");
    const targets = [
      ...patch.matchAll(
        /^\*\*\* (?:Add File|Delete File|Update File|Move to): (.+)$/gm,
      ),
    ];
    if (
      !targets.length ||
      targets.some(
        (m) =>
          normalizeRel(root, m[1]?.trim() ?? "").toLowerCase() ===
          "docs/test.md",
      )
    ) {
      return {
        decision: "deny",
        reason: "Patch target unknown or locked by docs/permissions.md",
      };
    }
  }
  const target = getTargetPath(args);
  if (target) {
    const rel = normalizeRel(root, target);
    if (rel.toLowerCase() === "docs/test.md") {
      return {
        decision: "deny",
        reason:
          "Blocked by docs/permissions.md: docs/test.md is locked against edits during execution. Read it as reference only.",
      };
    }
  }
  return { decision: "allow" };
}

function handlePost(payload: HookPayload, root: string): unknown {
  const target = getTargetPath(payload.toolCall?.args ?? {});
  if (!target) {
    return {};
  }

  const rel = normalizeRel(root, target);
  const inGuardedUiOrRenderer =
    (rel.startsWith("src/") &&
      (rel.endsWith(".svelte") || rel.endsWith(".css"))) ||
    (rel.startsWith("src/renderer/") && rel.endsWith(".ts"));

  if (!inGuardedUiOrRenderer || HEX_ALLOWLIST.has(rel)) {
    return {};
  }

  const abs = path.resolve(root, rel);
  if (!existsSync(abs)) {
    return {};
  }
  const content = readFileSync(abs, "utf8");
  const match = content.match(/#[0-9a-fA-F]{3,8}\b/);
  if (match) {
    return {
      overwriteResult: `File saved (${rel}), BUT GUARDRAIL FAILED: raw hex literal '${match[0]}' is forbidden outside theme.css and palette.ts (AGENTS.md / ADR-009). Replace it with var(--token) or PALETTE.*.`,
    };
  }
  return {};
}

function handleStop(payload: HookPayload, root: string): unknown {
  if (
    payload.continuationActive ||
    (payload.terminationReason !== "NO_TOOL_CALL" &&
      payload.hookEventName !== "Stop")
  ) {
    return {};
  }

  try {
    verifyStop(root);
    return {};
  } catch (error) {
    return { decision: "continue", reason: String(error) };
  }
}

const mode = process.argv[2];
const raw = readFileSync(0, "utf8");
const payload: HookPayload = raw.trim() ? JSON.parse(raw) : {};
if (!payload.toolCall && payload.tool_name)
  payload.toolCall = { name: payload.tool_name, args: payload.tool_input };
const root = path.resolve(import.meta.dirname, "../..");

let out: unknown = {};
if (mode === "pre") {
  out = handlePre(payload, root);
} else if (mode === "post") {
  out = handlePost(payload, root);
} else if (mode === "stop") {
  out = handleStop(payload, root);
}

process.stdout.write(JSON.stringify(out));
