import assert from "node:assert/strict";

// Only the matchers used by the harness. Bun keeps its own native assertions.
function plain(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}
function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized);
  if (!plain(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, normalized(v)]),
  );
}
function partial(actual: unknown, expected: unknown) {
  if (Array.isArray(expected)) {
    assert(Array.isArray(actual));
    assert.equal(actual.length, expected.length);
    expected.forEach((v, i) => partial(actual[i], v));
  } else if (plain(expected)) {
    assert(plain(actual));
    for (const [key, value] of Object.entries(expected)) {
      assert(Object.hasOwn(actual, key));
      partial(actual[key], value);
    }
  } else assert.deepEqual(actual, expected);
}
function matches(message?: string) {
  return (e: unknown) =>
    message === undefined ||
    (e instanceof Error && e.message.includes(message));
}
function numeric(x: unknown) {
  assert(typeof x === "number");
  return x;
}
export function nodeExpect(x: unknown) {
  function contains(y: unknown) {
    if (typeof x === "string") {
      assert(typeof y === "string");
      return x.includes(y);
    }
    assert(Array.isArray(x));
    return x.includes(y);
  }
  function invoke() {
    assert(typeof x === "function");
    return () => x();
  }
  return {
    toBe: (y: unknown) => assert.equal(x, y),
    toEqual: (y: unknown) => assert.deepEqual(normalized(x), normalized(y)),
    toBeNull: () => assert.equal(x, null),
    toMatchObject: (y: unknown) => partial(x, y),
    toHaveLength: (y: number) => {
      assert(typeof x === "string" || Array.isArray(x));
      assert.equal(x.length, y);
    },
    toContain: (y: unknown) => assert(contains(y)),
    toMatch: (y: RegExp) => {
      assert(typeof x === "string");
      assert.match(x, y);
    },
    toThrow: (message?: string) => assert.throws(invoke(), matches(message)),
    rejects: {
      toThrow: (message?: string) => {
        assert(x instanceof Promise);
        return assert.rejects(x, matches(message));
      },
    },
    toBeGreaterThan: (y: number) => assert(numeric(x) > y),
    toBeGreaterThanOrEqual: (y: number) => assert(numeric(x) >= y),
    toBeLessThanOrEqual: (y: number) => assert(numeric(x) <= y),
    not: {
      toBe: (y: unknown) => assert.notEqual(x, y),
      toThrow: () => assert.doesNotThrow(invoke()),
      toContain: (y: unknown) => assert(!contains(y)),
    },
  };
}
const bun = process.versions.bun ? await import("bun:test") : undefined;
export function expect<T>(value: T) {
  return bun ? bun.expect(value) : nodeExpect(value);
}
type Register = (
  name: string,
  fn: () => void | Promise<void>,
  timeout?: number,
) => void;
async function register(): Promise<Register> {
  if (bun) return bun.test;
  const { test } = await import("node:test");
  return (name, fn, timeout) => {
    void test(name, { timeout }, () => fn());
  };
}
export const test = await register();
