// The arctic itself: one deterministic heightfield shared by physics,
// rendering and mission placement, so what you see is what you hit.
import { fbm, hash2, clamp, lerp } from './rng.js';
import { AIRSTRIPS, REGIONS } from './config.js';

export const stripById = (id) => AIRSTRIPS.find((s) => s.id === id);
export const regionById = (id) => REGIONS.find((r) => r.id === id);

function regionWeights(x, z) {
  // Soft blend between the three region anchors by distance.
  let total = 0; const out = [];
  for (const r of REGIONS) {
    const dx = x - r.base[0], dz = z - r.base[1];
    const w = 1 / (900 + Math.hypot(dx, dz));
    out.push(w); total += w;
  }
  return out.map((w) => w / total);
}

export function rawHeight(x, z) {
  const w = regionWeights(x, z);
  let relief = 0, sea = 0;
  REGIONS.forEach((r, i) => { relief += w[i] * r.relief; sea += w[i] * r.sea; });
  const ridge = Math.pow(fbm(x * 0.00042, z * 0.00042, 7, 4), 1.45);
  const detail = fbm(x * 0.0028, z * 0.0028, 23, 3) * 44;
  const valley = fbm(x * 0.00016 + 9, z * 0.00016 - 4, 41, 3);
  let h = ridge * relief + detail - sea * 190;
  if (valley > 0.62) h = lerp(h, -14, clamp((valley - 0.62) * 3.2, 0, 0.92)); // fjord water
  return h;
}

// Airstrips carve a flat snow bench into the heightfield.
export function terrainHeight(x, z) {
  let h = rawHeight(x, z);
  for (const s of AIRSTRIPS) {
    const dx = x - s.x, dz = z - s.z;
    const along = dx * Math.sin(s.heading) + dz * Math.cos(s.heading);
    const side = dx * Math.cos(s.heading) - dz * Math.sin(s.heading);
    const da = Math.abs(along) - s.length / 2, ds = Math.abs(side) - 46;
    const d = Math.hypot(Math.max(da, 0), Math.max(ds, 0)) + Math.min(Math.max(da, ds), 0);
    if (d < 260) {
      const bench = stripBenchHeight(s);
      const t = clamp(1 - Math.max(d, 0) / 260, 0, 1);
      h = lerp(h, bench, t * t * (3 - 2 * t));
    }
  }
  return h;
}

const benchCache = new Map();
export function stripBenchHeight(strip) {
  if (!benchCache.has(strip.id)) {
    let sum = 0;
    for (let i = -2; i <= 2; i++) {
      sum += rawHeight(
        strip.x + Math.sin(strip.heading) * i * 90,
        strip.z + Math.cos(strip.heading) * i * 90);
    }
    benchCache.set(strip.id, Math.max(4, sum / 5));
  }
  return benchCache.get(strip.id);
}

export function isWater(x, z) { return terrainHeight(x, z) < 1.5; }

// Terrain palette: deep fjord water, sea ice, snow, rock teeth, pine dark.
export function terrainColor(x, z, h, slope) {
  const n = hash2(Math.floor(x / 60), Math.floor(z / 60), 5);
  if (h < 1.5) return n > 0.66 ? [150, 198, 222] : [16, 62, 96];  // ice floes on dark water
  if (h < 7) return [178, 210, 228];                                // shore ice
  if (slope > 0.62) return [74, 82, 100];                           // bare rock teeth
  if (slope > 0.36) return [118, 132, 154];
  if (h < 95 && n > 0.38) return [34, 76, 58];                      // pine forest floor
  if (h > 210) return [238, 245, 255];                              // summit snow
  return n > 0.6 ? [206, 224, 242] : [188, 210, 234];               // blue-shadow snowfield
}

// Scattered set dressing placed on a coarse deterministic lattice.
export function featuresNear(x, z, radius) {
  const cell = 170, out = [];
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  const span = Math.ceil(radius / cell);
  for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) {
    const gx = cx + i, gz = cz + j;
    const r = hash2(gx, gz, 77);
    if (r < 0.42) continue;
    const fx = gx * cell + hash2(gx, gz, 78) * cell;
    const fz = gz * cell + hash2(gx, gz, 79) * cell;
    const h = terrainHeight(fx, fz);
    if (h < 3 || h > 150) continue;
    const kind = r > 0.94 ? 'cabin' : r > 0.90 ? 'mast' : 'pine';
    out.push({ kind, x: fx, z: fz, h, scale: 0.8 + hash2(gx, gz, 80) * 0.9, seed: r });
  }
  return out;
}

// Gates arc from the departure strip to the destination with a climbing,
// weaving line the pilot must actually fly, not a straight ruler.
export function buildGates(sortie) {
  const from = stripById(sortie.from), to = stripById(sortie.to);
  const gates = [];
  for (let i = 0; i < sortie.gates; i++) {
    const t = (i + 1) / (sortie.gates + 1);
    const weave = Math.sin(t * Math.PI * 2.2 + sortie.gates) * 420 * Math.sin(t * Math.PI);
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len, pz = dx / len;
    const x = from.x + dx * t + px * weave;
    const z = from.z + dz * t + pz * weave;
    const ground = terrainHeight(x, z);
    const cruise = 190 + Math.sin(t * Math.PI) * 210 + (i % 3) * 34;
    gates.push({ x, z, y: Math.max(ground + 95, cruise), radius: 46, index: i });
  }
  return gates;
}

export function dropTarget(sortie) {
  const to = stripById(sortie.to);
  const x = to.x + Math.sin(to.heading + 1.9) * 520;
  const z = to.z + Math.cos(to.heading + 1.9) * 520;
  return { x, z, y: terrainHeight(x, z), radius: 90 };
}
