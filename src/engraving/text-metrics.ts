/** Optional browser boundary. No DOM or font lookup happens in the hot path. */
import type { AnnotationTextMeasurer } from "./engraver";

export function createBrowserTextMeasurer(
  root: HTMLElement,
): AnnotationTextMeasurer {
  const style = getComputedStyle(root);
  const mono = style.getPropertyValue("--font-mono").trim() || "monospace";
  const display =
    style.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = style.getPropertyValue("--font-body").trim() || "sans-serif";
  const ctx = root.ownerDocument.createElement("canvas").getContext("2d");
  return (kind, text, size, anchor) => {
    if (!ctx) return undefined;
    const family = kind === "chord" ? display : kind === "lyric" ? body : mono;
    const weight =
      kind === "chord" || kind === "strum"
        ? 700
        : kind === "technique"
          ? 600
          : 400;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign =
      anchor === "middle" ? "center" : anchor === "end" ? "right" : "left";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    // A small margin absorbs fractional positioning and letter spacing.
    const margin = 1 + (kind === "measure" ? text.length * 0.06 * size : 0);
    return {
      left: -m.actualBoundingBoxLeft - margin,
      right: m.actualBoundingBoxRight + margin,
      top: -m.actualBoundingBoxAscent - margin,
      bottom: m.actualBoundingBoxDescent + margin,
    };
  };
}
