import { describe, expect, it } from "bun:test";
import { STYLEGUIDE_PATH, appRoute, isStyleguidePath } from "../src/ui/routing";

describe("isStyleguidePath", () => {
  it("matches the standalone styleguide route with or without a trailing slash", () => {
    expect(isStyleguidePath("/uistyleguide")).toBe(true);
    expect(isStyleguidePath("/uistyleguide/")).toBe(true);
  });

  it("matches the preview flag on the app root or another route", () => {
    expect(isStyleguidePath("/", "?ui=preview")).toBe(true);
    expect(isStyleguidePath("/practice", "?ui=preview&tab=cards")).toBe(true);
    expect(isStyleguidePath("/", "ui=preview")).toBe(true);
  });

  it("rejects the app root, unknown paths and other query flags", () => {
    expect(isStyleguidePath("/")).toBe(false);
    expect(isStyleguidePath("/", "?ui=other")).toBe(false);
    expect(isStyleguidePath("/", "?preview=true")).toBe(false);
    expect(isStyleguidePath("/uistyleguided")).toBe(false);
    expect(isStyleguidePath("/uistyleguide/extra")).toBe(false);
  });

  it("exposes the canonical route", () => {
    expect(STYLEGUIDE_PATH).toBe("/uistyleguide");
  });
});

it("reserves home for the placeholder and keeps both players and preview available", () => {
  expect(appRoute("/")).toBe("home");
  expect(appRoute("/", "?ui=preview")).toBe("styleguide");
  expect(appRoute("/uistyleguide")).toBe("styleguide");
  expect(appRoute("/practice-lab")).toBe("practice-lab");
  expect(appRoute("/classic")).toBe("classic");
});
