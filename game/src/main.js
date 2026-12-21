// SKYFALL ACE — Aurora Run
// Chase-view pseudo-3D flight game: thread aurora rings, intercept rogue
// drones, or grease a landing on runway 09. Keyboard, mouse and touch.

import { VIEW, PALETTE, clamp, damp, formatTime, roundRect } from "./config.js";
import { createInput } from "./input.js";
import { FlightAudio } from "./audio.js";
import { drawSky, drawTerrain, drawRunway, drawRing, drawSpeedLines, project } from "./terrain.js";
import { drawPlayerAircraft, drawDrone, playerScreenPos } from "./aircraft.js";
import { drawHud, gunsightPos } from "./hud.js";
import { MISSIONS, createSortie, nextRing, gradeSortie } from "./missions.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = new FlightAudio();

let screen = "menu"; // menu | flying | paused | ended
let state = createSortie("rings"); // living backdrop behind the menu
let menuTime = 0;
let sessionBest = 0;
let muted = false;

const CARD = { x: 150, y: 408, w: 300, h: 196, gap: 40 };

function startSortie(mode) {
  audio.ensure();
  audio.uiClick();
  state = createSortie(mode);
  screen = "flying";
  showMessage(MISSIONS.find((m) => m.id === mode).name + " — GO!", 1.8);
  input.clearTransient();
}

function showMessage(text, seconds = 1.6) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function finishSortie(outcome) {
  if (state.finished) return;
  state.finished = true;
  state.outcome = outcome;
  const { points, grade } = gradeSortie(state);
  state.finalPoints = points;
  state.grade = grade;
  sessionBest = Math.max(sessionBest, points);
  screen = "ended";
  if (outcome === "crashed") audio.explosion();
  else audio.fanfare();
  audio.setEngine(0, 0, false);
}

// ---------------------------------------------------------------- physics

function updateFlight(dt) {
  const p = state.plane;
  state.time += dt;
  const axes = input.axes();

  p.roll = damp(p.roll, axes.roll, 5.2, dt);
  p.pitch = damp(p.pitch, axes.pitch, 4.4, dt);
  p.throttle = clamp(p.throttle + input.throttleDelta() * 0.55 * dt, 0, 1);
  p.boosting = input.boosting() && p.fuel > 0;
  if (p.boosting) p.throttle = damp(p.throttle, 1, 3, dt);

  const stalled = p.speed < 118;
  const effectiveThrottle = p.fuel > 0 ? p.throttle : 0;
  const targetSpeed = p.fuel > 0
    ? 92 + effectiveThrottle * 292 + (p.boosting ? 64 : 0) - p.pitch * 40 - p.damage * 0.35
    : 148 - p.pitch * 46;
  p.speed = damp(p.speed, clamp(targetSpeed, 62, 468), 0.42, dt);

  const climbAuthority = clamp(p.speed / 210, 0.25, 1.25);
  const targetVs = p.pitch * 24 * climbAuthority - (stalled ? 13 : 0) - (p.fuel <= 0 ? 2.5 : 0);
  p.verticalSpeed = damp(p.verticalSpeed, targetVs, 2.6, dt);
  p.alt += p.verticalSpeed * dt;
  p.alt = Math.min(p.alt, 460);

  p.heading = (p.heading + p.roll * 30 * dt + 360) % 360;
  p.x = clamp(p.x + p.roll * p.speed * 0.24 * dt, -165, 165);
  p.distance += p.speed * 0.514 * dt;

  if (p.fuel > 0) {
    p.fuel = Math.max(0, p.fuel - dt * (0.32 + effectiveThrottle * 0.92 + (p.boosting ? 1.7 : 0)));
    if (p.fuel < 22 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      showMessage("LOW FUEL", 1.6);
    }
  }
  if (p.fuel < 22 || p.damage > 72 || (p.alt < 42 && p.verticalSpeed < -4)) {
    audio.alarm(state.time);
  }

  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);

  resolveRings();
  updateDrones(dt);
  if (input.firing()) fireCannon();
  updateParticles(dt);
  checkGroundAndFinish(dt);

  audio.setEngine(effectiveThrottle, p.speed, screen === "flying");
}

