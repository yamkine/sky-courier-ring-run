// Flight model and sortie rules: throttle, banked turns, stall, wind,
// fuel burn, ring scoring, hull damage and the landing judgement.
import { RUNWAY, SORTIES, groundHeight } from "./world.js";

export const DEG = Math.PI / 180;

export function newFlight(sortieIndex) {
  const sortie = SORTIES[sortieIndex];
  return {
    sortieIndex, sortie,
    x: 0, y: 26, z: -620,
    heading: 0, pitch: 0, roll: 0,
    speed: 42, throttle: 0.72, vertical: 0,
    fuel: sortie.fuel, hull: 100, score: 0,
    ring: 0, time: 0, gear: true, flaps: false,
    airborne: false, finished: false, verdict: "", detail: "",
    message: "Rolling on Runway 36 — ease back with S / Down to lift off",
    messageUntil: 6, gust: 0, stall: false, touchdown: null,
  };
}

export function say(f, text, seconds = 3.2) {
  f.message = text;
  f.messageUntil = f.time + seconds;
}

function finish(f, verdict, detail, bonus) {
  f.finished = true;
  f.verdict = verdict;
  f.detail = detail;
  f.score += bonus;
}

export function stepFlight(f, input, dt) {
  if (f.finished) return;
  f.time += dt;
  const s = f.sortie;

  // Throttle and engine: fuel burn rises steeply at full power.
  if (input.throttleUp) f.throttle = Math.min(1, f.throttle + dt * 0.55);
  if (input.throttleDown) f.throttle = Math.max(0, f.throttle - dt * 0.55);
  if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * (0.16 + f.throttle * f.throttle * 0.5));
  const power = f.fuel > 0 ? f.throttle : 0;

  // Controls: roll banks the wing, pitch trades speed for height.
  const rollTarget = input.roll * 0.92;
  f.roll += (rollTarget - f.roll) * Math.min(1, dt * 3.4);
  const pitchTarget = input.pitch * 0.42;
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 2.6);

  const liftSpeed = f.flaps ? 24 : 31;
  f.stall = f.airborne && f.speed < liftSpeed;
  const turnRate = Math.sin(f.roll) * 0.62 * Math.min(1, f.speed / 46);
  f.heading += turnRate * dt;

  // Speed: thrust against drag, gravity along the flight path, flap drag.
  const drag = 0.00042 * f.speed * f.speed + (f.gear ? 0.55 : 0) + (f.flaps ? 1.15 : 0);
  f.speed += (power * 17.5 - drag - Math.sin(f.pitch) * 9.5) * dt;
  f.speed = Math.max(0, Math.min(118, f.speed));

  // Gusting crosswind pushes the light courier sideways.
  f.gust = Math.sin(f.time * 0.7 + f.z / 900) * s.wind;
  const vx = Math.sin(f.heading) * f.speed + f.gust;
  const vz = Math.cos(f.heading) * f.speed;
  const climb = f.airborne || f.speed > liftSpeed
    ? Math.sin(f.pitch) * f.speed * (f.stall ? 0.25 : 0.74) - (f.stall ? 7.5 : 0)
    : 0;
  f.vertical += (climb - f.vertical) * Math.min(1, dt * 2.2);
  f.x += vx * dt;
  f.z += vz * dt;
  f.y += f.vertical * dt;
  if (f.y > 1500) { f.y = 1500; f.vertical = Math.min(f.vertical, 0); }
  if (!f.airborne && f.y > 34 && f.speed > liftSpeed) {
    f.airborne = true;
    say(f, "Airborne! Follow the gold beacon to ring 1 — G raises the gear");
  }

  // Rings: crossing near the centre scores best; clipping one costs hull.
  const target = s.rings[f.ring];
  if (target && f.airborne) {
    const dx = f.x - target[0], dy = f.y - target[1], dz = f.z - target[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 58) {
      const centred = Math.max(0, 1 - dist / 58);
      const points = Math.round(400 + centred * 600);
      f.score += points;
      f.ring += 1;
      if (dist > 46) { f.hull = Math.max(0, f.hull - 9); say(f, `Clipped the ring! +${points} · hull ${Math.round(f.hull)}%`); }
      else say(f, `Ring ${f.ring} of ${s.rings.length} · +${points} points`);
      if (f.ring >= s.rings.length) {
        say(f, "All rings threaded! Gear down (G), flaps (F), land on Runway 36", 6);
        f.score += Math.max(0, Math.round((s.par - f.time) * 4));
      }
    }
  }

  // Ground contact: a judged landing on the strip, or a hard arrival.
  const ground = groundHeight(f.x, f.z) + 14;
  if (f.y <= ground) {
    f.y = ground;
    const onStrip = Math.abs(f.x - RUNWAY.x) < RUNWAY.width / 2 + 12 &&
      f.z > RUNWAY.z - RUNWAY.length / 2 && f.z < RUNWAY.z + RUNWAY.length / 2;
    const aligned = Math.abs(((f.heading / DEG) % 360 + 360) % 360) < 16 ||
      Math.abs(((f.heading / DEG) % 360 + 360) % 360) > 344;
    if (f.airborne && f.ring >= s.rings.length && onStrip) {
      const sink = -f.vertical;
      const gentle = sink < 5.5 && f.speed < 58 && aligned && f.gear;
      const rough = sink < 10 && f.speed < 74 && f.gear;
      f.touchdown = { sink, speed: f.speed };
      if (gentle) finish(f, "DELIVERY COMPLETE", `Silk landing at ${Math.round(f.speed * 1.94)} kt. The valley post is on time.`, 1500 + Math.round(f.fuel * 8) + Math.round(f.hull * 6));
      else if (rough) finish(f, "DELIVERED, DENTED", "A heavy arrival, but the mail survived. Check the gear leg.", 700);
      else finish(f, "RUNWAY OVERRUN", f.gear ? "Too fast or too steep — the courier slewed off the strip." : "You landed wheels-up. The mail is fine; the belly is not.", 150);
    } else if (f.airborne && f.vertical < -9) {
      f.hull = Math.max(0, f.hull - 55);
      finish(f, "HARD IMPACT", "The valley floor arrived first. Fly the approach slower, with flaps.", 0);
    } else if (f.airborne && !onStrip) {
      f.hull = Math.max(0, f.hull - 30);
      finish(f, "OFF-FIELD LANDING", f.ring >= s.rings.length ? "Down safely, but not on Runway 36 — no landing bonus." : "Down in a field with mail still aboard. Rings first, then land.", 100);
    } else {
      f.vertical = 0;
      if (f.airborne && onStrip && f.speed < 18) f.airborne = false;
    }
  }
  if (f.hull <= 0) finish(f, "AIRFRAME WRITTEN OFF", "Too many clips and knocks. The next courier is already warming up.", 0);
  if (f.fuel <= 0 && f.airborne && f.y <= ground + 1) finish(f, "OUT OF FUEL", "The tanks ran dry. Throttle discipline is the whole game.", 0);
  if (f.time > 600) finish(f, "DUSK FALLS", "Ten minutes aloft — the valley lights come on without you.", 0);
}

export function nextTarget(f) {
  const ring = f.sortie.rings[f.ring];
  if (ring) return { x: ring[0], y: ring[1], z: ring[2], label: `RING ${f.ring + 1}` };
  return { x: RUNWAY.x, y: 30, z: RUNWAY.z + 120, label: "RUNWAY 36" };
}

export function instruments(f) {
  return {
    altitudeFt: Math.max(0, Math.round((f.y - 14) * 3.281)),
    speedKt: Math.round(f.speed * 1.944),
    headingDeg: Math.round(((f.heading / DEG) % 360 + 360) % 360),
    verticalFpm: Math.round(f.vertical * 196.85),
  };
}
