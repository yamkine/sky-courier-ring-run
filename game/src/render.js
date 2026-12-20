// Chase and cockpit rendering: a small hand-rolled 3D projection over
// patchwork fields, a river, a town, pine ridges and snow peaks.
import { RUNWAY, riverCenterX, groundHeight } from "./world.js";

const W = 1280, H = 720;

function projector(f, camera) {
  const back = camera === "cockpit" ? 2 : 42;
  const up = camera === "cockpit" ? 4 : 15;
  const cx = f.x - Math.sin(f.heading) * back;
  const cz = f.z - Math.cos(f.heading) * back;
  const cy = f.y + up - Math.sin(f.pitch) * back * 0.4;
  const sinH = Math.sin(f.heading), cosH = Math.cos(f.heading);
  const focal = 760;
  const horizon = H * 0.46 + Math.sin(f.pitch) * 260;
  const cosR = Math.cos(-f.roll * 0.72), sinR = Math.sin(-f.roll * 0.72);
  return (x, y, z) => {
    const dx = x - cx, dz = z - cz, dy = y - cy;
    const rx = dx * cosH - dz * sinH;
    const rz = dx * sinH + dz * cosH;
    if (rz < 8) return null;
    let sx = W / 2 + (rx / rz) * focal;
    let sy = horizon - (dy / rz) * focal;
    const ox = sx - W / 2, oy = sy - H / 2;
    sx = W / 2 + ox * cosR - oy * sinR;
    sy = H / 2 + ox * sinR + oy * cosR;
    return { x: sx, y: sy, z: rz, scale: focal / rz };
  };
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, f, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2e6fb8");
  g.addColorStop(0.42, "#79b5dd");
  g.addColorStop(0.62, "#f6cf8e");
  g.addColorStop(0.72, "#e8a56b");
  g.addColorStop(1, "#7d9c5a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Low sun, fixed in the west so turns sweep it across the canopy.
  const sunBearing = -Math.PI / 2.4 - f.heading;
  const sx = W / 2 + Math.tan(sunBearing) * 700;
  if (sx > -160 && sx < W + 160) {
    const glow = ctx.createRadialGradient(sx, 300, 8, sx, 300, 190);
    glow.addColorStop(0, "rgba(255,244,190,.95)");
    glow.addColorStop(0.25, "rgba(255,205,110,.55)");
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 200, 90, 400, 420);
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath(); ctx.arc(sx, 300, 34, 0, Math.PI * 2); ctx.fill();
  }
  void time;
}

function drawGround(ctx, world, f, project) {
  const cells = [];
  for (const field of world.fields) {
    const dist = Math.hypot(field.x - f.x, field.z - f.z);
    if (dist > 4300) continue;
    cells.push({ field, dist });
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const { field } of cells) {
    const hw = field.w / 2, hd = field.d / 2;
    const y = 0;
    poly(ctx, [
      project(field.x - hw, y, field.z - hd), project(field.x + hw, y, field.z - hd),
      project(field.x + hw, y, field.z + hd), project(field.x - hw, y, field.z + hd),
    ], field.color);
  }
  // River ribbon following its meander north, drawn as flat quads so a
  // near bank never balloons into a tube across the windscreen.
  for (let z = Math.floor((f.z - 400) / 220) * 220; z < f.z + 4300; z += 220) {
    const half = 46;
    poly(ctx, [
      project(riverCenterX(z) - half, 2, z), project(riverCenterX(z) + half, 2, z),
      project(riverCenterX(z + 220) + half, 2, z + 220), project(riverCenterX(z + 220) - half, 2, z + 220),
    ], "rgba(64,140,196,.92)");
    poly(ctx, [
      project(riverCenterX(z) - 13, 3, z), project(riverCenterX(z) + 13, 3, z),
      project(riverCenterX(z + 220) + 13, 3, z + 220), project(riverCenterX(z + 220) - 13, 3, z + 220),
    ], "rgba(190,228,250,.5)");
  }
}

