// Sky Courier: Ring Run — game loop, keyboard and mouse input, screens.
// Fly three mail sorties over one valley: gold rings, fuel, hull, landing.
import { makeWorld, SORTIES } from "./world.js";
import { newFlight, stepFlight, say } from "./flight.js";
import { drawScene } from "./render.js";
import { drawHud, drawTitle, drawDebrief, drawPaused } from "./hud.js";
import { CourierAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const world = makeWorld();
const audio = new CourierAudio();
const best = [0, 0, 0];

let mode = "title"; // title | flying | paused | debrief
let selected = 0;
let camera = "chase";
let flight = stageFlight(0);
let lastRing = 0;
let warnAt = 0;
const keys = new Set();
const mouse = { down: false, dx: 0, dy: 0, x: 0, y: 0 };

function stageFlight(index) {
  const f = newFlight(index);
  // Title backdrop: already aloft over the river, rings ahead.
  f.x = -160; f.y = 210; f.z = 520; f.speed = 64; f.throttle = 0.78;
  f.airborne = true; f.gear = false; f.heading = 0.1;
  return f;
}

function startSortie(index) {
  selected = index;
  flight = newFlight(index);
  lastRing = 0;
  mode = "flying";
  audio.unlock();
  say(flight, `${SORTIES[index].name} — throttle up, ease back to lift off`, 4.5);
}

function readInput() {
  const left = keys.has("arrowleft") || keys.has("a");
  const right = keys.has("arrowright") || keys.has("d");
  const up = keys.has("arrowup") || keys.has("w");
  const down = keys.has("arrowdown") || keys.has("s");
  let roll = (right ? 1 : 0) - (left ? 1 : 0);
  let pitch = (down ? 1 : 0) - (up ? 1 : 0); // pull back to climb, like a stick
  if (mouse.down) {
    roll += Math.max(-1, Math.min(1, mouse.dx / 130));
    pitch += Math.max(-1, Math.min(1, -mouse.dy / 130));
  }
  return {
    roll: Math.max(-1, Math.min(1, roll)),
    pitch: Math.max(-1, Math.min(1, pitch)),
    throttleUp: keys.has("shift") || keys.has("=") || keys.has("+"),
    throttleDown: keys.has("control") || keys.has("-") || keys.has("_"),
  };
}

addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  audio.unlock();
  if (mode === "title") {
    if (key === "arrowleft" || key === "a") selected = (selected + SORTIES.length - 1) % SORTIES.length;
    if (key === "arrowright" || key === "d") selected = (selected + 1) % SORTIES.length;
    if (key === "enter" || key === " ") startSortie(selected);
    return;
  }
  if (mode === "debrief") {
    if (key === "enter" || key === " ") startSortie(selected);
    if (key === "escape") { mode = "title"; flight = stageFlight(selected); }
    return;
  }
  if (key === "p") { mode = mode === "paused" ? "flying" : "paused"; return; }
  if (key === "escape") { mode = "title"; flight = stageFlight(selected); return; }
  if (key === "r") { startSortie(selected); return; }
  if (mode !== "flying") return;
  if (key === "g") {
    flight.gear = !flight.gear;
    say(flight, flight.gear ? "Gear down and locked" : "Gear up — cleaner, faster");
  }
  if (key === "f") {
    flight.flaps = !flight.flaps;
    say(flight, flight.flaps ? "Flaps down — slower, steeper approach" : "Flaps up");
  }
  if (key === "c") {
    camera = camera === "chase" ? "cockpit" : "chase";
    say(flight, camera === "cockpit" ? "Cockpit view" : "Chase view");
  }
  if (key === "m") audio.muted = !audio.muted;
  keys.add(key);
});

addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

