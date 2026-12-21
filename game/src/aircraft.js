// Flight model built around the one causal rule: two transparent wing
// tanks, one feed valve. The engine drinks from the side you choose, the
// fuller wing drops, dumping a tank snaps the roll the other way, and an
// empty feed tank starves the engine until you switch. Total tank weight
// raises the stall and dulls the climb, so fuel is ballast you manage
// every second, not a number you glance at.
import { clamp, wrapAngle } from './rng.js';
import { PLANE } from './config.js';
import { terrainHeight } from './world.js';

export function tankCapOf(aircraft, stats) { return aircraft.tankCap * stats.tank; }
export function imbalance(p) { return p.tankL - p.tankR; }              // + = left heavy
export function imbalanceNorm(p) { return clamp(imbalance(p) / p.tankCap, -1, 1); }
export function totalFuel(p) { return p.tankL + p.tankR; }
export function fuelFrac(p) { return totalFuel(p) / (2 * p.tankCap); }

export function freshAircraft(strip, benchY, aircraft, stats, fillL, fillR) {
  const cap = tankCapOf(aircraft, stats);
  return {
    x: strip.x - Math.sin(strip.heading) * (strip.length / 2 - 60),
    z: strip.z - Math.cos(strip.heading) * (strip.length / 2 - 60),
    y: benchY + 2.2,
    heading: strip.heading, pitch: 0, roll: 0,
    speed: 0, vy: 0, throttle: 0, flap: 0, gear: true,
    tankCap: cap, tankL: cap * fillL, tankR: cap * fillR,
    feed: fillL >= fillR ? 'L' : 'R', feedPending: null, valveTimer: 0,
    crossfeed: false, dumping: null, leaking: null, starved: false,
    burned: 0, dumpedL: 0, dumpedR: 0, leaked: 0, starveEvents: 0,
    hull: 100 * stats.hull, grit: 0, trimBias: 0,
    airborne: false, crashed: false, propPhase: 0, gForce: 1,
  };
}

export function refitStats(owned) {
  const s = {
    thrust: 1, accel: 1, pump: 0, valve: 1, tank: 1, hull: 1, nav: 1,
    lights: 1, cargo: 1, brake: 1, flap: 1, dump: 1,
  };
  for (const r of owned) s[r.stat] += r.delta;
  return s;
}

function faultScale(fault, type) {
  return fault && fault.type === type ? fault.sev : 0;
}

