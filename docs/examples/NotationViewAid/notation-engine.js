const LETTER = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const ACC = { "#": "\u266F", b: "\u266D" };
const frac = (x) => { const [a, b] = x.split("/"); return b ? +a / +b : +a; };
const ROW = 120, SC = 86, LEFT = 200;

const KEYS = { C: [], G: ["F#"], D: ["F#", "C#"], F: ["Bb"], Bb: ["Bb", "Eb"] };
const KEY_STEPS = { "F#": 8, "C#": 5, Bb: 4, Eb: 7 };   // treble staff positions of key-signature accidentals

const stepOf = (oct, L, clef) => (clef === "bass" ? (oct - 2) * 7 + L - 4 : (oct - 4) * 7 + L - 2);

function parse(c) {
  let beat = 0;
  const gLen = c.ts[1] === 8 ? 1.5 : 1;
  const toks = c.n.split(" ").map((tok) => {
    const [p, d, f = ""] = tok.split(":");
    const rest = p === "R";
    // A chord token joins pitches with "+", for example C4+E4+G4
    const notes = rest ? [] : p.split("+").map((q) => {
      const m = /^([A-G])([#b]?)(\d)$/.exec(q);
      return { step: stepOf(+m[3], LETTER[m[1]], c.clef), acc: m[2] };
    });
    const e = { rest, notes, step: notes.length ? notes[0].step : 0, down: (notes.length ? notes[0].step : 0) >= 4, dur: frac(d), beat,
      fermata: f.includes("_"), grace: f.includes("g"), trem: f.includes("z"), slurS: f.includes("("), slurE: f.includes(")"), trip: f.includes("t"), tie: f.includes("~"), accent: f.includes(">"), stacc: f.includes(".") };
    beat += e.dur;
    return e;
  });
  const beams = [];
  let run = [];
  const key = (e) => Math.floor(e.beat / gLen + 1e-9);
  for (const e of toks) {
    const ok = !e.rest && !e.grace && e.dur > 0 && e.dur <= 0.5;
    if (ok && run.length && key(run[0]) === key(e)) run.push(e);
    else { if (run.length > 1) beams.push(run); run = ok ? [e] : []; }
  }
  if (run.length > 1) beams.push(run);
  for (const g of beams) {
    const down = g.reduce((a, e) => a + e.step, 0) / g.length >= 4;
    g.forEach((e) => { e.beamed = true; e.down = down; e.level = g.some((x) => x.dur <= 0.25) ? 2 : 1; e.group = g; });
  }
  return { ...c, key: c.key || "C", toks, total: beat };
}


function drawRow(ctx, c, oy, C) {
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const MONO = "ui-monospace, Menlo, monospace";
  const sy = (st) => oy + 80 - st * 5;
  const kw = 40 + 9 * (KEYS[c.key] || []).length;
  const x = (b) => LEFT + kw + b * SC;
  const top = sy(8), bot = sy(0);
  const endX = x(c.total);

  ctx.textAlign = "left"; ctx.fillStyle = C.fg; ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText(c.t, 8, oy + 26);
  ctx.fillStyle = C.mu; ctx.font = "11px " + MONO; ctx.fillText(c.ts.join("/"), 8, oy + 44);
  ctx.textAlign = "center";

  // Staff and barlines
  ctx.strokeStyle = C.mu; ctx.lineWidth = 1; ctx.globalAlpha = 0.8;
  for (let k = 0; k < 5; k++) line(LEFT, top + k * 10, endX, top + k * 10);
  ctx.globalAlpha = 1; ctx.strokeStyle = C.fg; ctx.lineWidth = 1.3;
  const bpb = (c.ts[0] * 4) / c.ts[1];
  const starts = [0];
  for (let b = c.pickup || bpb; b <= c.total + 1e-9; b += bpb) starts.push(b);
  starts.forEach((b) => line(x(b), top, x(b), bot));
  line(endX, top, endX, bot);

  (KEYS[c.key] || []).forEach((k, i) => {
    ctx.fillStyle = C.fg; ctx.font = "22px Georgia, serif";
    ctx.fillText(k.endsWith("b") ? ACC.b : ACC["#"], LEFT + 30 + i * 9, sy(KEY_STEPS[k]));
  });

  ctx.fillStyle = C.fg; ctx.font = "30px 'Noto Music','Segoe UI Symbol','Apple Symbols',serif";
  ctx.fillText(c.clef === "bass" ? "\u{1D122}" : "\u{1D11E}", LEFT + 14, oy + 62);
  (c.dyn || []).forEach((d) => { ctx.fillStyle = C.fg; ctx.font = "italic 600 13px Georgia, serif"; ctx.fillText(d.text, x(d.beat) + 4, bot + 22); });
  if (c.rep && c.rep.start) { ctx.fillStyle = C.fg; ctx.fillRect(x(0), top, 3, 40); [top + 15, top + 25].forEach((y) => { ctx.beginPath(); ctx.arc(x(0) + 7, y, 1.8, 0, Math.PI * 2); ctx.fill(); }); }
  if (c.rep && c.rep.end) { ctx.fillStyle = C.fg; ctx.fillRect(endX - 3, top, 3, 40); [top + 15, top + 25].forEach((y) => { ctx.beginPath(); ctx.arc(endX - 8, y, 1.8, 0, Math.PI * 2); ctx.fill(); }); }

  (c.hair || []).forEach((h) => {
    const xa = x(h.from), xb = x(h.to), yy = bot + 32, cresc = h.type === "cresc";
    ctx.strokeStyle = C.fg; ctx.lineWidth = 1.2;
    if (cresc) { line(xa, yy, xb, yy - 6); line(xa, yy, xb, yy + 6); }
    else { line(xa, yy - 6, xb, yy); line(xa, yy + 6, xb, yy); }
  });
  (c.volta || []).forEach((v) => {
    const xa = x(v.from), xb = x(v.to), yy = top - 30;
    ctx.strokeStyle = C.fg; ctx.lineWidth = 1.2;
    line(xa, yy, xb, yy); line(xa, yy, xa, yy + 8); line(xb, yy, xb, yy + 8);
    ctx.fillStyle = C.fg; ctx.font = "bold 11px " + MONO; ctx.textAlign = "left"; ctx.fillText(v.n, xa + 5, yy + 11); ctx.textAlign = "center";
  });
  (c.nav || []).forEach((m) => {
    ctx.fillStyle = C.fg; ctx.font = "italic 600 11px Georgia, serif"; ctx.textAlign = "left";
    ctx.fillText(m.text, x(m.beat), top - 40); ctx.textAlign = "center";
  });

  drawNotes(ctx, c, oy, x, C);
}

function drawNotes(ctx, c, oy, x, C, opts = {}) {
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const MONO = "ui-monospace, Menlo, monospace";
  const sy = (st) => oy + 80 - st * 5;
  const top = sy(8);
  // Triplet brackets
  let tr = [];
  const flushTrip = () => {
    if (tr.length > 1) {
      const x1 = x(tr[0].beat) - 2, x2 = x(tr[tr.length - 1].beat) + 2, y = top - 18;
      ctx.strokeStyle = C.ac; ctx.lineWidth = 1.1; line(x1, y, x2, y); line(x1, y, x1, y + 5); line(x2, y, x2, y + 5);
      ctx.fillStyle = C.ac; ctx.font = "bold 10px " + MONO; ctx.fillText("3", (x1 + x2) / 2, y - 6);
    }
    tr = [];
  };
  for (const e of c.toks) { if (e.trip) tr.push(e); else flushTrip(); }
  flushTrip();

  // Beams
  for (const g of c.toks.filter((e) => e.beamed && e === e.group[0])) {
    const ys = g.group.map((e) => sy(e.step)), by = g.down ? Math.max(...ys) + 26 : Math.min(...ys) - 26;
    g.group.forEach((e) => (e.by = by));
    ctx.strokeStyle = C.fg; ctx.lineWidth = 3.5; ctx.lineCap = "butt";
    const sxOf = (e) => x(e.beat) + (e.down ? -5.5 : 5.5);
    const bx1 = sxOf(g.group[0]), bx2 = sxOf(g.group[g.group.length - 1]);
    line(bx1, by, bx2, by);
    if (g.level === 2) { ctx.lineWidth = 3; line(bx1, by + (g.down ? -5 : 5), bx2, by + (g.down ? -5 : 5)); }
    ctx.lineCap = "round";
  }

  let slurFrom = null;
  c.toks.forEach((e, i) => {
    if (e.slurS) slurFrom = i;
    if (e.slurE && slurFrom !== null) {
      const grp = c.toks.slice(slurFrom, i + 1).filter((t) => !t.rest);
      const top2 = Math.min(...grp.map((t) => sy(t.step))) - 22;
      const xa = x(c.toks[slurFrom].beat), xb = x(e.beat);
      ctx.strokeStyle = C.fg; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(xa, top2 + 4); ctx.quadraticCurveTo((xa + xb) / 2, top2 - 8, xb, top2 + 4); ctx.stroke();
      slurFrom = null;
    }
  });
  c.toks.forEach((e, i) => {
    const X = x(e.beat);
    const col = opts.active && opts.active(e) ? C.ac : C.fg;   // the active note is drawn in the accent color
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.8;
    if (e.rest) {
      const g = { 4: "\u{1D13B}", 2: "\u{1D13C}", 1: "\u{1D13D}", 0.5: "\u{1D13E}" }[e.dur] || "";
      ctx.font = "42px 'Noto Music','Segoe UI Symbol','Apple Symbols',serif";
      ctx.fillText(g || "?", X, oy + 60);
      return;
    }
    if (e.grace) {
      const gx = X - 11, gy = sy(e.notes[0].step);
      ctx.beginPath(); ctx.ellipse(gx, gy, 4, 3, -0.35, 0, Math.PI * 2); ctx.fill();
      line(gx + 3.5, gy, gx + 3.5, gy - 20); line(gx - 2, gy - 6, gx + 8, gy - 14);
      return;
    }
    const ys = e.notes.map((n) => sy(n.step));
    // Ledger lines, accidentals, and heads for every pitch
    e.notes.forEach((n) => {
      const Yn = sy(n.step);
      for (let st = -2; st >= n.step && st < 0; st -= 2) line(X - 10, sy(st), X + 10, sy(st));
      for (let st = 10; st <= n.step && st > 8; st += 2) line(X - 10, sy(st), X + 10, sy(st));
      if (n.acc) { ctx.font = "22px Georgia, serif"; ctx.fillText(ACC[n.acc], X - 17, Yn); }
      ctx.beginPath(); ctx.ellipse(X, Yn, 6.2, 4.6, -0.35, 0, Math.PI * 2);
      if (e.dur >= 2) { ctx.lineWidth = 1.6; ctx.stroke(); } else ctx.fill();
      ctx.lineWidth = 1.8;
    });
    const Y = sy(e.step);
    // Stem attaches to the outermost head and runs past the others
    if (e.dur < 4) {
      const sx = e.down ? X - 5.5 : X + 5.5;
      const att = e.down ? Math.min(...ys) : Math.max(...ys);
      const tip = e.beamed ? e.by : e.down ? Math.max(...ys) + 30 : Math.min(...ys) - 30;
      line(sx, att, sx, tip);
      if (!e.beamed && e.dur <= 0.5) {
        const n = e.dur <= 0.25 ? 2 : 1;
        for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.moveTo(sx, tip + k * 5); ctx.quadraticCurveTo(sx + 11, tip + 4 + k * 5, sx + 8, tip + 14 + k * 5); ctx.stroke(); }
      }
    }
    if (e.dur === 1.5 || e.dur === 3) { ctx.beginPath(); ctx.arc(X + 11, e.step % 2 ? Y : Y - 5, 1.8, 0, Math.PI * 2); ctx.fill(); }
    if (e.accent) { ctx.fillStyle = C.ac; ctx.font = "bold 12px " + MONO; ctx.fillText(">", X, Y - (e.down ? -18 : 18)); }
    if (e.stacc) { ctx.fillStyle = C.ac; ctx.beginPath(); ctx.arc(X, Y + (e.down ? -12 : 12), 1.8, 0, Math.PI * 2); ctx.fill(); }
    if (e.trem && !e.beamed) {
      const tipY = e.down ? Math.max(...ys) + 30 : Math.min(...ys) - 30;
      [-6, -1, 4].forEach((k) => line(X - 6, tipY + k, X + 2, tipY + k - 5));
    }
    if (e.fermata) {
        const fermataY = Math.min(...ys) - (e.down ? 0 : 30) - 12; ctx.strokeStyle = C.fg; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(X, fermataY, 9, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(X, fermataY, 1.8, 0, Math.PI * 2); ctx.fill(); }
    const nx = c.toks[i + 1];
    if (e.tie && nx) {
      const X2 = x(nx.beat), ty = Y + (e.down ? 10 : -10);
      ctx.strokeStyle = C.ac; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(X + 4, ty); ctx.quadraticCurveTo((X + X2) / 2, ty + (e.down ? 10 : -10), X2 - 4, ty); ctx.stroke();
    }
  });
}