function resolveRings() {
  const p = state.plane;
  for (const ring of state.rings) {
    if (ring.resolved || p.distance < ring.dist) continue;
    ring.resolved = true;
    const err = Math.hypot(p.x - ring.x, p.alt - ring.alt);
    if (err <= ring.radius) {
      ring.passed = true;
      state.ringsHit++;
      state.combo++;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const gained = 300 + state.combo * 50 + Math.round(clamp(ring.radius - err, 0, 30) * 4);
      state.score += gained;
      if (state.mode !== "rings") p.fuel = Math.min(100, p.fuel + 9);
      showMessage(state.combo > 1 ? `CLEAN! ×${state.combo}  +${gained}` : `RING CLEAR  +${gained}`, 1.4);
      audio.ring(state.combo);
      burstAtRing(ring, "#ffc857", 26);
    } else if (err <= ring.radius + 17) {
      ring.missed = true;
      state.combo = 0;
      p.damage = Math.min(100, p.damage + 13);
      state.shake = 0.9;
      showMessage("CLIPPED THE RING!", 1.5);
      audio.hit();
      burstAtRing(ring, "#ff8a5e", 20);
    } else {
      ring.missed = true;
      state.combo = 0;
      showMessage("RING MISSED", 1.3);
      audio.miss();
    }
  }
}

function updateDrones(dt) {
  const p = state.plane;
  for (const drone of state.drones) {
    if (!drone.alive) continue;
    if (drone.baseX === undefined) drone.baseX = drone.x;
    drone.dist += drone.speed * dt;
    drone.x = drone.baseX + Math.sin(state.time * 0.9 + drone.weavePhase) * drone.weaveAmp;
    drone.alt += Math.sin(state.time * 1.3 + drone.weavePhase * 2) * 6 * dt;
    drone.flash = Math.max(0, drone.flash - dt * 6);
    const ahead = drone.dist - p.distance;
    if (ahead > -10 && ahead < 26 && Math.hypot(p.x - drone.x, p.alt - drone.alt) < 24) {
      drone.alive = false;
      state.dronesDown++;
      p.damage = Math.min(100, p.damage + 26);
      state.shake = 1.2;
      showMessage("MID-AIR COLLISION!", 1.6);
      audio.explosion();
      burstAt(drone.x, drone.alt, drone.dist, "#ff6b5e", 42);
    }
  }
}

function fireCannon() {
  if (state.fireCooldown > 0 || state.finished) return;
  state.fireCooldown = 0.16;
  state.shots++;
  audio.shoot();
  const sight = gunsightPos(state);
  const jet = playerScreenPos(state);
  state.tracers.push({
    x0: jet.x - 128, y0: jet.y + 30, x1: sight.x, y1: sight.y, life: 0.09,
  });
  state.tracers.push({
    x0: jet.x + 128, y0: jet.y + 30, x1: sight.x, y1: sight.y, life: 0.09,
  });

  let best = null;
  let bestDist = 92;
  for (const drone of state.drones) {
    if (!drone.alive) continue;
    const ahead = drone.dist - state.plane.distance;
    if (ahead < 60 || ahead > 1150) continue;
    const p = project(state, drone.x, drone.alt, drone.dist);
    if (!p) continue;
    const d = Math.hypot(p.x - sight.x, p.y - sight.y);
    if (d < bestDist) { bestDist = d; best = drone; }
  }
  if (best) {
    state.hits++;
    best.hp--;
    best.flash = 1;
    burstAt(best.x, best.alt, best.dist, "#ffd166", 14);
    if (best.hp <= 0) {
      best.alive = false;
      state.dronesDown++;
      state.combo++;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const gained = 500 + state.combo * 60;
      state.score += gained;
      showMessage(`DRONE SPLASHED  +${gained}`, 1.5);
      audio.explosion();
      burstAt(best.x, best.alt, best.dist, "#ff8a5e", 46);
    } else {
      audio.hit();
    }
  }
}

