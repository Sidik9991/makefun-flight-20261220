// Flight model: throttle, pitch, roll and yaw with stall, icing, wind,
// ground roll on skis and landing judgement. Arcade numbers, honest stakes.
import { clamp, wrapAngle } from './rng.js';
import { PLANE } from './config.js';
import { terrainHeight } from './world.js';

export function freshAircraft(strip, benchY) {
  return {
    x: strip.x - Math.sin(strip.heading) * (strip.length / 2 - 60),
    z: strip.z - Math.cos(strip.heading) * (strip.length / 2 - 60),
    y: benchY + 2.2,
    heading: strip.heading, pitch: 0, roll: 0,
    speed: 0, vy: 0, throttle: 0, flap: 0, gear: true,
    fuel: PLANE.baseFuel, hull: PLANE.baseHull, icing: 0,
    airborne: false, crashed: false, propPhase: 0, gForce: 1,
  };
}

export function refitStats(owned) {
  const s = { thrust: 1, accel: 1, ski: 1, deice: 1, fuel: 1, hull: 1, nav: 1, lights: 1, cargo: 1, brake: 1 };
  for (const r of owned) s[r.stat] += r.delta;
  return s;
}

export function stepAircraft(p, input, dt, env, stats) {
  if (p.crashed) return;
  const authority = clamp(p.speed / 46, 0.12, 1);
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (input.throttleSet !== null) p.throttle = clamp(input.throttleSet, 0, 1);

  // Roll drives the turn; pitch trades speed for height; rudder trims yaw.
  const targetRoll = input.roll * 0.95;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4);
  p.pitch += (input.pitch * 0.42 * authority - p.pitch) * Math.min(1, dt * 2.6);
  if (p.airborne) {
    p.heading = wrapAngle(p.heading + Math.sin(p.roll) * dt * 0.62 * authority + input.yaw * dt * 0.35);
  } else if (p.speed > 4) {
    p.heading = wrapAngle(p.heading + input.yaw * dt * 0.5 + input.roll * dt * 0.22);
  }

  const iceDrag = 1 - p.icing * 0.35;
  const thrust = p.throttle * 15.5 * stats.thrust * stats.accel * iceDrag;
  const drag = 0.0026 * p.speed * p.speed + (p.gear ? 0.55 : 0) + p.flap * 1.1;
  const gravityAlong = -Math.sin(p.pitch) * 9.8;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 0, PLANE.maxSpeed * 1.12);

  const stall = PLANE.stallSpeed - p.flap * 5 + p.icing * 7;
  const lift = clamp((p.speed - stall * 0.72) / 30, 0, 1.25);
  const targetVy = p.airborne || p.speed > stall
    ? Math.sin(p.pitch) * p.speed * 0.82 + (lift - 0.62) * 13
    : 0;
  p.vy += (targetVy - p.vy) * Math.min(1, dt * 2.2);
  p.gForce = 1 + Math.abs(Math.sin(p.roll)) * authority * 1.4;

  // Wind and storm turbulence push the airframe, not just the needle.
  const gust = env.gust * Math.sin(env.time * 1.7 + p.x * 0.004) * Math.cos(env.time * 1.13 + p.z * 0.003);
  const windX = Math.sin(env.windDir) * (env.wind + gust);
  const windZ = Math.cos(env.windDir) * (env.wind + gust);
  p.x += (Math.sin(p.heading) * p.speed + windX * (p.airborne ? 1 : 0.15)) * dt;
  p.z += (Math.cos(p.heading) * p.speed + windZ * (p.airborne ? 1 : 0.15)) * dt;
  p.y += p.vy * dt;
  p.propPhase += dt * (4 + p.throttle * 46);

  // Fuel burn and storm icing: the two slow clocks on every sortie.
  if (p.throttle > 0.02) p.fuel = Math.max(0, p.fuel - PLANE.burnPerSec * (0.35 + p.throttle) * dt);
  if (p.fuel <= 0) p.throttle = 0;
  const icingRate = env.icing * 0.012 * (p.airborne ? 1 : 0.2);
  p.icing = clamp(p.icing + icingRate * dt - dt * 0.006 * stats.deice * (1 - env.icing), 0, 1);

  const ground = terrainHeight(p.x, p.z) + 2.2;
  if (!p.airborne && p.speed > stall + 4 && p.pitch > 0.05 && p.y >= ground - 0.1) {
    p.airborne = true; p.vy = Math.max(p.vy, 2.4);
  }
  if (p.y <= ground) {
    p.y = ground;
    if (p.airborne) return { touchdown: judgeTouchdown(p, stats) };
    p.vy = 0;
    // Ground roll: ski friction and brakes bleed speed on the snow.
    const friction = (input.brake ? 7.5 * stats.brake : 1.15) / stats.ski;
    if (p.throttle < 0.25) p.speed = Math.max(0, p.speed - friction * dt);
  }
  if (p.y > PLANE.ceiling) { p.y = PLANE.ceiling; p.vy = Math.min(p.vy, 0); }
  return null;
}

export function judgeTouchdown(p, stats) {
  const sink = -p.vy, bank = Math.abs(p.roll);
  const hard = sink > 7.5 || bank > 0.62 || p.speed > 68;
  const damage = hard
    ? clamp((sink - 4) * 7 + bank * 34 + Math.max(0, p.speed - 55) * 1.2, 4, 90) / stats.hull
    : clamp(Math.max(0, sink - 3.2) * 3 + bank * 9, 0, 18) / stats.hull;
  p.hull = clamp(p.hull - damage, 0, PLANE.baseHull * stats.hull);
  p.airborne = false;
  if (p.hull <= 0 || sink > 13) { p.crashed = true; }
  const score = 100 - sink * 8 - bank * 55 - Math.max(0, p.speed - 44) * 1.1 - damage;
  const grade = p.crashed ? 'CRASH' : score >= 82 ? 'S' : score >= 66 ? 'A' : score >= 48 ? 'B' : 'C';
  return { sink, bank, speed: p.speed, damage, grade, crashed: p.crashed };
}

export function altitudeAgl(p) { return Math.max(0, p.y - terrainHeight(p.x, p.z)); }
export function headingDeg(p) { return ((p.heading * 180 / Math.PI) % 360 + 360) % 360; }
