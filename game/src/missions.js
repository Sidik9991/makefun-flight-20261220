// Career and sortie logic: objectives per kind (gates, cargo drop, survey
// line, far-strip landing), scoring, contracts and local persistence.
import { SORTIES, REFITS, CONTRACTS, STORM_FRONTS } from './config.js';
import { buildGates, dropTarget, stripById, regionById, stripBenchHeight } from './world.js';
import { freshAircraft, refitStats } from './aircraft.js';
import { clamp } from './rng.js';

const SAVE_KEY = 'aurora-freight-career-v1';

export function freshCareer() {
  return {
    credits: 650, unlocked: 0, cleared: new Set(), best: {},
    refits: new Set(), contracts: new Set(),
    totals: { gates: 0, centerGates: 0, sLandings: 0, flightSec: 0, distanceM: 0 },
  };
}

export function loadCareer() {
  const career = freshCareer();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return career;
    const data = JSON.parse(raw);
    career.credits = data.credits ?? career.credits;
    career.unlocked = data.unlocked ?? 0;
    career.cleared = new Set(data.cleared || []);
    career.best = data.best || {};
    career.refits = new Set(data.refits || []);
    career.contracts = new Set(data.contracts || []);
    Object.assign(career.totals, data.totals || {});
  } catch { /* a corrupt save starts a fresh career, never a crash */ }
  return career;
}

export function saveCareer(career) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      credits: career.credits, unlocked: career.unlocked,
      cleared: [...career.cleared], best: career.best,
      refits: [...career.refits], contracts: [...career.contracts],
      totals: career.totals,
    }));
  } catch { /* private mode: the career simply does not persist */ }
}

export function ownedRefits(career) { return REFITS.filter((r) => career.refits.has(r.id)); }

export function startSortie(career, index) {
  const sortie = SORTIES[index];
  const stats = refitStats(ownedRefits(career));
  const from = stripById(sortie.from);
  const plane = freshAircraft(from, stripBenchHeight(from));
  plane.fuel = 100 * stats.fuel;
  plane.hull = 100 * stats.hull;
  const region = regionById(sortie.region);
  const storm = sortie.storm >= 0 ? STORM_FRONTS[sortie.storm] : null;
  const env = {
    dawn: region.dawn, time: 0,
    wind: storm ? storm.wind : 3.5, gust: storm ? storm.gust : 1.6,
    windDir: 2.2 + index * 0.37, icing: storm ? storm.icing : 0.06,
    visibility: storm ? storm.visibility : 0.96,
    snow: storm ? 0.55 + storm.icing * 0.45 : 0.10,
    stormName: storm ? storm.name : null,
    lightBoost: stats.lights,
  };
  return {
    mode: 'fly', sortie, sortieIndex: index, plane, env, stats,
    gates: buildGates(sortie), gateIndex: 0,
    target: sortie.kind === 'drop' ? dropTarget(sortie) : null,
    cargoAboard: sortie.kind === 'drop', dropped: null,
    score: 0, credits: career.credits, sortieTime: 0, time: 0,
    message: `${sortie.name} — ${sortie.note}`, messageUntil: 7,
    objectiveText: '', objectiveDist: '', landing: null, surveyHeld: 0,
    gatesHit: 0, centerHits: 0, finished: false,
    activeStripIds: [sortie.from, sortie.to],
  };
}

