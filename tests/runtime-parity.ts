import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = mkdtempSync(join(tmpdir(), "GM runtime parity "));
function cli(runtime: string, file: string, args: string[], status = 0) {
  const result = spawnSync(runtime, [resolve(".agents", file), ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(result.status, status, result.error?.message ?? result.stderr);
  return [result.stdout, result.stderr];
}
function compare(file: string, args: string[], status = 0) {
  const node = cli("node", file, args, status);
  assert.deepEqual(node, cli(process.execPath, file, args, status));
  return node;
}
function write(name: string, text: string) {
  writeFileSync(join(root, name), text);
}
try {
  mkdirSync(join(root, "docs"));
  assert.equal(spawnSync("git", ["init", "-q"], { cwd: root }).status, 0);
  write(".gitignore", "*.local\n");
  write("docs/current.md", "estado");
  write(
    "docs/progress.md",
    "- **2026-12-19**\n  - Cambios · prueba\n  - Verificación · bun test 1 prueba\n  - Visual · no aplica\n  - Incidente · ninguno\n",
  );
  write(
    "docs/harness-roadmap.md",
    "## H-001 · Acción\nuno\n## H-002 · Dos\ndos\n",
  );
  assert.match(compare("state.ts", [])[0] ?? "", /OK:/);
  assert.match(compare("context.ts", ["harness", "H-001"])[0] ?? "", /Acción/);
  compare("context.ts", ["harness", "--bytes", "1"], 2);
  compare("context.ts", ["harness", "H-404"], 1);
  write(
    "package.json",
    JSON.stringify({
      scripts: { check: "bun check.ts", build: "bun build.ts" },
    }),
  );
  write("check.ts", 'console.log("check");');
  write("build.ts", 'console.log("build");');
  write(
    "tiny.test.ts",
    'import {test} from "bun:test";test("fixture",()=>{});',
  );
  const gate = (runtime: string, ...args: string[]) =>
    cli(runtime, "verify.ts", args)[0] ?? "";
  assert.match(gate(process.execPath), /bun test OK/);
  assert.match(gate("node", "--confirm"), /bun test OK/);
  assert.match(gate("node", "--confirm"), /Receipt matched/);
  assert.match(gate("node", "--confirm", "--build"), /bun run build OK/);
  assert.match(gate(process.execPath, "--confirm"), /bun test OK/);
  write("check.ts", "process.exit(1);");
  cli("node", "verify.ts", ["--confirm"], 1);
  assert.equal(readFileSync(join(root, ".verification.local"), "utf8"), "");
  write("docs/current.md", "[bad](missing.md)");
  compare("state.ts", [], 1);
  console.log(
    "Node/Bun parity OK: state, UTF-8 context, pagination, verification, build and receipts",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
