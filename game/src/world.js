// The valley the courier flies: one runway, a river, patchwork fields,
// a small town, pine ridges and the delivery rings of three sorties.
// Coordinates are metres: x east, z north, y up. Heading 0 faces north (+z).

export const RUNWAY = { x: 0, z: 0, length: 900, width: 46, heading: 0 };
export const WORLD_RADIUS = 5200;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const SORTIES = [
  {
    id: "dawn",
    name: "Sortie 1 · Dawn Post",
    brief: "Thread 6 gold rings over the river, then land back on Runway 36.",
    wind: 1.5, fuel: 100, par: 150,
    rings: [
      [0, 130, 1150], [260, 190, 1750], [620, 150, 2350],
      [430, 260, 3050], [-80, 210, 3550], [-420, 140, 2950],
    ],
  },
  {
    id: "canyon",
    name: "Sortie 2 · Canyon Mail",
    brief: "8 low rings through the pine ridges. Mind the crosswind and your hull.",
    wind: 5, fuel: 88, par: 210,
    rings: [
      [-300, 110, 1300], [-760, 90, 1950], [-1050, 160, 2650],
      [-620, 110, 3350], [60, 180, 3850], [720, 120, 3400],
      [980, 200, 2600], [520, 130, 1750],
    ],
  },
  {
    id: "storm",
    name: "Sortie 3 · Storm Delivery",
    brief: "10 rings, gusting wind, thin fuel. A clean landing pays double.",
    wind: 9, fuel: 76, par: 260,
    rings: [
      [240, 220, 1200], [820, 160, 1800], [1250, 300, 2550],
      [760, 210, 3350], [40, 340, 3950], [-760, 240, 3600],
      [-1280, 320, 2850], [-900, 170, 2050], [-380, 260, 1450],
      [0, 150, 950],
    ],
  },
];

export function makeWorld() {
  const rand = seeded(20261220);
  const fields = [];
  const palette = ["#7fae4c", "#93bd57", "#c9b458", "#6d9c46", "#a8c66a", "#d8c56e", "#5f9048"];
  for (let gx = -14; gx <= 14; gx++) {
    for (let gz = -8; gz <= 16; gz++) {
      fields.push({
        x: gx * 380 + (rand() - 0.5) * 40,
        z: gz * 380 + (rand() - 0.5) * 40,
        w: 372, d: 372,
        color: palette[Math.floor(rand() * palette.length)],
      });
    }
  }
  const trees = [];
  for (let i = 0; i < 520; i++) {
    const x = (rand() - 0.5) * 8600;
    const z = rand() * 7600 - 1400;
    if (Math.abs(x) < 190 && z > -700 && z < 1300) continue; // keep the strip clear
    trees.push({ x, z, h: 16 + rand() * 22, tone: rand() });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    houses.push({
      x: 780 + (rand() - 0.5) * 760,
      z: 2050 + (rand() - 0.5) * 680,
      w: 24 + rand() * 30, d: 24 + rand() * 30, h: 12 + rand() * 24,
      roof: ["#a6533f", "#7d4a3a", "#b56a45", "#5d6d7a"][i % 4],
      wall: ["#e8dcc4", "#d9c8a8", "#efe6d2"][i % 3],
    });
  }
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: (rand() - 0.5) * 9000, y: 520 + rand() * 420,
      z: rand() * 8200 - 1200, r: 130 + rand() * 260, puff: rand(),
    });
  }
  const peaks = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    peaks.push({
      x: side * (3500 + rand() * 1600),
      z: -1200 + i * 340 + rand() * 180,
      h: 540 + rand() * 520, r: 800 + rand() * 600,
    });
  }
  return { fields, trees, houses, clouds, peaks };
}

export function riverCenterX(z) {
  return Math.sin(z / 1150) * 620 + Math.sin(z / 430) * 130;
}

export function groundHeight(x, z) {
  const ridge = Math.max(0, Math.abs(x) - 2300) / 9;
  const hills = Math.max(0, Math.sin(x / 900) * Math.cos(z / 1100)) * 26;
  const nearStrip = Math.abs(x) < 260 && z > -800 && z < 1500 ? 0 : 1;
  return (ridge + hills) * nearStrip;
}
