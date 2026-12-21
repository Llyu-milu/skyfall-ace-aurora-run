// Aircraft rendering: the player's chase-view jet with lit cockpit
// instruments and afterburner, plus the rival drones of Intercept mode.

import { VIEW, clamp } from "./config.js";

// Screen position of the player's jet: centred, low in frame, banking
// and pitching with the controls.
export function playerScreenPos(state) {
  return {
    x: VIEW.cx + state.plane.roll * 46,
    y: 512 - state.plane.pitch * 34 + Math.sin(state.time * 2.1) * 3,
  };
}

export function drawPlayerAircraft(ctx, state, time) {
  const { x, y } = playerScreenPos(state);
  const roll = state.plane.roll * 0.62;
  const throttle = state.plane.throttle;
  const boosting = state.plane.boosting && state.plane.fuel > 0;

  // Ground shadow, shrinking with altitude.
  const shadowScale = clamp(1.5 - state.plane.alt / 320, 0.35, 1.4);
  ctx.save();
  ctx.fillStyle = `rgba(10, 40, 20, ${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(x - state.plane.roll * 30, 688, 120 * shadowScale, 15 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.scale(1, 1 - Math.abs(state.plane.pitch) * 0.06);

  // Afterburner flames (behind the airframe).
  const flameLen = (boosting ? 118 : 34 + throttle * 46) * (0.9 + Math.sin(time * 47) * 0.12);
  for (const fx of [-21, 21]) {
    const grad = ctx.createLinearGradient(0, 44, 0, 44 + flameLen);
    grad.addColorStop(0, "rgba(255,255,240,0.98)");
    grad.addColorStop(0.25, boosting ? "rgba(140,220,255,0.9)" : "rgba(255,205,110,0.92)");
    grad.addColorStop(0.65, boosting ? "rgba(70,140,255,0.55)" : "rgba(255,120,60,0.55)");
    grad.addColorStop(1, "rgba(255,80,40,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - 11, 42);
    ctx.quadraticCurveTo(fx, 44 + flameLen, fx + 11, 42);
    ctx.closePath(); ctx.fill();
  }

  // Main wings, swept, with coral tips and navigation lights.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, "#274b73");
  wing.addColorStop(0.5, "#4d7fb5");
  wing.addColorStop(1, "#274b73");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-218, 44); ctx.lineTo(-226, 62); ctx.lineTo(-196, 66);
  ctx.lineTo(-44, 40);
  ctx.lineTo(44, 40);
  ctx.lineTo(196, 66); ctx.lineTo(226, 62); ctx.lineTo(218, 44);
  ctx.lineTo(34, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(10,30,55,0.55)";
  ctx.lineWidth = 2; ctx.stroke();
  // Wing panel lines and coral tip bands.
  ctx.strokeStyle = "rgba(16,44,76,0.5)";
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 70, 8); ctx.lineTo(s * 150, 46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 110, 16); ctx.lineTo(s * 186, 52); ctx.stroke();
    ctx.fillStyle = "#ff6b5e";
    ctx.beginPath();
    ctx.moveTo(s * 196, 40); ctx.lineTo(s * 218, 44); ctx.lineTo(s * 226, 62); ctx.lineTo(s * 196, 66);
    ctx.closePath(); ctx.fill();
    // Underwing stores.
    ctx.fillStyle = "#d7e3ee";
    ctx.beginPath(); ctx.ellipse(s * 128, 52, 30, 8, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff6b5e";
    ctx.beginPath(); ctx.moveTo(s * 156, 47); ctx.lineTo(s * 170, 53); ctx.lineTo(s * 156, 59); ctx.closePath(); ctx.fill();
  }
  // Nav lights: red left, green right, strobing white tail.
  const strobe = (time % 1.1) < 0.07;
  for (const [lx, ly, color] of [[-222, 56, "#ff4d4d"], [222, 56, "#3dff8e"]]) {
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Tailplanes.
  ctx.fillStyle = "#35608f";
  ctx.beginPath();
  ctx.moveTo(-20, 34); ctx.lineTo(-104, 66); ctx.lineTo(-108, 78); ctx.lineTo(-24, 58);
  ctx.lineTo(24, 58); ctx.lineTo(108, 78); ctx.lineTo(104, 66); ctx.lineTo(20, 34);
  ctx.closePath(); ctx.fill();

  // Fuselage: tapered body from nose (top) to twin exhausts.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#2c5484");
  body.addColorStop(0.32, "#7fa8cc");
  body.addColorStop(0.5, "#c7dcee");
  body.addColorStop(0.68, "#7fa8cc");
  body.addColorStop(1, "#2c5484");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -84, 38, -30);
  ctx.quadraticCurveTo(46, 22, 40, 52);
  ctx.lineTo(-40, 52);
  ctx.quadraticCurveTo(-46, 22, -38, -30);
  ctx.quadraticCurveTo(-30, -84, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(10,30,55,0.5)"; ctx.lineWidth = 2; ctx.stroke();

  // Coral spine stripe.
  ctx.fillStyle = "#ff6b5e";
  ctx.beginPath();
  ctx.moveTo(-6, -104); ctx.lineTo(6, -104); ctx.lineTo(10, 30); ctx.lineTo(-10, 30);
  ctx.closePath(); ctx.fill();

  // Vertical fin with the squadron flash.
  ctx.fillStyle = "#1f4066";
  ctx.beginPath();
  ctx.moveTo(-5, 6); ctx.lineTo(0, -52); ctx.lineTo(7, 6); ctx.lineTo(16, 44); ctx.lineTo(-16, 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffc857";
  ctx.beginPath();
  ctx.moveTo(0, -44); ctx.lineTo(5, -8); ctx.lineTo(-1, -8); ctx.lineTo(3, 16); ctx.lineTo(-6, -16); ctx.lineTo(-1, -16);
  ctx.closePath(); ctx.fill();

  // Canopy: tinted glass, pilot silhouette, lit instrument coaming.
  const canopy = ctx.createLinearGradient(0, -104, 0, -38);
  canopy.addColorStop(0, "#bfe6ff");
  canopy.addColorStop(0.45, "#3d7ab5");
  canopy.addColorStop(1, "#173d63");
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -106);
  ctx.quadraticCurveTo(24, -88, 25, -58);
  ctx.quadraticCurveTo(24, -40, 0, -36);
  ctx.quadraticCurveTo(-24, -40, -25, -58);
  ctx.quadraticCurveTo(-24, -88, 0, -106);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(8,26,48,0.8)"; ctx.lineWidth = 2.4; ctx.stroke();
  // Pilot helmet.
  ctx.fillStyle = "#f2f6fa";
  ctx.beginPath(); ctx.arc(0, -66, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff6b5e";
  ctx.fillRect(-11, -70, 22, 4.5);
  ctx.fillStyle = "#173d63";
  ctx.beginPath(); ctx.ellipse(0, -63, 8.5, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Glass highlight.
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath(); ctx.ellipse(-9, -88, 5, 15, 0.35, 0, Math.PI * 2); ctx.fill();

  // Lit instrument panel glimpsed ahead of the canopy: three glowing dials.
  ctx.fillStyle = "#0d2438";
  ctx.beginPath(); ctx.ellipse(0, -30, 21, 8, 0, 0, Math.PI * 2); ctx.fill();
  const dials = [["#5ef2b8", -12], ["#ffc857", 0], ["#7fd4ff", 12]];
  for (const [color, dx] of dials) {
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(dx, -30, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Twin exhaust nozzles with hot cores.
  for (const fx of [-21, 21]) {
    ctx.fillStyle = "#1a2c42";
    ctx.beginPath(); ctx.ellipse(fx, 50, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = boosting ? "#bfe9ff" : "#ffb35e";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.ellipse(fx, 50, 7.5, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (strobe) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.shadowColor = "#fff"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 56, 4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// A rival drone seen from behind-above, scaled by depth.
export function drawDrone(ctx, x, y, scale, time, seed = 0) {
  const s = clamp(scale, 0.12, 2.4);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 3 + seed) * 4 * s);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(time * 1.7 + seed) * 0.16);
  // Wings.
  ctx.fillStyle = "#5a4a68";
  ctx.beginPath();
  ctx.moveTo(-8, -2); ctx.lineTo(-64, 16); ctx.lineTo(-66, 24); ctx.lineTo(-10, 14);
  ctx.lineTo(10, 14); ctx.lineTo(66, 24); ctx.lineTo(64, 16); ctx.lineTo(8, -2);
  ctx.closePath(); ctx.fill();
  // Body.
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, "#463a55"); body.addColorStop(0.5, "#8d7ba3"); body.addColorStop(1, "#463a55");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.quadraticCurveTo(14, -16, 13, 8);
  ctx.lineTo(9, 20); ctx.lineTo(-9, 20); ctx.lineTo(-13, 8);
  ctx.quadraticCurveTo(-14, -16, 0, -38);
  ctx.closePath(); ctx.fill();
  // Sensor eye.
  ctx.fillStyle = "#ff4d6d";
  ctx.shadowColor = "#ff4d6d"; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(0, -18, 5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // Exhaust glow.
  ctx.fillStyle = "rgba(255,150,80,0.9)";
  ctx.beginPath(); ctx.ellipse(0, 22, 6, 9 + Math.sin(time * 31 + seed) * 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