function drawRunway(ctx, f, project, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2;
  poly(ctx, [
    project(-hw - 26, 1, -hl - 40), project(hw + 26, 1, -hl - 40),
    project(hw + 26, 1, hl + 40), project(-hw - 26, 1, hl + 40),
  ], "#8a7a52");
  poly(ctx, [
    project(-hw, 3, -hl), project(hw, 3, -hl),
    project(hw, 3, hl), project(-hw, 3, hl),
  ], "#3c4148");
  // Threshold bars, centreline dashes and edge lights.
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    poly(ctx, [
      project(i * 6 - 2, 4, hl - 58), project(i * 6 + 2, 4, hl - 58),
      project(i * 6 + 2, 4, hl - 16), project(i * 6 - 2, 4, hl - 16),
    ], "#f4f6f2");
  }
  for (let z = -hl + 40; z < hl - 70; z += 78) {
    poly(ctx, [
      project(-2.4, 4, z), project(2.4, 4, z),
      project(2.4, 4, z + 38), project(-2.4, 4, z + 38),
    ], "#f8e27a");
  }
  const blink = Math.floor(time * 2) % 2 === 0;
  for (let z = -hl; z <= hl; z += 90) {
    for (const side of [-1, 1]) {
      const p = project(side * (hw + 7), 7, z);
      if (!p) continue;
      ctx.fillStyle = blink ? "#ffe98a" : "#ffb84d";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.2 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  void f;
}

function drawTownAndTrees(ctx, world, f, project) {
  const items = [];
  for (const h of world.houses) {
    const d = Math.hypot(h.x - f.x, h.z - f.z);
    if (d < 3600) items.push({ kind: "house", o: h, d });
  }
  for (const t of world.trees) {
    const d = Math.hypot(t.x - f.x, t.z - f.z);
    if (d < 3000) items.push({ kind: "tree", o: t, d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { kind, o } of items) {
    if (kind === "tree") {
      const base = project(o.x, groundHeight(o.x, o.z), o.z);
      const top = project(o.x, groundHeight(o.x, o.z) + o.h, o.z);
      if (!base || !top) continue;
      const w = Math.max(1.5, o.h * 0.34 * base.scale);
      ctx.fillStyle = o.tone > 0.5 ? "#2e5d33" : "#3c7340";
      ctx.beginPath();
      ctx.moveTo(base.x - w, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + w, base.y);
      ctx.closePath(); ctx.fill();
    } else {
      const hw = o.w / 2, hd = o.d / 2;
      poly(ctx, [
        project(o.x - hw, 0, o.z - hd), project(o.x + hw, 0, o.z - hd),
        project(o.x + hw, o.h, o.z - hd), project(o.x - hw, o.h, o.z - hd),
      ], o.wall);
      poly(ctx, [
        project(o.x - hw - 4, o.h, o.z - hd - 4), project(o.x + hw + 4, o.h, o.z - hd - 4),
        project(o.x, o.h + o.w * 0.34, o.z), project(o.x - hw - 4, o.h, o.z + hd + 4),
      ], o.roof);
      const win = project(o.x, o.h * 0.55, o.z - hd - 1);
      if (win && win.scale > 0.08) {
        ctx.fillStyle = "#ffd977";
        const s = Math.max(1.5, 7 * win.scale);
        ctx.fillRect(win.x - s, win.y - s * 0.7, s * 2, s * 1.4);
      }
    }
  }
}

function drawPeaksAndClouds(ctx, world, f, project) {
  const peaks = world.peaks
    .map((p) => ({ p, d: Math.hypot(p.x - f.x, p.z - f.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { p } of peaks) {
    const left = project(p.x - p.r, 0, p.z);
    const right = project(p.x + p.r, 0, p.z);
    const top = project(p.x, p.h, p.z);
    if (!left || !right || !top) continue;
    poly(ctx, [left, top, right], "#5d7d94");
    const snowL = { x: top.x + (left.x - top.x) * 0.3, y: top.y + (left.y - top.y) * 0.3 };
    const snowR = { x: top.x + (right.x - top.x) * 0.3, y: top.y + (right.y - top.y) * 0.3 };
    poly(ctx, [snowL, top, snowR], "#f2f7fb");
  }
  for (const c of world.clouds) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.z > 5200 || p.z < 420) continue;
    const r = Math.min(150, c.r * p.scale);
    if (r < 4) continue;
    ctx.fillStyle = "rgba(255,255,255,.58)";
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * r * 0.42;
      const oy = Math.sin(c.puff * 9 + i) * r * 0.1;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * (0.55 - Math.abs(i - 2) * 0.09), r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, f, project, time) {
  const rings = f.sortie.rings;
  for (let i = rings.length - 1; i >= 0; i--) {
    const [x, y, z] = rings[i];
    const p = project(x, y, z);
    if (!p) continue;
    const done = i < f.ring;
    const active = i === f.ring;
    const radius = 52 * p.scale;
    if (radius < 3) continue;
    if (active) {
      const beam = project(x, 0, z);
      if (beam) {
        const grad = ctx.createLinearGradient(0, p.y, 0, beam.y);
        grad.addColorStop(0, "rgba(255,214,64,.5)");
        grad.addColorStop(1, "rgba(255,214,64,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - Math.max(3, radius * 0.16), p.y, Math.max(6, radius * 0.32), beam.y - p.y);
      }
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-f.roll * 0.72);
    ctx.lineWidth = Math.max(2, 7 * p.scale);
    ctx.strokeStyle = done ? "rgba(120,220,150,.45)" : active ? "#ffd640" : "rgba(255,170,60,.75)";
    ctx.shadowColor = active ? "#ffcf3f" : "transparent";
    ctx.shadowBlur = active ? 22 + Math.sin(time * 5) * 7 : 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, 2.4 * p.scale);
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.86, radius * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (active && radius > 14) {
      ctx.fillStyle = "#fff7d6";
      ctx.font = `800 ${Math.max(15, Math.min(30, radius * 0.42))}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), p.x, p.y - radius - 10);
    }
  }
}

export function drawAircraft(ctx, f, time) {
  const cx = W / 2;
  const cy = H * 0.66 + Math.sin(f.pitch) * 46 + Math.sin(time * 7) * 1.6;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.86);
  // Shadow-soft wing, tailplane, fuselage and spinning prop disc.
  ctx.fillStyle = "rgba(20,40,60,.18)";
  ctx.beginPath(); ctx.ellipse(0, 96, 210, 20, 0, 0, Math.PI * 2); ctx.fill();
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, "#c93b32");
  wingGrad.addColorStop(0.5, "#f2e3c2");
  wingGrad.addColorStop(1, "#c93b32");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-268, 26); ctx.lineTo(-58, -8); ctx.lineTo(58, -8); ctx.lineTo(268, 26);
  ctx.lineTo(244, 48); ctx.lineTo(54, 24); ctx.lineTo(-54, 24); ctx.lineTo(-244, 48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#263746";
  ctx.fillRect(-268, 24, 34, 12);
  ctx.fillRect(234, 24, 34, 12);
  // Navigation lights: red port, green starboard, white tail strobe.
  ctx.fillStyle = "#ff4444"; ctx.beginPath(); ctx.arc(-258, 30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#39e07a"; ctx.beginPath(); ctx.arc(258, 30, 6, 0, Math.PI * 2); ctx.fill();
  if (Math.floor(time * 1.6) % 2 === 0) {
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, -66, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Tailplane and fin.
  ctx.fillStyle = "#c93b32";
  ctx.beginPath();
  ctx.moveTo(-96, -52); ctx.lineTo(96, -52); ctx.lineTo(78, -34); ctx.lineTo(-78, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a52e28";
  ctx.beginPath();
  ctx.moveTo(-9, -96); ctx.lineTo(13, -96); ctx.lineTo(20, -38); ctx.lineTo(-16, -38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f7d154";
  ctx.font = "900 19px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("★", 1, -58);
  // Fuselage tapering to the tail, cream cheatline, mail sacks in the back.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#8f2b24");
  body.addColorStop(0.5, "#e8ddc4");
  body.addColorStop(1, "#8f2b24");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-44, 66);
  ctx.quadraticCurveTo(-40, -6, -15, -52);
  ctx.lineTo(15, -52);
  ctx.quadraticCurveTo(40, -6, 44, 66);
  ctx.quadraticCurveTo(0, 86, -44, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2b4a63";
  ctx.beginPath(); ctx.ellipse(0, 4, 27, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(180,225,250,.85)";
  ctx.beginPath(); ctx.ellipse(-8, -8, 13, 24, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#31465a";
  ctx.beginPath(); ctx.arc(0, 18, 13, 0, Math.PI * 2); ctx.fill(); // pilot helmet
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(-13, 8, 26, 6); // goggle strap
  // Gear legs when down.
  if (f.gear) {
    ctx.strokeStyle = "#222b33"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-30, 58); ctx.lineTo(-58, 104); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, 58); ctx.lineTo(58, 104); ctx.stroke();
    ctx.fillStyle = "#151a1f";
    ctx.beginPath(); ctx.ellipse(-62, 112, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(62, 112, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Propeller blur at the nose (bottom of the chase view).
  ctx.fillStyle = "rgba(30,38,46,.28)";
  ctx.beginPath(); ctx.ellipse(0, 82, 92, 17, Math.sin(time * 40) * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#263746";
  ctx.beginPath(); ctx.ellipse(0, 80, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawCockpitFrame(ctx, f) {
  // Canopy pillars and a lit instrument coaming; gauges live in hud.js.
  ctx.fillStyle = "#1d2a36";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H - 176); ctx.quadraticCurveTo(W / 2, H - 238, W, H - 176);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#31465a";
  ctx.fillRect(0, H - 182, W, 10);
  ctx.save();
  ctx.translate(W / 2, H - 92);
  ctx.rotate(-f.roll * 0.25);
  ctx.fillStyle = "#c93b32";
  ctx.beginPath(); ctx.ellipse(0, 58, 118, 40, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(20,32,44,.9)";
  ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(36, H); ctx.quadraticCurveTo(120, 300, 330, 42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 36, H); ctx.quadraticCurveTo(W - 120, 300, W - 330, 42); ctx.stroke();
}

export function drawScene(ctx, world, f, camera, time) {
  drawSky(ctx, f, time);
  const project = projector(f, camera);
  drawPeaksAndClouds(ctx, world, f, project);
  drawGround(ctx, world, f, project);
  drawRunway(ctx, f, project, time);
  drawTownAndTrees(ctx, world, f, project);
  drawRings(ctx, f, project, time);
  if (camera === "cockpit") drawCockpitFrame(ctx, f);
  else drawAircraft(ctx, f, time);
}
