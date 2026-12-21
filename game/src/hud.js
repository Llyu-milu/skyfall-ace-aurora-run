// Cockpit HUD: heading compass, altitude and speed tapes, fuel and
// damage gauges, objective banner, gunsight and warnings.

import { VIEW, PALETTE, clamp, formatTime, roundRect } from "./config.js";
import { objectiveText } from "./missions.js";

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 13, color = PALETTE.hudDim, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Arial`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, state, time) {
  const p = state.plane;
  drawCompass(ctx, state);
  drawTape(ctx, 26, 196, "ALT", Math.round(p.alt * 3.28), "ft", 40);
  drawTape(ctx, VIEW.width - 118, 196, "SPD", Math.round(p.speed), "kt", 20);
  drawObjective(ctx, state);
  drawGauges(ctx, state, time);
  drawScoreBlock(ctx, state);
  drawGunsight(ctx, state, time);
  drawWarnings(ctx, state, time);
  if (state.message && time < state.messageUntil) drawMessage(ctx, state.message);
  if (p.damage > 55) {
    const a = clamp((p.damage - 55) / 90, 0, 0.42) * (0.8 + Math.sin(time * 6) * 0.2);
    const grad = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
    grad.addColorStop(0, "rgba(255,40,30,0)");
    grad.addColorStop(1, `rgba(255,40,30,${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawCompass(ctx, state) {
  const w = 460;
  const x = VIEW.cx - w / 2;
  panel(ctx, x, 16, w, 52);
  const heading = ((state.plane.heading % 360) + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 8, 20, w - 16, 44); ctx.clip();
  for (let deg = Math.floor((heading - 70) / 10) * 10; deg <= heading + 70; deg += 10) {
    const shown = ((deg % 360) + 360) % 360;
    const px = VIEW.cx + (deg - heading) * 3.1;
    const major = shown % 30 === 0;
    ctx.strokeStyle = PALETTE.hud;
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(px, 52);
    ctx.lineTo(px, major ? 38 : 45);
    ctx.stroke();
    if (major) {
      const names = { 0: "N", 90: "E", 180: "S", 270: "W" };
      label(ctx, names[shown] || String(shown / 10).padStart(2, "0"), px, 36, 15,
        names[shown] ? PALETTE.amber : PALETTE.hud, "center");
    }
  }
  ctx.restore();
  // Heading bug and digital readout.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(VIEW.cx - 8, 68); ctx.lineTo(VIEW.cx + 8, 68); ctx.lineTo(VIEW.cx, 57);
  ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(heading)).padStart(3, "0")}°`, VIEW.cx, 88, 16, PALETTE.hud, "center");
}

function drawTape(ctx, x, y, title, value, unit, step) {
  const w = 92;
  const h = 300;
  panel(ctx, x, y, w, h);
  label(ctx, title, x + w / 2, y + 26, 15, PALETTE.amber, "center");
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 36, w - 8, h - 78); ctx.clip();
  const centreY = y + h / 2 + 8;
  const pxPerUnit = title === "ALT" ? 0.55 : 1.5;
  const first = Math.floor((value - 260 / pxPerUnit) / step) * step;
  for (let v = first; v < value + 280 / pxPerUnit; v += step) {
    if (v < 0) continue;
    const ty = centreY - (v - value) * pxPerUnit;
    ctx.strokeStyle = PALETTE.hudDim;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 10, ty); ctx.lineTo(x + 26, ty); ctx.stroke();
    label(ctx, String(v), x + w - 12, ty + 5, 14, PALETTE.hud, "right", 600);
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = "rgba(8, 40, 64, 0.92)";
  roundRect(ctx, x + 6, y + h / 2 - 12, w - 12, 40, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 1.6; ctx.stroke();
  label(ctx, String(value), x + w / 2, y + h / 2 + 13, 23, "#ffffff", "center");
  label(ctx, unit, x + w / 2, y + h - 14, 13, PALETTE.hudDim, "center");
}

function drawObjective(ctx, state) {
  panel(ctx, 26, 16, 372, 76);
  label(ctx, "OBJECTIVE", 44, 42, 13, PALETTE.amber);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 19px Arial";
  ctx.textAlign = "left";
  ctx.fillText(objectiveText(state), 44, 70, 340);
  // Sortie clock on the right of the compass.
  panel(ctx, VIEW.width - 224, 16, 198, 76);
  label(ctx, "SORTIE TIME", VIEW.width - 206, 42, 13, PALETTE.amber);
  label(ctx, formatTime(state.time), VIEW.width - 206, 72, 27, "#ffffff");
}

function gauge(ctx, cx, cy, r, fraction, color, title, valueText) {
  ctx.fillStyle = "rgba(6,24,44,0.78)";
  ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4; ctx.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.strokeStyle = "rgba(160,210,235,0.3)";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, r, start, start + sweep); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep * clamp(fraction, 0, 1));
  ctx.stroke();
  ctx.lineCap = "butt";
  // Needle.
  const ang = start + sweep * clamp(fraction, 0, 1);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 7), cy + Math.sin(ang) * (r - 7));
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, title, cx, cy + r * 0.62, 12.5, PALETTE.hudDim, "center");
  label(ctx, valueText, cx, cy - r * 0.34, 17, "#ffffff", "center");
}

function drawGauges(ctx, state, time) {
  const p = state.plane;
  const fuelColor = p.fuel < 22 ? (Math.sin(time * 7) > 0 ? PALETTE.coral : PALETTE.amber) : PALETTE.mint;
  const dmgColor = p.damage > 65 ? PALETTE.coral : p.damage > 35 ? PALETTE.amber : PALETTE.mint;
  gauge(ctx, 92, 628, 52, p.fuel / 100, fuelColor, "FUEL", `${Math.round(p.fuel)}%`);
  gauge(ctx, 222, 628, 52, p.damage / 100, dmgColor, "DAMAGE", `${Math.round(p.damage)}%`);

  // Throttle quadrant.
  const x = VIEW.width - 196;
  panel(ctx, x, 560, 170, 134);
  label(ctx, "THROTTLE  W/S", x + 85, 588, 13, PALETTE.amber, "center");
  const barY = 606;
  ctx.fillStyle = "rgba(160,210,235,0.25)";
  roundRect(ctx, x + 18, barY, 134, 16, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x + 18, 0, x + 152, 0);
  grad.addColorStop(0, "#5ef2b8"); grad.addColorStop(0.7, "#ffc857"); grad.addColorStop(1, "#ff6b5e");
  ctx.fillStyle = grad;
  roundRect(ctx, x + 18, barY, 134 * clamp(p.throttle, 0, 1), 16, 8); ctx.fill();
  label(ctx, `${Math.round(p.throttle * 100)}%${p.boosting ? "  BURNER" : ""}`,
    x + 85, 650, 19, p.boosting ? PALETTE.coral : "#ffffff", "center");
  label(ctx, `V/S ${p.verticalSpeed >= 0 ? "+" : ""}${Math.round(p.verticalSpeed * 196)} ft/min`,
    x + 85, 676, 14, PALETTE.hud, "center", 600);
}

function drawScoreBlock(ctx, state) {
  panel(ctx, VIEW.width - 224, 106, 198, 76);
  label(ctx, "SCORE", VIEW.width - 206, 132, 13, PALETTE.amber);
  label(ctx, String(state.score).padStart(6, "0"), VIEW.width - 206, 162, 27, "#ffffff");
  if (state.combo > 1) {
    label(ctx, `COMBO ×${state.combo}`, VIEW.width - 44, 132, 16, PALETTE.mint, "right");
  }
}

export function gunsightPos(state) {
  return {
    x: VIEW.cx + state.plane.roll * 120,
    y: 332 - state.plane.pitch * 46,
  };
}

function drawGunsight(ctx, state, time) {
  const { x, y } = gunsightPos(state);
  ctx.strokeStyle = "rgba(120, 255, 190, 0.92)";
  ctx.lineWidth = 2.2;
  ctx.shadowColor = "rgba(90,255,180,0.8)";
  ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.stroke();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 34, y + dy * 34);
    ctx.lineTo(x + dx * 48, y + dy * 48);
    ctx.stroke();
  }
  ctx.fillStyle = "#baffd9";
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  // Flight-path marker: where the jet is actually going.
  const fx = VIEW.cx + state.plane.roll * 70;
  const fy = 386 - state.plane.pitch * 74;
  ctx.strokeStyle = "rgba(255, 220, 130, 0.95)";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(fx, fy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 26, fy); ctx.lineTo(fx - 13, fy);
  ctx.moveTo(fx + 13, fy); ctx.lineTo(fx + 26, fy);
  ctx.moveTo(fx, fy - 22); ctx.lineTo(fx, fy - 13);
  ctx.stroke();
  void time;
}

function drawWarnings(ctx, state, time) {
  const p = state.plane;
  const warnings = [];
  if (p.fuel <= 0) warnings.push("FLAMEOUT — GLIDE!");
  else if (p.fuel < 22) warnings.push("LOW FUEL");
  if (p.damage > 72) warnings.push("AIRFRAME CRITICAL");
  if (p.alt < 42 && p.verticalSpeed < -4) warnings.push("PULL UP");
  if (p.speed < 118 && p.alt > 30) warnings.push("STALL");
  warnings.forEach((text, i) => {
    if (Math.sin(time * 8) < -0.55) return;
    const w = 300;
    ctx.fillStyle = "rgba(120, 18, 12, 0.82)";
    roundRect(ctx, VIEW.cx - w / 2, 112 + i * 42, w, 36, 9); ctx.fill();
    ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 1.6; ctx.stroke();
    label(ctx, `⚠ ${text}`, VIEW.cx, 137 + i * 42, 19, "#ffe2dc", "center");
  });
}

function drawMessage(ctx, text) {
  ctx.font = "800 34px Arial";
  const w = ctx.measureText(text).width + 56;
  ctx.fillStyle = "rgba(6,24,44,0.72)";
  roundRect(ctx, VIEW.cx - w / 2, 196, w, 56, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 1.8; ctx.stroke();
  label(ctx, text, VIEW.cx, 234, 34, "#ffe9b0", "center", 800);
}