function dist3(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

export function objectiveOf(state) {
  const { sortie, gates, gateIndex, plane, target } = state;
  if (gateIndex < gates.length) {
    const gate = gates[gateIndex];
    return {
      text: `Thread gate ${gateIndex + 1} of ${gates.length}`,
      dist: `${Math.round(dist3(plane, gate))} m`,
      point: gate,
    };
  }
  if (sortie.kind === 'drop' && state.cargoAboard) {
    return {
      text: 'Release cargo over the beacon — X',
      dist: `${Math.round(Math.hypot(plane.x - target.x, plane.z - target.z))} m`,
      point: target,
    };
  }
  const to = stripById(sortie.to);
  const verb = sortie.kind === 'land' ? 'Land at' : sortie.kind === 'survey' ? 'Bring her home to' : 'Land at';
  return {
    text: `${verb} ${to.name}`,
    dist: `${Math.round(Math.hypot(plane.x - to.x, plane.z - to.z))} m`,
    point: { x: to.x, z: to.z, y: stripBenchHeight(to) },
  };
}

// Returns event strings for audio/messages: gate, center, drop, survey.
export function stepObjectives(state, dt) {
  const events = [];
  const { plane, gates, sortie } = state;
  state.sortieTime += dt;
  if (state.gateIndex < gates.length && plane.airborne) {
    const gate = gates[state.gateIndex];
    const d = dist3(plane, gate);
    if (d < gate.radius) {
      state.gateIndex++; state.gatesHit++;
      const center = d < 14;
      if (center) state.centerHits++;
      state.score += center ? 260 : 170;
      state.message = center ? `Gate ${state.gateIndex} — dead center! +260`
        : `Gate ${state.gateIndex} threaded +170`;
      state.messageUntil = state.time + 2.6;
      events.push(center ? 'center' : 'gate');
    }
  }
  if (sortie.kind === 'survey' && state.gateIndex >= gates.length && plane.airborne) {
    const agl = plane.y - (state.target ? state.target.y : 0);
    if (plane.y < 330) {
      state.surveyHeld += dt;
      state.score += Math.round(dt * 22);
      if (state.surveyHeld > 1 && Math.floor(state.surveyHeld) !== Math.floor(state.surveyHeld - dt)) {
        state.message = `Photo line held ${Math.floor(state.surveyHeld)}s — keep her low`;
        state.messageUntil = state.time + 1.4;
      }
    }
    void agl;
  }
  if (state.dropped && !state.dropped.landed) {
    const c = state.dropped;
    c.vy -= 9.8 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    if (c.y <= c.groundY) {
      c.landed = true;
      c.miss = Math.hypot(c.x - state.target.x, c.z - state.target.z);
      const window = state.target.radius * state.stats.cargo;
      c.hit = c.miss <= window;
      state.score += c.hit ? Math.max(240, 700 - Math.round(c.miss * 4)) : 60;
      state.message = c.hit ? `Cargo down ${Math.round(c.miss)} m from the beacon!`
        : `Cargo missed by ${Math.round(c.miss)} m — land and finish anyway`;
      state.messageUntil = state.time + 4;
      events.push(c.hit ? 'drop-hit' : 'drop-miss');
    }
  }
  const obj = objectiveOf(state);
  state.objectiveText = obj.text;
  state.objectiveDist = obj.dist;
  return events;
}

export function releaseCargo(state) {
  if (!state.cargoAboard || !state.plane.airborne) return false;
  const p = state.plane;
  state.cargoAboard = false;
  state.dropped = {
    x: p.x, y: p.y - 3, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.92,
    vz: Math.cos(p.heading) * p.speed * 0.92,
    vy: p.vy * 0.6, landed: false, hit: false, miss: 0,
    groundY: state.target.y,
  };
  state.message = 'Cargo away!';
  state.messageUntil = state.time + 2;
  return true;
}

export function nearDestination(state) {
  const to = stripById(state.sortie.to);
  const along = (state.plane.x - to.x) * Math.sin(to.heading)
    + (state.plane.z - to.z) * Math.cos(to.heading);
  const side = (state.plane.x - to.x) * Math.cos(to.heading)
    - (state.plane.z - to.z) * Math.sin(to.heading);
  return Math.abs(along) < to.length / 2 + 60 && Math.abs(side) < 90;
}

export function finishSortie(career, state, landing) {
  const { sortie, plane } = state;
  const gatesDone = state.gateIndex >= state.gates.length;
  const dropOk = sortie.kind !== 'drop' || (state.dropped && state.dropped.landed && state.dropped.hit);
  const success = !landing.crashed && gatesDone && dropOk && nearDestination(state);
  const timeBonus = success ? Math.max(0, Math.round((sortie.par - state.sortieTime) * 4)) : 0;
  const landingBonus = { S: 500, A: 340, B: 200, C: 90, CRASH: 0 }[landing.grade] || 0;
  const hullBonus = success ? Math.round(plane.hull * 2.2) : 0;
  const fuelBonus = success ? Math.round(plane.fuel * 1.4) : 0;
  const pay = success ? sortie.pay : Math.round(sortie.pay * 0.18);
  const total = state.score + timeBonus + landingBonus + hullBonus + fuelBonus;
  if (success) {
    career.cleared.add(state.sortieIndex);
    career.unlocked = Math.max(career.unlocked, Math.min(SORTIES.length - 1, state.sortieIndex + 1));
    const prev = career.best[state.sortieIndex];
    if (!prev || total > prev) career.best[state.sortieIndex] = total;
  }
  career.credits += pay;
  career.totals.gates += state.gatesHit;
  career.totals.centerGates += state.centerHits;
  if (landing.grade === 'S') career.totals.sLandings++;
  career.totals.flightSec += state.sortieTime;
  const newContracts = awardContracts(career, state, landing, success);
  saveCareer(career);
  return {
    success,
    title: landing.crashed ? 'DOWN IN THE SNOW' : success ? 'SORTIE COMPLETE' : 'SORTIE INCOMPLETE',
    sortieName: sortie.name,
    lines: [
      ['Gates threaded', `${state.gatesHit}/${state.gates.length}`],
      ['Landing rating', `${landing.grade} · sink ${landing.sink.toFixed(1)} m/s`],
      ['Time', `${Math.floor(state.sortieTime / 60)}:${String(Math.floor(state.sortieTime % 60)).padStart(2, '0')} · par ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}`],
      ['Hull / fuel left', `${Math.round(plane.hull)} / ${Math.round(plane.fuel)}`],
      ['Score', total.toLocaleString('en-US')],
      ['Pay', `+${pay} cr`],
    ],
    newContracts,
  };
}

function awardContracts(career, state, landing, success) {
  const t = career.totals, plane = state.plane;
  const checks = {
    'first-flight': success,
    'gate-runner': t.gates >= 25, 'gate-ace': t.gates >= 75,
    'dead-center': t.centerGates >= 10,
    'soft-hands': landing.grade === 'S', 'greased': t.sLandings >= 5,
    'storm-rider': success && state.env.stormName !== null,
    'whiteout': success && state.env.stormName === 'WHITEOUT CROWN',
    'fuel-miser': success && plane.fuel >= 40,
    'on-fumes': success && plane.fuel < 6,
    'untouched': success && plane.hull >= 100 * state.stats.hull - 0.5,
    'scarred': success && plane.hull < 35,
    'sharpshooter': !!(state.dropped && state.dropped.hit && state.dropped.miss <= 25),
    'photo-finish': success && state.sortie.kind === 'survey',
    'fjord-hand': [0, 1, 2, 3, 4].every((i) => career.cleared.has(i)),
    'shelf-hand': [5, 6, 7, 8, 9].every((i) => career.cleared.has(i)),
    'aurora-hand': [10, 11, 12, 13, 14].every((i) => career.cleared.has(i)),
    'full-refit': career.refits.size >= 5, 'showroom': career.refits.size >= 10,
    'night-owl': t.flightSec >= 1800, 'long-haul': t.distanceM >= 60000,
    'rich': career.credits >= 8000,
  };
  const fresh = [];
  for (const contract of CONTRACTS) {
    if (checks[contract.id] && !career.contracts.has(contract.id)) {
      career.contracts.add(contract.id);
      fresh.push(contract.name);
    }
  }
  return fresh;
}

export function buyRefit(career, index) {
  const refit = REFITS[index];
  if (!refit || career.refits.has(refit.id) || career.credits < refit.cost) return false;
  career.credits -= refit.cost;
  career.refits.add(refit.id);
  saveCareer(career);
  return true;
}

export { clamp };
