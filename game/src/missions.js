// Mission definitions and sortie state: Ring Run, Intercept and Landing.

import { hash01 } from "./config.js";

export const MISSIONS = [
  {
    id: "rings",
    name: "RING RUN",
    tagline: "Thread all 12 aurora rings against the clock",
    detail: "Chain clean passes to build your combo. Clip a ring and you take damage; miss one and the combo dies.",
    accent: "#ffc857",
  },
  {
    id: "intercept",
    name: "INTERCEPT",
    tagline: "Splash 8 rogue drones over the valley",
    detail: "Line a drone up in the gunsight and fire with SPACE. They weave — lead them, and watch your fuel.",
    accent: "#ff6b5e",
  },
  {
    id: "landing",
    name: "FINAL APPROACH",
    tagline: "Bring her home onto runway 09",
    detail: "Fly the approach gates, slow below 190 kt, and touch down on the centreline. Gentle hands win.",
    accent: "#5ef2b8",
  },
];

function makeRings(count, firstDist, spacing, seed) {
  const rings = [];
  let x = 0;
  let alt = 175;
  for (let i = 0; i < count; i++) {
    x = Math.max(-58, Math.min(58, x + (hash01(seed + i * 3) - 0.5) * 88));
    alt = Math.max(78, Math.min(310, alt + (hash01(seed + i * 5 + 1) - 0.5) * 150));
    rings.push({
      index: i,
      dist: firstDist + i * spacing,
      x: Math.round(x),
      alt: Math.round(alt),
      radius: 30,
      passed: false,
      missed: false,
      resolved: false,
    });
  }
  return rings;
}

function makeDrones(count, seed) {
  const drones = [];
  for (let i = 0; i < count; i++) {
    drones.push({
      index: i,
      dist: 950 + i * 700 + hash01(seed + i * 7) * 240,
      x: Math.round((hash01(seed + i * 11) - 0.5) * 110),
      alt: Math.round(120 + hash01(seed + i * 13) * 170),
      hp: 2,
      alive: true,
      weavePhase: hash01(seed + i * 17) * Math.PI * 2,
      weaveAmp: 14 + hash01(seed + i * 19) * 20,
      speed: 42 + hash01(seed + i * 23) * 22, // metres/sec along course
      flash: 0,
    });
  }
  return drones;
}

export function createSortie(mode) {
  const base = {
    mode,
    screen: "flying",
    time: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    ringsHit: 0,
    dronesDown: 0,
    shots: 0,
    hits: 0,
    message: "",
    messageUntil: 0,
    shake: 0,
    finished: false,
    outcome: null,
    grade: null,
    particles: [],
    tracers: [],
    plane: {
      x: 0,
      alt: 185,
      speed: 235, // knots
      heading: 90,
      throttle: 0.62,
      roll: 0,
      pitch: 0,
      distance: 0,
      fuel: 100,
      damage: 0,
      boosting: false,
      verticalSpeed: 0,
    },
    rings: [],
    drones: [],
    runwayAt: null,
    fireCooldown: 0,
    lowFuelWarned: false,
  };

  if (mode === "rings") {
    base.rings = makeRings(12, 650, 520, 101);
    base.runwayAt = 650 + 12 * 520 + 900; // home field beyond the last ring
  } else if (mode === "intercept") {
    base.drones = makeDrones(8, 307);
    base.rings = makeRings(4, 1400, 1500, 211); // bonus fuel rings
    base.runwayAt = 8200;
  } else if (mode === "landing") {
    base.plane.alt = 275;
    base.plane.speed = 205;
    base.plane.throttle = 0.42;
    base.runwayAt = 3600;
    base.rings = [
      { index: 0, dist: 1100, x: 0, alt: 215, radius: 34, passed: false, missed: false, resolved: false },
      { index: 1, dist: 2050, x: 0, alt: 150, radius: 32, passed: false, missed: false, resolved: false },
      { index: 2, dist: 2900, x: 0, alt: 92, radius: 30, passed: false, missed: false, resolved: false },
    ];
  }
  return base;
}

export function nextRing(state) {
  return state.rings.find((r) => !r.resolved) || null;
}

export function objectiveText(state) {
  const p = state.plane;
  if (state.mode === "rings") {
    const left = state.rings.filter((r) => !r.resolved).length;
    return left > 0
      ? `Thread the rings · ${state.ringsHit}/${state.rings.length} clean`
      : "Course complete — climb away!";
  }
  if (state.mode === "intercept") {
    const left = state.drones.filter((d) => d.alive).length;
    return left > 0
      ? `Splash the drones · ${state.dronesDown}/${state.drones.length} down`
      : "Skies clear — nice shooting!";
  }
  const toRunway = Math.max(0, Math.round(state.runwayAt - p.distance));
  return p.distance < state.runwayAt
    ? `Land on runway 09 · ${toRunway} m · below 190 kt`
    : "Touchdown zone — keep her centred";
}

export function gradeSortie(state) {
  const p = state.plane;
  let points = state.score;
  if (state.mode === "rings") points += state.ringsHit * 120 + state.bestCombo * 60;
  if (state.mode === "intercept") points += state.dronesDown * 260;
  if (state.mode === "landing" && state.outcome === "landed") points += 900;
  points += Math.round(p.fuel * 2) - Math.round(p.damage * 4);
  const grade = points >= 2600 ? "S" : points >= 1900 ? "A" : points >= 1250 ? "B" : points >= 650 ? "C" : "D";
  return { points: Math.max(0, points), grade };
}
