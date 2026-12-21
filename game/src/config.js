// Shared constants and small math helpers for SKYFALL ACE — Aurora Run.

export const VIEW = { width: 1280, height: 720, cx: 640, horizon: 318 };

export const PALETTE = {
  ink: "#0b1d33",
  hud: "#b9f6ff",
  hudDim: "rgba(140, 220, 245, 0.55)",
  amber: "#ffc857",
  coral: "#ff6b5e",
  mint: "#5ef2b8",
  panel: "rgba(6, 24, 44, 0.62)",
  panelEdge: "rgba(140, 220, 245, 0.45)",
};

export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const TAU = Math.PI * 2;

// Deterministic pseudo-random from an integer seed, so terrain and towns
// look identical on every run and in every screenshot.
export function seededRandom(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function hash01(n) {
  let x = Math.imul(n ^ (n >>> 16), 2246822519);
  x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
