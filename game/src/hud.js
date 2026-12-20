// Instruments and screens: big ALT / SPD / HDG readouts, compass tape,
// attitude ball, fuel and hull bars, minimap, title and debrief cards.
import { instruments, nextTarget, DEG } from "./flight.js";
import { SORTIES } from "./world.js";

const W = 1280, H = 720;

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(7,24,40,${alpha})`;
  ctx.strokeStyle = "rgba(160,215,250,.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, warn = false) {
  panel(ctx, x, y, 178, 84);
  ctx.textAlign = "left";
  ctx.fillStyle = "#9fd4f2";
  ctx.font = "700 17px Trebuchet MS, sans-serif";
  ctx.fillText(label, x + 14, y + 26);
  ctx.fillStyle = warn ? "#ff7a5c" : "#ffffff";
  ctx.font = "900 42px Trebuchet MS, sans-serif";
  ctx.fillText(value, x + 12, y + 70);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = "#cfeaff";
  ctx.font = "700 17px Trebuchet MS, sans-serif";
  ctx.fillText(unit, x + 18 + w, y + 70);
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.textAlign = "left";
  ctx.fillStyle = "#dff2ff";
  ctx.font = "700 15px Trebuchet MS, sans-serif";
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, 13, 6); ctx.fill();
}

function compass(ctx, headingDeg) {
  const x = W / 2 - 230, y = 16, w = 460;
  panel(ctx, x, y, w, 54, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, 54, 12); ctx.clip();
  ctx.textAlign = "center";
  const firstTick = Math.floor((headingDeg - 70) / 10) * 10;
  for (let tick = firstTick; tick <= headingDeg + 70; tick += 10) {
    const heading = ((tick % 360) + 360) % 360;
    const px = W / 2 + (tick - headingDeg) * 3.1;
    const major = heading % 30 === 0;
    ctx.strokeStyle = "#dff2ff";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + (major ? 46 : 41)); ctx.stroke();
    if (major) {
      const name = { 0: "N", 90: "E", 180: "S", 270: "W" }[heading] || String(heading / 10).padStart(2, "0");
      ctx.fillStyle = name.length === 1 ? "#ffd640" : "#ffffff";
      ctx.font = "900 19px Trebuchet MS, sans-serif";
      ctx.fillText(name, px, y + 27);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ffd640";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y + 54); ctx.lineTo(W / 2 + 9, y + 54); ctx.lineTo(W / 2, y + 68);
  ctx.closePath(); ctx.fill();
}

function attitude(ctx, f) {
  const cx = 112, cy = H - 118, r = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-f.roll);
  ctx.translate(0, Math.sin(f.pitch) * 90);
  ctx.fillStyle = "#4d94c9"; ctx.fillRect(-r - 30, -r - 90, (r + 30) * 2, r + 90);
  ctx.fillStyle = "#8a6b42"; ctx.fillRect(-r - 30, 0, (r + 30) * 2, r + 90);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(180,225,250,.8)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffd640"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 14, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 42, cy);
  ctx.stroke();
}

function minimap(ctx, f) {
  const x = W - 196, y = H - 216, w = 172, h = 172;
  panel(ctx, x, y, w, h, 0.58);
  const mapX = (wx) => x + w / 2 + wx / 34;
  const mapY = (wz) => y + h - 18 - (wz + 700) / 34;
  ctx.strokeStyle = "rgba(110,180,230,.8)"; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let z = -600; z <= 4600; z += 300) {
    const px = mapX(Math.sin(z / 1150) * 620), py = mapY(z);
    if (z === -600) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = "#f8e27a";
  ctx.fillRect(mapX(0) - 3, mapY(450), 6, mapY(-450) - mapY(450));
  f.sortie.rings.forEach((ring, i) => {
    ctx.strokeStyle = i < f.ring ? "#63d68a" : i === f.ring ? "#ffd640" : "rgba(255,170,60,.7)";
    ctx.lineWidth = i === f.ring ? 3.4 : 2;
    ctx.beginPath(); ctx.arc(mapX(ring[0]), mapY(ring[2]), 7, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.save();
  ctx.translate(mapX(f.x), mapY(f.z));
  ctx.rotate(f.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#dff2ff";
  ctx.font = "700 13px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("VALLEY MAP", x + 12, y + 20);
}

function targetGuide(ctx, f) {
  const target = nextTarget(f);
  const dx = target.x - f.x, dz = target.z - f.z;
  const dist = Math.hypot(dx, dz, target.y - f.y);
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - f.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const x = W / 2, y = 118;
  panel(ctx, x - 150, y - 34, 300, 62, 0.55);
  ctx.save();
  ctx.translate(x - 104, y - 3);
  ctx.rotate(rel);
  ctx.fillStyle = "#ffd640";
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 23px Trebuchet MS, sans-serif";
  ctx.fillText(`${target.label} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + " km" : Math.round(dist) + " m"}`, x - 78, y + 6);
}

export function drawHud(ctx, f) {
  const ins = instruments(f);
  compass(ctx, ins.headingDeg);
  readout(ctx, 18, 16, "ALTITUDE", String(ins.altitudeFt), "ft");
  readout(ctx, 18, 112, "AIRSPEED", String(ins.speedKt), "kt", f.stall);
  readout(ctx, W - 196, 16, "HEADING", String(ins.headingDeg).padStart(3, "0") + "°", "");
  panel(ctx, W - 196, 112, 178, 84);
  ctx.textAlign = "left";
  ctx.fillStyle = "#9fd4f2"; ctx.font = "700 17px Trebuchet MS, sans-serif";
  ctx.fillText("SCORE", W - 182, 138);
  ctx.fillStyle = "#ffd640"; ctx.font = "900 38px Trebuchet MS, sans-serif";
  ctx.fillText(String(f.score), W - 184, 182);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "right";
  const mins = Math.floor(f.time / 60), secs = Math.floor(f.time % 60);
  ctx.fillText(`R${Math.min(f.ring + 1, f.sortie.rings.length)}/${f.sortie.rings.length} ${mins}:${String(secs).padStart(2, "0")}`, W - 32, 138);
  ctx.textAlign = "left";
  targetGuide(ctx, f);
  attitude(ctx, f);
  minimap(ctx, f);

  panel(ctx, 206, H - 104, 330, 88, 0.55);
  bar(ctx, 226, H - 72, 290, `THROTTLE ${Math.round(f.throttle * 100)}%`, f.throttle, "#ffd640");
  bar(ctx, 226, H - 40, 138, `FUEL ${Math.round(f.fuel)}`, f.fuel / 100, f.fuel < 22 ? "#ff7a5c" : "#63d68a");
  bar(ctx, 378, H - 40, 138, `HULL ${Math.round(f.hull)}%`, f.hull / 100, f.hull < 35 ? "#ff7a5c" : "#7fc7ea");

  ctx.textAlign = "left";
  ctx.font = "800 16px Trebuchet MS, sans-serif";
  ctx.fillStyle = f.gear ? "#63d68a" : "#9fb6c6";
  ctx.fillText(f.gear ? "● GEAR DOWN" : "○ GEAR UP", 560, H - 66);
  ctx.fillStyle = f.flaps ? "#ffd640" : "#9fb6c6";
  ctx.fillText(f.flaps ? "● FLAPS" : "○ FLAPS", 560, H - 38);
  ctx.fillStyle = "#dff2ff";
  ctx.fillText(`V/S ${ins.verticalFpm > 0 ? "+" : ""}${ins.verticalFpm} fpm`, 560, H - 94);
  ctx.fillText(`WIND ${Math.abs(Math.round(f.gust * 1.94))} kt ${f.gust >= 0 ? "→" : "←"}`, 700, H - 66);

  if (f.stall && Math.floor(f.time * 3) % 2 === 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff5147";
    ctx.font = "900 44px Trebuchet MS, sans-serif";
    ctx.fillText("STALL — NOSE DOWN, ADD POWER", W / 2, 196);
  } else if (f.fuel < 18 && f.airborne) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb84d";
    ctx.font = "900 30px Trebuchet MS, sans-serif";
    ctx.fillText("LOW FUEL — LAND SOON", W / 2, 190);
  }
  if (f.time < f.messageUntil && f.message) {
    ctx.font = "800 24px Trebuchet MS, sans-serif";
    const w = ctx.measureText(f.message).width + 44;
    panel(ctx, W / 2 - w / 2, H - 164, w, 48, 0.66);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff7d6";
    ctx.fillText(f.message, W / 2, H - 132);
  }
  void DEG;
}

export function drawTitle(ctx, selected, best) {
  ctx.fillStyle = "rgba(5,18,34,.30)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd640";
  ctx.font = "900 76px Trebuchet MS, sans-serif";
  ctx.fillText("SKY COURIER", W / 2, 128);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px Trebuchet MS, sans-serif";
  ctx.fillText("R I N G   R U N", W / 2, 178);
  ctx.font = "600 21px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#dff2ff";
  ctx.fillText("Thread the gold rings over the valley, mind fuel and hull, then land the mail on Runway 36.", W / 2, 218);
  SORTIES.forEach((sortie, i) => {
    const x = 190 + i * 310, y = 262, w = 282, h = 168;
    panel(ctx, x, y, w, h, i === selected ? 0.88 : 0.62);
    if (i === selected) {
      ctx.strokeStyle = "#ffd640"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = i === selected ? "#ffd640" : "#ffffff";
    ctx.font = "900 20px Trebuchet MS, sans-serif";
    ctx.fillText(sortie.name, x + 18, y + 38);
    ctx.fillStyle = "#dff2ff";
    ctx.font = "600 17px Trebuchet MS, sans-serif";
    wrap(ctx, sortie.brief, x + 18, y + 70, w - 36, 23);
    ctx.fillStyle = "#9fd4f2";
    ctx.font = "700 16px Trebuchet MS, sans-serif";
    ctx.fillText(`${sortie.rings.length} rings · fuel ${sortie.fuel} · wind ${Math.round(sortie.wind * 1.94)} kt`, x + 18, y + h - 18);
    if (best[i]) {
      ctx.fillStyle = "#63d68a";
      ctx.fillText(`BEST ${best[i]}`, x + 18, y + h - 42);
    }
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 27px Trebuchet MS, sans-serif";
  ctx.fillText("← → choose sortie · ENTER to take off", W / 2, 492);
  ctx.font = "600 19px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#dff2ff";
  ctx.fillText("W/S or ↑/↓ pitch · A/D or ←/→ bank · mouse drag steers · Shift/Ctrl throttle", W / 2, 538);
  ctx.fillText("G gear · F flaps · C cockpit/chase · P pause · R restart · M mute", W / 2, 570);
  ctx.fillText("Slow, aligned, gear down: a silk landing pays the biggest bonus.", W / 2, 614);
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawDebrief(ctx, f, best) {
  ctx.fillStyle = "rgba(5,18,34,.52)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 128, 660, 430, 0.9);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd640";
  ctx.font = "900 48px Trebuchet MS, sans-serif";
  ctx.fillText(f.verdict, W / 2, 202);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 21px Trebuchet MS, sans-serif";
  wrapCenter(ctx, f.detail, W / 2, 244, 560, 28);
  const rows = [
    ["Rings threaded", `${f.ring} / ${f.sortie.rings.length}`],
    ["Flight time", `${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, "0")}`],
    ["Fuel remaining", `${Math.round(f.fuel)}`],
    ["Hull remaining", `${Math.round(f.hull)}%`],
    ["FINAL SCORE", String(f.score)],
    ["Best on this sortie", String(best[f.sortieIndex] || f.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 330 + i * 36;
    ctx.textAlign = "left";
    ctx.fillStyle = i === 4 ? "#ffd640" : "#cfeaff";
    ctx.font = `${i === 4 ? "900 26px" : "700 20px"} Trebuchet MS, sans-serif`;
    ctx.fillText(label, W / 2 - 240, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(value, W / 2 + 240, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd640";
  ctx.font = "900 25px Trebuchet MS, sans-serif";
  ctx.fillText("ENTER fly again · ESC choose sortie", W / 2, 530);
}

function wrapCenter(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawPaused(ctx) {
  ctx.fillStyle = "rgba(5,18,34,.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 58px Trebuchet MS, sans-serif";
  ctx.fillText("PAUSED", W / 2, 330);
  ctx.font = "700 22px Trebuchet MS, sans-serif";
  ctx.fillText("P resume · R restart · ESC sortie menu", W / 2, 382);
}
