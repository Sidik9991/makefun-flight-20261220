// Deterministic screenshot scenes: real game state posed mid-flight so
// every frame shows the tank rule at work — lopsided amber tip tanks, the
// feed side lit, spray off a dumping/leaking wing, live instruments.
import { SORTIES, FAULTS } from './config.js';
import { startSortie } from './missions.js';
import { stripById, stripBenchHeight, terrainHeight } from './world.js';

function findSortie(pred) {
  const hit = SORTIES.find(pred);
  return hit ? hit.index : 0;
}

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
  p.stallSpeed = state.aircraft.stall + 5;
  return p;
}

function tanks(state, fracL, fracR, feed) {
  const p = state.plane;
  p.tankL = p.tankCap * fracL;
  p.tankR = p.tankCap * fracR;
  p.feed = feed;
  p.trimBias = -((p.tankL - p.tankR) / p.tankCap) * 0.62;
}

export function shotState(career, name) {
  const scenes = {
    // Cover: Albatross lopsided over the coast, drinking the heavy left
    // tank down, gate ahead. L full amber, R nearly dry — rule in one look.
    cover() {
      const idx = findSortie((s) => s.kind === 'balance' && s.region === 'coast' && s.storm < 0);
      const state = startSortie({ ...career, aircraft: 'albatross' }, idx);
      state.gateIndex = 3; state.gatesHit = 3; state.centerHits = 1; state.balanceGates = 2;
      state.score = 1840; state.sortieTime = 96; state.time = 96;
      const gate = state.gates[Math.min(3, state.gates.length - 1)];
      state.plane.x = gate.x; state.plane.z = gate.z;
      aimAt(state.plane, gate, 320, 10);
      airborne(state, 66, 0.78, -0.36, 0.10);
      tanks(state, 0.94, 0.21, 'L');
      state.plane.hull = 94;
      state.message = 'Heavy LEFT — feeding LEFT to burn her level (Q/E)';
      state.messageUntil = 999;
      return state;
    },
    // Douse: dumping the right tank in a spray fan over the fire line.
    douse() {
      const idx = findSortie((s) => s.kind === 'douse' && s.region === 'salt');
      const state = startSortie({ ...career, aircraft: 'heron' }, idx);
      state.gateIndex = state.gates.length; state.gatesHit = state.gates.length;
      state.douseAmount = 19;
      state.score = 2210; state.sortieTime = 128; state.time = 128;
      state.plane.x = state.target.x; state.plane.z = state.target.z;
      aimAt(state.plane, { ...state.target, y: state.target.y + 48 }, 580, 4);
      // Offset the run so the fire line sits beside the plane, not under it.
      state.plane.x -= Math.cos(state.plane.heading) * 200;
      state.plane.z += Math.sin(state.plane.heading) * 200;
      airborne(state, 54, 0.62, 0.30, -0.03);
      tanks(state, 0.38, 0.79, 'R');
      state.plane.dumping = 'R';
      state.plane.dumpedR = 24;
      state.plane.hull = 97;
      state.message = 'Dumping RIGHT over the fire line — hold C';
      state.messageUntil = 999;
      return state;
    },
    // Leak: a faulted sortie in the front, left tank venting spray,
    // feeding right while the heavy right wing pulls her over.
    leak() {
      const idx = findSortie((s) => s.storm >= 0 && s.fault >= 0
        && FAULTS[s.fault].type === 'leakL' && FAULTS[s.fault].sev >= 2);
      const state = startSortie({ ...career, aircraft: 'heron' }, idx);
      state.gateIndex = 4; state.gatesHit = 4; state.centerHits = 2;
      state.score = 2680; state.sortieTime = 171; state.time = 171;
      const gate = state.gates[Math.min(4, state.gates.length - 1)];
      state.plane.x = gate.x; state.plane.z = gate.z;
      aimAt(state.plane, gate, 300, 6);
      airborne(state, 58, 0.86, 0.34, 0.04);
      tanks(state, 0.27, 0.83, 'R');
      state.plane.leaking = 'L';
      state.plane.hull = 81; state.plane.grit = 0.42;
      state.message = 'LEAK — left tank venting. Feed RIGHT, land soon';
      state.messageUntil = 999;
      return state;
    },
    // Heavy approach: Pelican brimmed and balanced on final, lit strip.
    approach() {
      const idx = findSortie((s) => s.kind === 'heavy' && s.region === 'cinder');
      const state = startSortie({ ...career, aircraft: 'pelican' }, idx);
      state.gateIndex = state.gates.length; state.gatesHit = state.gates.length;
      state.centerHits = 4; state.score = 3420; state.sortieTime = 252; state.time = 252;
      const strip = stripById(state.sortie.to);
      const bench = stripBenchHeight(strip);
      const p = state.plane;
      p.heading = strip.heading + 0.02;
      p.x = strip.x - Math.sin(strip.heading) * 600 + Math.cos(strip.heading) * 18;
      p.z = strip.z - Math.cos(strip.heading) * 600 - Math.sin(strip.heading) * 18;
      p.y = bench + 64;
      airborne(state, 44, 0.36, -0.05, -0.05);
      tanks(state, 0.90, 0.86, 'L');
      p.gear = true; p.flap = 1; p.vy = -2.6;
      p.hull = 88;
      state.message = 'Heavy landing — tanks 88%, trim centered, do not burn';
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

export const SHOT_NAMES = ['cover', 'douse', 'leak', 'approach'];