function checkGroundAndFinish(dt) {
  const p = state.plane;
  const onRunway = state.runwayAt != null &&
    p.distance >= state.runwayAt && p.distance <= state.runwayAt + 720 &&
    Math.abs(p.x) <= 26;

  if (p.alt <= 7) {
    p.alt = 7;
    if (state.mode === "landing" && onRunway) {
      if (p.speed <= 208 && p.verticalSpeed >= -10) {
        const centreBonus = Math.round((26 - Math.abs(p.x)) * 14);
        const speedBonus = Math.round(clamp(208 - p.speed, 0, 80) * 5);
        state.score += 700 + centreBonus + speedBonus;
        finishSortie("landed");
      } else {
        p.damage = 100;
        finishSortie("crashed");
      }
      return;
    }
    if (p.verticalSpeed < -15 || p.speed > 300) {
      p.damage = 100;
      finishSortie("crashed");
      return;
    }
    // Scraping the valley floor.
    p.damage = Math.min(100, p.damage + dt * 34);
    state.shake = Math.max(state.shake, 0.55);
    p.verticalSpeed = Math.max(p.verticalSpeed, 0);
    if (p.fuel <= 0 && p.speed < 130) {
      finishSortie(onRunway ? "landed" : "ditched");
      return;
    }
  }
  if (p.damage >= 100) { finishSortie("crashed"); return; }

  if (state.mode === "rings" && state.rings.every((r) => r.resolved)) {
    finishSortie(state.ringsHit >= 8 ? "complete" : "finished");
  } else if (state.mode === "intercept") {
    const remaining = state.drones.filter((d) => d.alive && d.dist > p.distance - 60);
    if (remaining.length === 0) {
      finishSortie(state.dronesDown >= 6 ? "complete" : "finished");
    }
  } else if (state.mode === "landing" && p.distance > state.runwayAt + 820 && p.alt > 24) {
    finishSortie("overshot");
  }
  if (state.time > 300) finishSortie("finished");
}

// ---------------------------------------------------------------- particles

function burstAt(worldX, worldAlt, courseDist, color, count) {
  const p = project(state, worldX, worldAlt, courseDist);
  if (!p) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 230;
    state.particles.push({
      x: p.x, y: p.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.5 + Math.random() * 0.7,
      maxLife: 1.2,
      size: 2 + Math.random() * 4.5,
      color,
    });
  }
}

function burstAtRing(ring, color, count) {
  burstAt(ring.x, ring.alt, ring.dist, color, count);
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 190 * dt;
    particle.vx *= 0.985;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const tracer of state.tracers) tracer.life -= dt;
  state.tracers = state.tracers.filter((t) => t.life > 0);
}

// ---------------------------------------------------------------- drawing

function drawWorld(time) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawSky(ctx, state, time);
  drawTerrain(ctx, state);
  drawRunway(ctx, state);

  const upcoming = nextRing(state);
  const ringsFarToNear = [...state.rings].sort((a, b) => b.dist - a.dist);
  for (const ring of ringsFarToNear) {
    if (ring.dist > state.plane.distance - 30) {
      drawRing(ctx, state, ring, time, ring === upcoming);
    }
  }

  const dronesFarToNear = [...state.drones].sort((a, b) => b.dist - a.dist);
  for (const drone of dronesFarToNear) {
    if (!drone.alive) continue;
    const p = project(state, drone.x, drone.alt, drone.dist);
    if (!p || p.ahead > 2400) continue;
    drawDrone(ctx, p.x, p.y, p.scale * 1.15, time, drone.weavePhase);
    if (drone.flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${drone.flash * 0.75})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 * p.scale + 8, 0, Math.PI * 2); ctx.fill();
    }
    if (p.ahead < 1300) {
      const r = clamp(52 * p.scale, 20, 74);
      ctx.strokeStyle = "rgba(255,107,94,0.95)";
      ctx.lineWidth = 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + sx * r, p.y + sy * r - sy * 14);
        ctx.lineTo(p.x + sx * r, p.y + sy * r);
        ctx.lineTo(p.x + sx * r - sx * 14, p.y + sy * r);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffd9d4";
      ctx.font = "700 14px Arial";
      ctx.textAlign = "center";
      ctx.fillText(`DRONE ${Math.round(p.ahead)} m`, p.x, p.y - r - 8);
    }
  }

  // Cannon tracers.
  for (const tracer of state.tracers) {
    ctx.strokeStyle = "rgba(255, 236, 160, 0.95)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(tracer.x0, tracer.y0);
    ctx.lineTo(tracer.x1, tracer.y1);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawPlayerAircraft(ctx, state, time);
  drawSpeedLines(ctx, state, time);
  ctx.restore();
}

