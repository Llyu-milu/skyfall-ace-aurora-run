// Pseudo-3D scenery: sky, sun, clouds, mountain ranges, perspective
// terrain with fields, a river, towns, the runway and the target rings.

import { VIEW, clamp, hash01, lerp } from "./config.js";

export function horizonY(state) {
  return VIEW.horizon + state.plane.pitch * 46 + (state.plane.alt - 170) * 0.05;
}

// Project a world point (lateral metres, altitude metres, course distance)
// into screen space. Returns null when it is behind the camera.
export function project(state, worldX, worldAlt, courseDist) {
  const ahead = courseDist - state.plane.distance;
  if (ahead < 4) return null;
  const scale = 760 / (ahead + 70); // pixels per metre at that depth
  return {
    x: VIEW.cx + (worldX - state.plane.x) * scale * 1.6 - state.plane.roll * ahead * 0.012,
    y: horizonY(state) + (state.plane.alt - worldAlt) * scale * 1.22,
    scale,
    ahead,
  };
}

function groundY(state, ahead) {
  const lift = 0.5 + state.plane.alt / 240;
  return horizonY(state) + (30500 / (ahead + 85)) * lift;
}

export function drawSky(ctx, state, time) {
  const hz = horizonY(state);
  const grad = ctx.createLinearGradient(0, 0, 0, hz + 60);
  grad.addColorStop(0, "#2b6cb8");
  grad.addColorStop(0.45, "#5ea9e6");
  grad.addColorStop(0.8, "#a8d8f2");
  grad.addColorStop(1, "#f6d9a8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, hz + 60);

  // Sun with a warm halo, drifting slowly against heading.
  const sunX = 1010 - ((state.plane.heading - 90) * 2.2);
  const sunY = 118;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255, 244, 200, 0.95)");
  halo.addColorStop(0.25, "rgba(255, 220, 150, 0.45)");
  halo.addColorStop(1, "rgba(255, 220, 150, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  drawClouds(ctx, state, time);
  drawMountainRange(ctx, state, hz, 0.35, "#7fa8cf", 92, 11);
  drawMountainRange(ctx, state, hz, 0.7, "#4d7cae", 132, 29);
  drawMountainRange(ctx, state, hz, 1.15, "#33587f", 168, 47);
}

function drawClouds(ctx, state, time) {
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const speed = 6 + hash01(i * 7 + 1) * 10;
    const baseX = hash01(i * 13 + 2) * 1500 - 110;
    const x = ((baseX - state.plane.distance * (0.05 + hash01(i) * 0.05) - time * speed) % 1500 + 1500) % 1500 - 110;
    const y = 42 + hash01(i * 17 + 3) * 190;
    const s = 0.55 + hash01(i * 19 + 4) * 1.15;
    ctx.fillStyle = `rgba(255,255,255,${0.5 + hash01(i * 23) * 0.4})`;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 24], [-14, -10, 20]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMountainRange(ctx, state, hz, parallax, color, height, seed) {
  const offset = (state.plane.distance * 0.02 * parallax + state.plane.heading * 3 * parallax) % 320;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, hz + 4);
  for (let x = -40; x <= VIEW.width + 320; x += 80) {
    const idx = Math.floor((x + offset) / 80);
    const peak = hz - height * (0.45 + hash01(idx * 31 + seed) * 0.75);
    ctx.lineTo(x - offset + 40, peak);
    ctx.lineTo(x - offset + 80, hz - height * 0.22 * hash01(idx * 37 + seed));
  }
  ctx.lineTo(VIEW.width + 40, hz + 4);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the nearest range.
  if (parallax > 1) {
    ctx.fillStyle = "rgba(245,250,255,0.9)";
    for (let x = -40; x <= VIEW.width + 320; x += 80) {
      const idx = Math.floor((x + offset) / 80);
      const peakY = hz - height * (0.45 + hash01(idx * 31 + seed) * 0.75);
      if (peakY < hz - height * 0.82) {
        const px = x - offset + 40;
        ctx.beginPath();
        ctx.moveTo(px - 17, peakY + 24);
        ctx.lineTo(px, peakY);
        ctx.lineTo(px + 17, peakY + 24);
        ctx.lineTo(px + 6, peakY + 17);
        ctx.lineTo(px, peakY + 23);
        ctx.lineTo(px - 7, peakY + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

const FIELD_COLORS = ["#5d9c4e", "#6fae57", "#87b95c", "#a9bd63", "#c9b96a", "#4e8f57", "#79a854"];

export function drawTerrain(ctx, state) {
  const hz = horizonY(state);
  // Base fill under everything so no sky leaks between strips.
  ctx.fillStyle = "#5d9c4e";
  ctx.fillRect(0, hz, VIEW.width, VIEW.height - hz);

  const SEG = 75;
  const segments = 30;
  const baseSeg = Math.floor(state.plane.distance / SEG);
  const frac = state.plane.distance - baseSeg * SEG;

  for (let i = segments; i >= 0; i--) {
    const segIndex = baseSeg + i;
    const aheadNear = i * SEG - frac;
    const aheadFar = aheadNear + SEG;
    const yNear = groundY(state, Math.max(aheadNear, 0));
    const yFar = groundY(state, aheadFar);
    if (yFar > VIEW.height + 40) continue;
    const scaleNear = 760 / (Math.max(aheadNear, 0) + 70);
    const scaleFar = 760 / (aheadFar + 70);
    const riverX = Math.sin((segIndex * SEG) / 950) * 135 - 30;

    for (let col = -6; col <= 6; col++) {
      const wx0 = col * 60;
      const wx1 = wx0 + 60;
      const xNear0 = VIEW.cx + (wx0 - state.plane.x) * scaleNear * 1.6;
      const xNear1 = VIEW.cx + (wx1 - state.plane.x) * scaleNear * 1.6;
      const xFar0 = VIEW.cx + (wx0 - state.plane.x) * scaleFar * 1.6;
      const xFar1 = VIEW.cx + (wx1 - state.plane.x) * scaleFar * 1.6;
      if (xNear1 < -80 || xNear0 > VIEW.width + 80) continue;
      const pick = Math.floor(hash01(segIndex * 131 + col * 17) * FIELD_COLORS.length);
      ctx.fillStyle = FIELD_COLORS[pick];
      ctx.beginPath();
      ctx.moveTo(xFar0, yFar); ctx.lineTo(xFar1, yFar);
      ctx.lineTo(xNear1, yNear); ctx.lineTo(xNear0, yNear);
      ctx.closePath(); ctx.fill();

      // The river winds through whichever column it crosses.
      if (riverX >= wx0 && riverX < wx1) {
        const rxNear = VIEW.cx + (riverX - state.plane.x) * scaleNear * 1.6;
        const rxFar = VIEW.cx + (riverX - state.plane.x) * scaleFar * 1.6;
        const wNear = 15 * scaleNear * 1.6;
        const wFar = 15 * scaleFar * 1.6;
        ctx.fillStyle = "#3f8fd2";
        ctx.beginPath();
        ctx.moveTo(rxFar - wFar, yFar); ctx.lineTo(rxFar + wFar, yFar);
        ctx.lineTo(rxNear + wNear, yNear); ctx.lineTo(rxNear - wNear, yNear);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(190,230,255,0.55)";
        ctx.beginPath();
        ctx.moveTo(rxFar - wFar * 0.3, yFar); ctx.lineTo(rxFar + wFar * 0.1, yFar);
        ctx.lineTo(rxNear + wNear * 0.1, yNear); ctx.lineTo(rxNear - wNear * 0.3, yNear);
        ctx.closePath(); ctx.fill();
      }
    }

    drawTown(ctx, state, segIndex, aheadNear, yNear);
    drawTreeLine(ctx, state, segIndex, aheadNear, yNear);
  }
}

function drawTown(ctx, state, segIndex, ahead, yBase) {
  if (hash01(segIndex * 57 + 5) > 0.16 || ahead < 60 || ahead > 1500) return;
  const townX = (hash01(segIndex * 61 + 6) - 0.5) * 340;
  const scale = 760 / (ahead + 70);
  const cx = VIEW.cx + (townX - state.plane.x) * scale * 1.6;
  if (cx < -160 || cx > VIEW.width + 160) return;
  for (let b = 0; b < 9; b++) {
    const bx = cx + (hash01(segIndex * 71 + b) - 0.5) * 150 * scale;
    const bw = (10 + hash01(segIndex * 73 + b) * 16) * scale;
    const bh = (14 + hash01(segIndex * 79 + b) * 42) * scale;
    ctx.fillStyle = ["#cbb79a", "#b7a58c", "#d8c6a8", "#a89a86"][b % 4];
    ctx.fillRect(bx - bw / 2, yBase - bh, bw, bh);
    ctx.fillStyle = "#8a4f3d";
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2 - 2, yBase - bh);
    ctx.lineTo(bx, yBase - bh - bw * 0.42);
    ctx.lineTo(bx + bw / 2 + 2, yBase - bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255, 226, 150, 0.9)";
    const rows = Math.max(1, Math.floor(bh / (9 * scale)));
    for (let r = 0; r < rows; r++) {
      if (hash01(segIndex * 83 + b * 7 + r) > 0.45) {
        ctx.fillRect(bx - bw * 0.28, yBase - bh + 4 * scale + r * 9 * scale, 3.4 * scale, 4.4 * scale);
      }
    }
  }
}

function drawTreeLine(ctx, state, segIndex, ahead, yBase) {
  if (ahead < 40 || ahead > 1300) return;
  const scale = 760 / (ahead + 70);
  for (let t = 0; t < 7; t++) {
    if (hash01(segIndex * 97 + t * 3) > 0.55) continue;
    const wx = (hash01(segIndex * 101 + t) - 0.5) * 560;
    const x = VIEW.cx + (wx - state.plane.x) * scale * 1.6;
    if (x < -30 || x > VIEW.width + 30) continue;
    const h = (16 + hash01(segIndex * 103 + t) * 18) * scale;
    ctx.fillStyle = "#2f6b3a";
    ctx.beginPath();
    ctx.moveTo(x - h * 0.34, yBase);
    ctx.lineTo(x, yBase - h);
    ctx.lineTo(x + h * 0.34, yBase);
    ctx.closePath(); ctx.fill();
  }
}

// The runway: asphalt strip on the centreline with markings, edge lights
// and approach lights, drawn whenever it is within sight.
export function drawRunway(ctx, state) {
  if (state.runwayAt == null) return;
  const near = state.runwayAt;
  const far = state.runwayAt + 720;
  const pNearL = project(state, -24, 0, near);
  const pNearR = project(state, 24, 0, near);
  const pFarL = project(state, -24, 0, far);
  const pFarR = project(state, 24, 0, far);
  if (!pFarL || !pFarR) return;
  const nL = pNearL || { x: VIEW.cx - 700, y: VIEW.height + 60 };
  const nR = pNearR || { x: VIEW.cx + 700, y: VIEW.height + 60 };

  ctx.fillStyle = "#3c4148";
  ctx.beginPath();
  ctx.moveTo(pFarL.x, pFarL.y); ctx.lineTo(pFarR.x, pFarR.y);
  ctx.lineTo(nR.x, nR.y); ctx.lineTo(nL.x, nL.y);
  ctx.closePath(); ctx.fill();

  // Threshold piano keys.
  ctx.fillStyle = "#f4f6f8";
  for (let i = 0; i < 6; i++) {
    const wx = -19 + i * 7.6;
    const a = project(state, wx, 0, near + 6);
    const b = project(state, wx + 3.4, 0, near + 6);
    const c = project(state, wx + 3.4, 0, near + 46);
    const d = project(state, wx, 0, near + 46);
    if (a && b && c && d) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Centreline dashes.
  for (let d = 70; d < 700; d += 62) {
    const a = project(state, -1.1, 0, near + d);
    const b = project(state, 1.1, 0, near + d);
    const c = project(state, 1.1, 0, near + d + 34);
    const e = project(state, -1.1, 0, near + d + 34);
    if (a && b && c && e) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(e.x, e.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Edge and approach lights.
  for (let d = -260; d <= 720; d += 60) {
    for (const wx of d < 0 ? [0] : [-26, 26]) {
      const p = project(state, wx, 1.5, near + d);
      if (!p) continue;
      const r = clamp(3.2 * p.scale, 1.2, 7);
      ctx.fillStyle = d < 0 ? "#ffe9a8" : "#bfe9ff";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,240,190,0.35)";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Runway designator when close enough to read.
  const label = project(state, 0, 0, near + 95);
  if (label && label.ahead < 900) {
    ctx.fillStyle = "rgba(244,246,248,0.92)";
    ctx.font = `700 ${clamp(30 * label.scale, 10, 64)}px Arial`;
    ctx.textAlign = "center";
    ctx.fillText("09", label.x, label.y);
  }
}

// A glowing target ring the pilot must thread.
export function drawRing(ctx, state, ring, time, isNext) {
  const p = project(state, ring.x, ring.alt, ring.dist);
  if (!p || p.ahead > 2600) return;
  const r = ring.radius * p.scale * 1.35;
  if (r < 3) return;
  const pulse = isNext ? 1 + Math.sin(time * 5) * 0.045 : 1;
  const color = ring.passed ? "#5ef2b8" : ring.missed ? "#8b98a8" : isNext ? "#ffc857" : "#ff8a5e";

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.94);
  ctx.shadowColor = color;
  ctx.shadowBlur = isNext ? 26 : 12;
  ctx.strokeStyle = color;
  ctx.lineWidth = clamp(r * 0.11, 2, 15);
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = clamp(r * 0.035, 1, 5);
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  // Chevrons pointing through the ring.
  if (isNext && r > 26) {
    ctx.fillStyle = color;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 1.22, -r * 0.2);
      ctx.lineTo(s * r * 1.48, 0);
      ctx.lineTo(s * r * 1.22, r * 0.2);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  if (isNext && p.ahead > 60) {
    ctx.fillStyle = "rgba(8,28,48,0.72)";
    const label = `RING ${ring.index + 1} · ${Math.round(p.ahead)} m`;
    ctx.font = "700 17px Arial";
    const w = ctx.measureText(label).width + 22;
    ctx.beginPath();
    ctx.roundRect?.(p.x - w / 2, p.y - r - 42, w, 27, 8);
    ctx.fill();
    ctx.fillStyle = "#ffe9b0";
    ctx.textAlign = "center";
    ctx.fillText(label, p.x, p.y - r - 23);
  }
}

export function drawSpeedLines(ctx, state, time) {
  const intensity = clamp((state.plane.speed - 300) / 160, 0, 1);
  if (intensity <= 0) return;
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * intensity})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const angle = hash01(i * 41 + Math.floor(time * 9)) * Math.PI * 2;
    const r0 = 330 + hash01(i * 43) * 260;
    const len = 40 + intensity * 90;
    const x = VIEW.cx + Math.cos(angle) * r0;
    const y = 360 + Math.sin(angle) * r0 * 0.62;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len * 0.62);
    ctx.stroke();
  }
}

export { lerp };