canvas.addEventListener("pointerdown", (event) => {
  audio.unlock();
  mouse.down = true;
  mouse.x = event.clientX; mouse.y = event.clientY;
  mouse.dx = 0; mouse.dy = 0;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!mouse.down) return;
  mouse.dx = event.clientX - mouse.x;
  mouse.dy = event.clientY - mouse.y;
});
canvas.addEventListener("pointerup", () => { mouse.down = false; mouse.dx = 0; mouse.dy = 0; });
canvas.addEventListener("dblclick", () => {
  if (mode === "title") startSortie(selected);
  else if (mode === "flying") camera = camera === "chase" ? "cockpit" : "chase";
});

// Screenshot staging: ?shot=title|flight|cockpit|landing|debrief puts the
// real game into that moment so captures show actual play, never mock-ups.
function applyShot() {
  const shot = new URLSearchParams(location.search).get("shot");
  if (!shot) return;
  document.getElementById("hint").style.display = "none";
  if (shot === "flight" || shot === "cockpit") {
    flight = newFlight(0);
    flight.x = 30; flight.y = 182; flight.z = 1260;
    flight.heading = 0.18; flight.pitch = 0.05; flight.roll = -0.22;
    flight.speed = 67; flight.throttle = 0.82; flight.airborne = true;
    flight.gear = false; flight.ring = 1; flight.score = 940; flight.time = 48;
    flight.fuel = 86; flight.hull = 100;
    say(flight, "Ring 1 threaded · +940 — bank toward the gold beacon", 99);
    camera = shot === "cockpit" ? "cockpit" : "chase";
    mode = "flying";
  } else if (shot === "landing") {
    flight = newFlight(0);
    flight.x = 14; flight.y = 74; flight.z = -980;
    flight.heading = 0.02; flight.pitch = -0.1; flight.roll = 0.05;
    flight.speed = 39; flight.throttle = 0.34; flight.airborne = true;
    flight.gear = true; flight.flaps = true;
    flight.ring = SORTIES[0].rings.length; flight.score = 5210; flight.time = 168;
    flight.fuel = 41; flight.hull = 91;
    say(flight, "Final approach — Runway 36 ahead, gear down, flaps set", 99);
    mode = "flying";
  } else if (shot === "debrief") {
    flight = newFlight(0);
    flight.ring = SORTIES[0].rings.length;
    flight.score = 7840; flight.time = 172; flight.fuel = 38; flight.hull = 91;
    flight.finished = true;
    flight.verdict = "DELIVERY COMPLETE";
    flight.detail = "Silk landing at 78 kt. The valley post is on time.";
    best[0] = 7840;
    mode = "debrief";
  } else if (shot === "title") {
    mode = "title";
    flight = stageFlight(0);
  }
}
applyShot();

let previous = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  clock += dt;
  const shotMode = new URLSearchParams(location.search).has("shot");

  if (mode === "title" && !shotMode) {
    // Gentle autopilot so the title sits over a living valley.
    flight.heading = Math.sin(clock * 0.11) * 0.24;
    flight.roll = Math.cos(clock * 0.11) * 0.3;
    flight.x += Math.sin(flight.heading) * flight.speed * dt;
    flight.z += Math.cos(flight.heading) * flight.speed * dt;
    flight.y = 215 + Math.sin(clock * 0.4) * 16;
    if (flight.z > 3300) { flight.z = 420; flight.x = -160; }
  }
  if (mode === "flying" && !shotMode) {
    stepFlight(flight, readInput(), dt);
    if (flight.ring > lastRing) { lastRing = flight.ring; audio.ring(); }
    if (flight.stall && clock > warnAt) { warnAt = clock + 0.9; audio.warn(); }
    audio.engine(flight.throttle, flight.speed);
    if (flight.finished) {
      mode = "debrief";
      best[selected] = Math.max(best[selected], flight.score);
      if (flight.verdict.includes("COMPLETE")) audio.fanfare(); else audio.thud();
      audio.engine(0, 0);
    }
  }

  drawScene(ctx, world, flight, camera, clock);
  if (mode === "title") drawTitle(ctx, selected, best);
  else {
    drawHud(ctx, flight);
    if (mode === "paused") drawPaused(ctx);
    if (mode === "debrief") drawDebrief(ctx, flight, best);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