function drawMenu(time) {
  drawWorld(time);
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, "rgba(4,18,36,0.42)");
  shade.addColorStop(0.55, "rgba(4,18,36,0.08)");
  shade.addColorStop(1, "rgba(4,18,36,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,20,50,0.65)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 92px Arial";
  ctx.fillText("SKYFALL ACE", VIEW.cx, 138);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "800 34px Arial";
  ctx.fillText("—  A U R O R A   R U N  —", VIEW.cx, 190);
  ctx.fillStyle = "rgba(230,246,255,0.95)";
  ctx.font = "600 21px Arial";
  ctx.fillText("Chase-view flight over the Aurora Valley. Pick a sortie, pilot.", VIEW.cx, 232);

  MISSIONS.forEach((mission, i) => {
    const x = CARD.x + i * (CARD.w + CARD.gap);
    const hover = input.pointer.seen &&
      input.pointer.x >= x && input.pointer.x <= x + CARD.w &&
      input.pointer.y >= CARD.y && input.pointer.y <= CARD.y + CARD.h;
    ctx.fillStyle = hover ? "rgba(10,42,74,0.92)" : "rgba(6,24,44,0.82)";
    roundRect(ctx, x, CARD.y, CARD.w, CARD.h, 18); ctx.fill();
    ctx.strokeStyle = mission.accent;
    ctx.lineWidth = hover ? 3.4 : 2;
    ctx.stroke();
    ctx.fillStyle = mission.accent;
    ctx.font = "900 30px Arial";
    ctx.textAlign = "left";
    ctx.fillText(mission.name, x + 24, CARD.y + 48);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 18px Arial";
    wrapText(mission.tagline, x + 24, CARD.y + 82, CARD.w - 48, 24);
    ctx.fillStyle = "rgba(205,232,250,0.88)";
    ctx.font = "500 15.5px Arial";
    wrapText(mission.detail, x + 24, CARD.y + 138, CARD.w - 48, 21);
    ctx.fillStyle = mission.accent;
    ctx.font = "800 16px Arial";
    ctx.fillText(`PRESS ${i + 1}  ·  CLICK TO FLY`, x + 24, CARD.y + CARD.h - 18);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(230,246,255,0.95)";
  ctx.font = "600 18px Arial";
  ctx.fillText("← → / A D bank   ·   ↑ ↓ climb & dive   ·   W / S throttle   ·   SHIFT burner   ·   SPACE fire", VIEW.cx, 656);
  ctx.font = "500 16px Arial";
  ctx.fillStyle = "rgba(190,220,245,0.85)";
  ctx.fillText("Mouse / touch: hold and drag to steer   ·   P pause   ·   M mute" +
    (sessionBest ? `   ·   Session best ${sessionBest}` : ""), VIEW.cx, 686);
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

const OUTCOME_TEXT = {
  complete: ["SORTIE COMPLETE", "Textbook flying, ace."],
  finished: ["SORTIE OVER", "You brought her back in one piece."],
  landed: ["TOUCHDOWN!", "Greased it onto runway 09."],
  ditched: ["FORCED LANDING", "Out of fuel, down in the valley."],
  overshot: ["MISSED APPROACH", "You sailed past runway 09."],
  crashed: ["AIRCRAFT LOST", "The valley claims another jet."],
};

function drawEnded(time) {
  drawWorld(time);
  ctx.fillStyle = "rgba(4,18,36,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const [title, subtitle] = OUTCOME_TEXT[state.outcome] || OUTCOME_TEXT.finished;

  const x = 340, y = 118, w = 600, h = 470;
  ctx.fillStyle = "rgba(6,24,44,0.9)";
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2.4; ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 46px Arial";
  ctx.fillText(title, VIEW.cx, y + 72);
  ctx.fillStyle = "rgba(205,232,250,0.92)";
  ctx.font = "600 20px Arial";
  ctx.fillText(subtitle, VIEW.cx, y + 108);

  // Grade badge.
  ctx.fillStyle = state.grade === "S" ? PALETTE.amber : "#2c6ea8";
  ctx.beginPath(); ctx.arc(VIEW.cx, y + 196, 56, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = state.grade === "S" ? "#4a3200" : "#ffffff";
  ctx.font = "900 64px Arial";
  ctx.fillText(state.grade, VIEW.cx, y + 220);

  const rows = [
    ["Final score", String(state.finalPoints)],
    ["Sortie time", formatTime(state.time)],
    ["Rings threaded", `${state.ringsHit} / ${state.rings.length}`],
    ["Drones splashed", `${state.dronesDown} / ${state.drones.length}`],
    ["Best combo", `×${Math.max(state.bestCombo, 1)}`],
    ["Fuel remaining", `${Math.round(state.plane.fuel)}%`],
    ["Airframe damage", `${Math.round(state.plane.damage)}%`],
  ];
  ctx.font = "600 19px Arial";
  rows.forEach(([name, value], i) => {
    const ry = y + 292 + i * 27;
    ctx.fillStyle = "rgba(185,220,245,0.9)";
    ctx.textAlign = "left";
    ctx.fillText(name, x + 90, ry);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(value, x + w - 90, ry);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "800 20px Arial";
  ctx.fillText("ENTER / CLICK — FLY AGAIN      ESC — MISSION SELECT", VIEW.cx, y + h - 26);
}

function drawPaused(time) {
  drawWorld(time);
  drawHud(ctx, state, time);
  ctx.fillStyle = "rgba(4,18,36,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 58px Arial";
  ctx.fillText("PAUSED", VIEW.cx, 340);
  ctx.font = "600 21px Arial";
  ctx.fillStyle = "rgba(205,232,250,0.95)";
  ctx.fillText("P / ESC to resume · R to restart sortie · M to mute", VIEW.cx, 388);
}

// ---------------------------------------------------------------- loop

let lastTimestamp = performance.now();

function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.033);
  lastTimestamp = now;
  const time = now / 1000;

  if (input.consume("KeyM")) {
    audio.ensure();
    muted = audio.toggleMute();
  }

  if (screen === "menu") {
    menuTime += dt;
    // Gentle autopilot so the valley scrolls behind the menu.
    state.time += dt;
    state.plane.distance += 105 * dt;
    state.plane.alt = 185 + Math.sin(menuTime * 0.5) * 26;
    state.plane.roll = Math.sin(menuTime * 0.4) * 0.34;
    state.plane.x = Math.sin(menuTime * 0.23) * 34;
    state.plane.heading = 90 + Math.sin(menuTime * 0.4) * 14;
    if (state.plane.distance > 5200) state = createSortie("rings");
    drawMenu(time);

    const click = input.consumeClick();
    if (click) {
      MISSIONS.forEach((mission, i) => {
        const x = CARD.x + i * (CARD.w + CARD.gap);
        if (click.x >= x && click.x <= x + CARD.w && click.y >= CARD.y && click.y <= CARD.y + CARD.h) {
          startSortie(mission.id);
        }
      });
    }
    if (input.consume("Digit1")) startSortie("rings");
    if (input.consume("Digit2")) startSortie("intercept");
    if (input.consume("Digit3")) startSortie("landing");
    if (input.consume("Enter")) startSortie("rings");
  } else if (screen === "flying") {
    updateFlight(dt);
    if (screen === "flying") {
      drawWorld(time);
      drawHud(ctx, state, state.time);
      if (muted) {
        ctx.fillStyle = "rgba(230,246,255,0.9)";
        ctx.font = "700 16px Arial";
        ctx.textAlign = "right";
        ctx.fillText("MUTED (M)", VIEW.width - 26, 706);
      }
    }
    if (input.consume("KeyP") || input.consume("Escape")) {
      screen = "paused";
      audio.setEngine(0, 0, false);
    }
    if (input.consume("KeyR")) startSortie(state.mode);
    input.consumeClick();
  } else if (screen === "paused") {
    drawPaused(time);
    if (input.consume("KeyP") || input.consume("Escape")) screen = "flying";
    if (input.consume("KeyR")) startSortie(state.mode);
    input.consumeClick();
  } else if (screen === "ended") {
    updateParticles(dt);
    drawEnded(time);
    const click = input.consumeClick();
    if (input.consume("Enter") || input.consume("KeyR") || click) {
      startSortie(state.mode);
    } else if (input.consume("Escape")) {
      state = createSortie("rings");
      screen = "menu";
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