export function stepAircraft(p, input, dt, env, stats, aircraft, fault) {
  if (p.crashed) return null;
  const authority = clamp(p.speed / 46, 0.12, 1);
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (input.throttleSet !== null) p.throttle = clamp(input.throttleSet, 0, 1);

  // The feed valve: Q drinks left, E drinks right. A sticky valve (fault)
  // makes the change take seconds; valve refits make it snap.
  if (input.feedSet && input.feedSet !== p.feed && input.feedSet !== p.feedPending) {
    p.feedPending = input.feedSet;
    p.valveTimer = (0.25 + faultScale(fault, 'stickyValve') * 1.1) / stats.valve;
  }
  if (p.feedPending) {
    p.valveTimer -= dt;
    if (p.valveTimer <= 0) { p.feed = p.feedPending; p.feedPending = null; }
  }

  // Burn: only the feed tank empties. That asymmetry IS the game.
  const burnRate = PLANE.burnPerSec * (0.30 + p.throttle)
    * (1 + faultScale(fault, 'hotEngine') * 0.45);
  let thrustScale = 1;
  if (p.throttle > 0.02) {
    const tank = p.feed === 'L' ? 'tankL' : 'tankR';
    if (p[tank] > 0) {
      const used = Math.min(p[tank], burnRate * dt);
      p[tank] -= used; p.burned += used;
      if (p.starved) p.starved = false;
    } else {
      // Starved: fuel aboard, none reaching the engine. Switch the valve.
      if (!p.starved) { p.starved = true; p.starveEvents++; }
      thrustScale = 0.22;
    }
  } else if (p.starved && (p.feed === 'L' ? p.tankL : p.tankR) > 0) p.starved = false;

  // Dump vents: hold Z / C to throw a wing's fuel overboard. Fast, visible,
  // and the roll answers immediately.
  p.dumping = null;
  const dumpRate = PLANE.dumpPerSec * stats.dump
    / (1 + faultScale(fault, 'ventSlow') * 0.7);
  if (input.dumpL && p.tankL > 0) {
    const out = Math.min(p.tankL, dumpRate * dt);
    p.tankL -= out; p.dumpedL += out; p.dumping = 'L';
  }
  if (input.dumpR && p.tankR > 0) {
    const out = Math.min(p.tankR, dumpRate * dt);
    p.tankR -= out; p.dumpedR += out; p.dumping = p.dumping ? 'B' : 'R';
  }

  // Leaks vent one tank whether you like it or not.
  p.leaking = null;
  for (const [type, tank, side] of [['leakL', 'tankL', 'L'], ['leakR', 'tankR', 'R']]) {
    const sev = faultScale(fault, type);
    if (sev && p[tank] > 0) {
      const out = Math.min(p[tank], sev * 0.55 * dt);
      p[tank] -= out; p.leaked += out; p.leaking = side;
    }
  }

  // Crossfeed pump (refit + V toggle) creeps fuel toward balance.
  if (p.crossfeed && stats.pump > 0) {
    const rate = stats.pump * 2.2 / (1 + faultScale(fault, 'weakPump') * 1.6);
    const move = clamp(imbalance(p) / 2, -rate * dt, rate * dt);
    p.tankL -= move; p.tankR += move;
  }

  // THE RULE: the fuller wing drops. Trim bias is a roll the pilot must
  // either counter with aileron or burn/dump away.
  const flapBias = faultScale(fault, 'flapAsym') * 0.07 * p.flap;
  p.trimBias = -imbalanceNorm(p) * PLANE.trimAuthority + flapBias;
  const targetRoll = clamp(input.roll * 0.95 + p.trimBias, -1.15, 1.15);
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4);
  p.pitch += (input.pitch * 0.42 * authority - p.pitch) * Math.min(1, dt * 2.6);
  const yawPull = faultScale(fault, 'rudderTrim') * 0.045;
  if (p.airborne) {
    p.heading = wrapAngle(p.heading + Math.sin(p.roll) * dt * 0.62 * authority
      + input.yaw * dt * 0.35 + yawPull * dt);
  } else if (p.speed > 4) {
    p.heading = wrapAngle(p.heading + input.yaw * dt * 0.5 + input.roll * dt * 0.22);
  }

  // Weight: full tanks raise the stall, dull acceleration and climb.
  const weight = fuelFrac(p);
  const gritDrag = 1 - p.grit * 0.32;
  const rough = 1 - faultScale(fault, 'roughProp') * 0.07
    * (0.5 + 0.5 * Math.sin(env.time * 9.1));
  const thrust = p.throttle * 15.5 * aircraft.thrust * stats.thrust * stats.accel
    * gritDrag * thrustScale * rough / (1 + weight * 0.38);
  const gearDrag = p.gear ? 0.55 : faultScale(fault, 'dragGear') * 0.22;
  const drag = 0.0026 * p.speed * p.speed + gearDrag + p.flap * 1.1;
  const gravityAlong = -Math.sin(p.pitch) * 9.8;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 0, PLANE.maxSpeed * 1.12);

  const stall = aircraft.stall + weight * 8 - p.flap * 5 * stats.flap + p.grit * 7;
  p.stallSpeed = stall;
  const lift = clamp((p.speed - stall * 0.72) / 30, 0, 1.25);
  const targetVy = p.airborne || p.speed > stall
    ? Math.sin(p.pitch) * p.speed * 0.82 + (lift - 0.62) * 13 / (1 + weight * 0.30)
    : 0;
  p.vy += (targetVy - p.vy) * Math.min(1, dt * 2.2);
  p.gForce = 1 + Math.abs(Math.sin(p.roll)) * authority * 1.4;

  const gust = env.gust * Math.sin(env.time * 1.7 + p.x * 0.004)
    * Math.cos(env.time * 1.13 + p.z * 0.003);
  const windX = Math.sin(env.windDir) * (env.wind + gust);
  const windZ = Math.cos(env.windDir) * (env.wind + gust);
  p.x += (Math.sin(p.heading) * p.speed + windX * (p.airborne ? 1 : 0.15)) * dt;
  p.z += (Math.cos(p.heading) * p.speed + windZ * (p.airborne ? 1 : 0.15)) * dt;
  p.y += p.vy * dt;
  p.propPhase += dt * (4 + p.throttle * 46 * thrustScale);

  // Salt and ash grit clog her in the fronts; clean air sheds it.
  const gritRate = env.grit * 0.012 * (p.airborne ? 1 : 0.2)
    * (1 + faultScale(fault, 'gritFilter') * 0.8);
  p.grit = clamp(p.grit + gritRate * dt - dt * 0.007 * (1 - env.grit), 0, 1);

  const ground = terrainHeight(p.x, p.z) + 2.2;
  if (!p.airborne && p.speed > stall + 4 && p.pitch > 0.05 && p.y >= ground - 0.1) {
    p.airborne = true; p.vy = Math.max(p.vy, 2.4);
  }
  if (p.y <= ground) {
    p.y = ground;
    if (p.airborne) return { touchdown: judgeTouchdown(p, stats) };
    p.vy = 0;
    const friction = (input.brake ? 7.5 * stats.brake : 1.15);
    if (p.throttle < 0.25) p.speed = Math.max(0, p.speed - friction * dt);
  }
  if (p.y > PLANE.ceiling) { p.y = PLANE.ceiling; p.vy = Math.min(p.vy, 0); }
  return null;
}

export function judgeTouchdown(p, stats) {
  const sink = -p.vy, bank = Math.abs(p.roll);
  const imb = Math.abs(imbalanceNorm(p));
  // Landing on a heavy wing drops that wing into the strip: imbalance is
  // damage, which is why you balance before the flare.
  const hard = sink > 7.5 || bank > 0.62 || p.speed > 70 || imb > 0.55;
  const damage = (hard
    ? clamp((sink - 4) * 7 + bank * 34 + Math.max(0, p.speed - 55) * 1.2 + imb * 26, 4, 90)
    : clamp(Math.max(0, sink - 3.2) * 3 + bank * 9 + imb * 10, 0, 18)) / stats.hull;
  p.hull = clamp(p.hull - damage, 0, 100 * stats.hull);
  p.airborne = false;
  if (p.hull <= 0 || sink > 13) p.crashed = true;
  const score = 100 - sink * 8 - bank * 55 - Math.max(0, p.speed - 44) * 1.1
    - damage - imb * 18;
  const grade = p.crashed ? 'CRASH' : score >= 82 ? 'S' : score >= 66 ? 'A' : score >= 48 ? 'B' : 'C';
  return { sink, bank, speed: p.speed, damage, grade, crashed: p.crashed, imbalance: imbalance(p) };
}

export function altitudeAgl(p) { return Math.max(0, p.y - terrainHeight(p.x, p.z)); }
export function headingDeg(p) { return ((p.heading * 180 / Math.PI) % 360 + 360) % 360; }
