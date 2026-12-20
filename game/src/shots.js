// Deterministic screenshot scenes: real game state, posed mid-flight so
// every frame shows the chase view, lit instruments and a live objective.
import { startSortie } from './missions.js';
import { stripById, stripBenchHeight, terrainHeight } from './world.js';

function aimAt(plane, point, backOff, lift) {
  const dx = point.x - plane.x, dz = point.z - plane.z;
  plane.heading = Math.atan2(dx, dz);
  plane.x = point.x - Math.sin(plane.heading) * backOff;
  plane.z = point.z - Math.cos(plane.heading) * backOff;
  plane.y = Math.max(point.y + lift, terrainHeight(plane.x, plane.z) + 90);
}

function airborne(state, speed, throttle, roll, pitch) {
  const p = state.plane;
  p.airborne = true; p.speed = speed; p.throttle = throttle;
  p.roll = roll; p.pitch = pitch; p.vy = pitch * speed * 0.6;
  p.gear = false; p.propPhase = 1.9;
  return p;
}

export function shotState(career, name) {
  const scenes = {
    // Cover: banking through the Katabatic Maw gate line over the shelf.
    cover() {
      const state = startSortie(career, 7);
      state.gateIndex = 3; state.gatesHit = 3; state.centerHits = 1;
      state.score = 1240; state.sortieTime = 96; state.time = 96;
      const gate = state.gates[3];
      state.plane.x = gate.x; state.plane.z = gate.z;
      aimAt(state.plane, gate, 330, 10);
      airborne(state, 67, 0.78, -0.34, 0.10);
      state.plane.fuel = 71; state.plane.hull = 94; state.plane.icing = 0.22;
      state.message = 'Gate 3 threaded +170'; state.messageUntil = 999;
      return state;
    },
    // Whiteout Crown: snow streaks, icing, beacon gate in the murk.
    storm() {
      const state = startSortie(career, 12);
      state.gateIndex = 5; state.gatesHit = 5; state.centerHits = 2;
      state.score = 2380; state.sortieTime = 171; state.time = 171;
      const gate = state.gates[5];
      state.plane.x = gate.x; state.plane.z = gate.z;
      aimAt(state.plane, gate, 300, 6);
      airborne(state, 58, 0.86, 0.30, 0.04);
      state.plane.fuel = 44; state.plane.hull = 81; state.plane.icing = 0.48;
      state.message = 'WHITEOUT CROWN — instruments only'; state.messageUntil = 999;
      return state;
    },
    // Cargo run: drop beacon ahead under the aurora, crate on the rack.
    drop() {
      const state = startSortie(career, 11);
      state.gateIndex = state.gates.length; state.gatesHit = state.gates.length;
      state.score = 1610; state.sortieTime = 128; state.time = 128;
      state.plane.x = state.target.x; state.plane.z = state.target.z;
      aimAt(state.plane, { ...state.target, y: state.target.y + 130 }, 480, 4);
      airborne(state, 54, 0.62, 0.12, -0.03);
      state.plane.fuel = 58; state.plane.hull = 97;
      state.message = 'Release cargo over the beacon — X'; state.messageUntil = 999;
      return state;
    },
    // Final approach: lit strip ahead, flaps down, S-rating on the line.
    approach() {
      const state = startSortie(career, 14);
      state.gateIndex = state.gates.length; state.gatesHit = state.gates.length;
      state.centerHits = 4; state.score = 3420; state.sortieTime = 252; state.time = 252;
      const strip = stripById(state.sortie.to);
      const bench = stripBenchHeight(strip);
      const p = state.plane;
      p.heading = strip.heading + 0.02;
      p.x = strip.x - Math.sin(strip.heading) * 620 + Math.cos(strip.heading) * 18;
      p.z = strip.z - Math.cos(strip.heading) * 620 - Math.sin(strip.heading) * 18;
      p.y = bench + 64;
      airborne(state, 41, 0.34, -0.06, -0.05);
      p.gear = true; p.flap = 1; p.vy = -2.6;
      p.fuel = 23; p.hull = 88; p.icing = 0.18;
      state.message = 'Final approach — Crown Relay, wind calm in the lee';
      state.messageUntil = 999;
      return state;
    },
  };
  const make = scenes[name] || scenes.cover;
  const state = make();
  state.mode = 'fly';
  state.objectiveText = '';
  return state;
}

export const SHOT_NAMES = ['cover', 'storm', 'drop', 'approach'];
