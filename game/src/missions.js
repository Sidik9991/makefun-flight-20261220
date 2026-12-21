// Career and sortie logic for the 1,584-sortie contract book: twelve
// mission kinds each with its own win condition wrapped around the tank
// rule (balance the gates, land heavy, land dry, douse with the dump,
// snap the turn), plus contracts and local persistence.
import {
  SORTIES, REFITS, CONTRACTS, FRONTS, AIRCRAFT, FAULTS, kindById,
} from './config.js';
import { buildGates, dropTarget, stripById, regionById, stripBenchHeight } from './world.js';
import {
  freshAircraft, refitStats, imbalance, totalFuel, fuelFrac,
} from './aircraft.js';
import { clamp } from './rng.js';

const SAVE_KEY = 'heavywing-career-v2';

export function freshCareer() {
  return {
    credits: 900, cleared: new Set(), best: {}, kindsCleared: new Set(),
    refits: new Set(), contracts: new Set(),
    aircraftOwned: new Set(['moth']), aircraft: 'moth',
    totals: {
      gates: 0, centerGates: 0, sLandings: 0, flightSec: 0, distanceM: 0,
      dumped: 0, regionClears: { coast: 0, salt: 0, cinder: 0 },
    },
  };
}

export function loadCareer() {
  const career = freshCareer();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return career;
    const data = JSON.parse(raw);
    career.credits = data.credits ?? career.credits;
    career.cleared = new Set(data.cleared || []);
    career.best = data.best || {};
    career.kindsCleared = new Set(data.kindsCleared || []);
    career.refits = new Set(data.refits || []);
    career.contracts = new Set(data.contracts || []);
    career.aircraftOwned = new Set(data.aircraftOwned || ['moth']);
    career.aircraft = data.aircraft || 'moth';
    Object.assign(career.totals, data.totals || {});
  } catch { /* a corrupt save starts a fresh career, never a crash */ }
  return career;
}

export function saveCareer(career) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      credits: career.credits, cleared: [...career.cleared], best: career.best,
      kindsCleared: [...career.kindsCleared], refits: [...career.refits],
      contracts: [...career.contracts], aircraftOwned: [...career.aircraftOwned],
      aircraft: career.aircraft, totals: career.totals,
    }));
  } catch { /* private mode: the career simply does not persist */ }
}

export function ownedRefits(career) { return REFITS.filter((r) => career.refits.has(r.id)); }
export function aircraftOf(career) {
  return AIRCRAFT.find((a) => a.id === career.aircraft) || AIRCRAFT[0];
}

// Starting fills are part of each kind's puzzle: heavy starts brimmed, dry
// starts lean, balance/snap start lopsided on purpose.
const FILLS = {
  heavy: [0.95, 0.93], dry: [0.40, 0.36], douse: [0.88, 0.86],
  endurance: [0.58, 0.56], balance: [0.86, 0.44], snap: [0.84, 0.46],
  climb: [0.82, 0.80], slalom: [0.62, 0.58],
};

export function startSortie(career, index) {
  const sortie = SORTIES[index];
  const stats = refitStats(ownedRefits(career));
  const aircraft = aircraftOf(career);
  const from = stripById(sortie.from);
  const [fillL, fillR] = FILLS[sortie.kind] || [0.74, 0.70];
  const plane = freshAircraft(from, stripBenchHeight(from), aircraft, stats, fillL, fillR);
  const region = regionById(sortie.region);
  const front = sortie.storm >= 0 ? FRONTS[sortie.storm] : null;
  const fault = sortie.fault >= 0 ? FAULTS[sortie.fault] : null;
  const env = {
    glow: region.glow, time: 0,
    wind: front ? front.wind : 3.5, gust: front ? front.gust : 1.6,
    windDir: 2.2 + index * 0.37, grit: front ? front.grit : 0.06,
    visibility: front ? front.visibility : 0.96,
    dust: front ? 0.45 + front.grit * 0.5 : 0.08,
    stormName: front ? front.name : null,
    lightBoost: stats.lights,
  };
  return {
    mode: 'fly', sortie, sortieIndex: index, plane, env, stats, aircraft, fault,
    gates: buildGates(sortie), gateIndex: 0,
    target: (sortie.kind === 'drop' || sortie.kind === 'douse') ? dropTarget(sortie) : null,
    cargoAboard: sortie.kind === 'drop', dropped: null,
    score: 0, credits: career.credits, sortieTime: 0, time: 0,
    message: `${kindById(sortie.kind).name} — ${sortie.note}`
      + (fault ? ` Fault: ${fault.name}.` : ''),
    messageUntil: 8,
    objectiveText: '', objectiveDist: '', landing: null,
    surveyHeld: 0, balanceGates: 0, douseAmount: 0, climbReached: false,
    burnBudget: Math.round(plane.tankCap * 0.62),
    gatesHit: 0, centerHits: 0, finished: false,
    activeStripIds: [sortie.from, sortie.to],
  };
}

function dist3(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

export function kindGoal(state) {
  const p = state.plane;
  switch (state.sortie.kind) {
    case 'balance': return `balanced gates ${state.balanceGates}/${state.gates.length} · Δ ${Math.abs(Math.round(imbalance(p)))}`;
    case 'heavy': return `tanks ${Math.round(fuelFrac(p) * 100)}% — land at 65%+`;
    case 'dry': return `tanks ${Math.round(fuelFrac(p) * 100)}% — land at 22% or less`;
    case 'douse': return `doused ${Math.round(state.douseAmount)}/30 over the fire`;
    case 'endurance': return `burned ${Math.round(p.burned)}/${state.burnBudget} budget`;
    case 'snap': return `dumped ${Math.round(p.dumpedL + p.dumpedR)}/20 from one wing`;
    case 'climb': return state.climbReached ? 'altitude gate made' : `climb to ${state.gates[state.gates.length - 1].y | 0} m`;
    case 'survey': return `photo line ${Math.floor(state.surveyHeld)}s held`;
    default: return `Δ tanks ${Math.round(imbalance(p))} · feed ${p.feed === 'L' ? 'LEFT' : 'RIGHT'}`;
  }
}

export function objectiveOf(state) {
  const { sortie, gates, gateIndex, plane, target } = state;
  if (gateIndex < gates.length) {
    const gate = gates[gateIndex];
    return {
      text: `Thread gate ${gateIndex + 1} of ${gates.length}`,
      dist: `${Math.round(dist3(plane, gate))} m`, point: gate,
    };
  }
  if (sortie.kind === 'drop' && state.cargoAboard) {
    return {
      text: 'Release cargo over the beacon — X',
      dist: `${Math.round(Math.hypot(plane.x - target.x, plane.z - target.z))} m`,
      point: target,
    };
  }
  if (sortie.kind === 'douse' && state.douseAmount < 30) {
    return {
      text: 'Dump over the fire line — hold Z / C',
      dist: `${Math.round(Math.hypot(plane.x - target.x, plane.z - target.z))} m`,
      point: target,
    };
  }
  const to = stripById(sortie.to);
  return {
    text: `Land at ${to.name}`,
    dist: `${Math.round(Math.hypot(plane.x - to.x, plane.z - to.z))} m`,
    point: { x: to.x, z: to.z, y: stripBenchHeight(to) },
  };
}

// Returns event strings for audio/messages.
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
      let pts = center ? 260 : 170;
      let note = center ? 'dead center!' : 'threaded';
      if (sortie.kind === 'balance') {
        if (Math.abs(imbalance(plane)) <= 18) {
          state.balanceGates++; pts += 140; note = 'balanced! Δ within 18';
        } else note = `lopsided Δ ${Math.abs(Math.round(imbalance(plane)))} — feed the heavy side`;
      }
      state.score += pts;
      state.message = `Gate ${state.gateIndex} ${note} +${pts}`;
      state.messageUntil = state.time + 2.6;
      events.push(center ? 'center' : 'gate');
    }
  }
  if (sortie.kind === 'survey' && state.gateIndex >= gates.length && plane.airborne
      && plane.y < 340) {
    state.surveyHeld += dt;
    state.score += Math.round(dt * 22);
  }
  if (sortie.kind === 'climb' && plane.airborne
      && plane.y >= gates[gates.length - 1].y - 30 && !state.climbReached) {
    state.climbReached = true;
    state.score += 420;
    state.message = 'Altitude gate made +420 — now thread down heavy';
    state.messageUntil = state.time + 3;
    events.push('gate');
  }
  // Douse: fuel dumped while over the fire line counts, and scores by
  // how squarely it falls. The dump stream is the weapon.
  if (sortie.kind === 'douse' && plane.dumping && state.target) {
    const d = Math.hypot(plane.x - state.target.x, plane.z - state.target.z);
    if (d < state.target.radius * 1.6 && plane.airborne) {
      const rate = 15 * state.stats.dump;
      const amount = rate * dt * clamp(1.4 - d / state.target.radius, 0.25, 1.2);
      state.douseAmount += amount;
      state.score += Math.round(amount * 14);
      if (state.douseAmount >= 30 && !state.douseDone) {
        state.douseDone = true;
        state.message = 'Fire line doused! Bring her home light and lopsided';
        state.messageUntil = state.time + 3.5;
        events.push('drop-hit');
      }
    }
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

export function kindSatisfied(state) {
  const p = state.plane;
  switch (state.sortie.kind) {
    case 'drop': return !!(state.dropped && state.dropped.landed && state.dropped.hit);
    case 'survey': return state.surveyHeld >= 6;
    case 'balance': return state.balanceGates >= Math.ceil(state.gates.length * 0.6);
    case 'heavy': return fuelFrac(p) >= 0.65;
    case 'dry': return fuelFrac(p) <= 0.22;
    case 'douse': return state.douseAmount >= 30;
    case 'endurance': return p.burned <= state.burnBudget;
    case 'climb': return state.climbReached;
    case 'snap': return Math.max(p.dumpedL, p.dumpedR) >= 20;
    default: return true;
  }
}

export function finishSortie(career, state, landing) {
  const { sortie, plane } = state;
  const gatesDone = state.gateIndex >= state.gates.length;
  const success = !landing.crashed && gatesDone && kindSatisfied(state)
    && nearDestination(state);
  const timeBonus = success ? Math.max(0, Math.round((sortie.par - state.sortieTime) * 4)) : 0;
  const landingBonus = { S: 500, A: 340, B: 200, C: 90, CRASH: 0 }[landing.grade] || 0;
  const trimBonus = success && Math.abs(imbalance(plane)) <= 6 ? 380 : 0;
  const hullBonus = success ? Math.round(plane.hull * 2.2) : 0;
  const pay = success ? sortie.pay : Math.round(sortie.pay * 0.18);
  const total = state.score + timeBonus + landingBonus + trimBonus + hullBonus;
  if (success) {
    if (!career.cleared.has(state.sortieIndex)) {
      career.totals.regionClears[sortie.region]++;
    }
    career.cleared.add(state.sortieIndex);
    career.kindsCleared.add(sortie.kind);
    const prev = career.best[state.sortieIndex];
    if (!prev || total > prev) career.best[state.sortieIndex] = total;
  }
  career.credits += pay;
  career.totals.gates += state.gatesHit;
  career.totals.centerGates += state.centerHits;
  career.totals.dumped += plane.dumpedL + plane.dumpedR;
  if (landing.grade === 'S') career.totals.sLandings++;
  career.totals.flightSec += state.sortieTime;
  const newContracts = awardContracts(career, state, landing, success);
  saveCareer(career);
  return {
    success,
    title: landing.crashed ? 'DOWN ON THE SALT' : success ? 'SORTIE COMPLETE' : 'SORTIE INCOMPLETE',
    sortieName: sortie.name,
    lines: [
      ['Gates threaded', `${state.gatesHit}/${state.gates.length}`],
      ['Kind goal', kindGoal(state)],
      ['Tanks at touchdown', `L ${Math.round(plane.tankL)} · R ${Math.round(plane.tankR)} · Δ ${Math.round(imbalance(plane))}`],
      ['Landing rating', `${landing.grade} · sink ${landing.sink.toFixed(1)} m/s`],
      ['Time', `${Math.floor(state.sortieTime / 60)}:${String(Math.floor(state.sortieTime % 60)).padStart(2, '0')} · par ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}`],
      ['Score', total.toLocaleString('en-US')],
      ['Pay', `+${pay} cr`],
    ],
    newContracts,
  };
}

function awardContracts(career, state, landing, success) {
  const t = career.totals, plane = state.plane, kind = state.sortie.kind;
  const checks = {
    'first-flight': success,
    'gate-runner': t.gates >= 50, 'gate-ace': t.gates >= 200,
    'dead-center': t.centerGates >= 15,
    'soft-hands': landing.grade === 'S', 'greased': t.sLandings >= 5,
    'balanced': success && Math.abs(imbalance(plane)) <= 6,
    'heavy-hand': success && kind === 'heavy',
    'dry-hand': success && kind === 'dry',
    'douse-hand': success && kind === 'douse',
    'snap-hand': success && kind === 'snap',
    'balance-hand': success && kind === 'balance',
    'storm-rider': success && state.env.stormName !== null,
    'squall': success && state.env.stormName === 'CINDER SQUALL',
    'fault-rider': success && state.fault !== null,
    'dumper': t.dumped >= 500,
    'starved-save': success && plane.starveEvents > 0,
    'six-birds': career.aircraftOwned.size >= 6,
    'refit-12': career.refits.size >= 12,
    'refit-42': career.refits.size >= 42,
    'refit-84': career.refits.size >= 84,
    'sorties-25': career.cleared.size >= 25,
    'sorties-100': career.cleared.size >= 100,
    'kinds-12': career.kindsCleared.size >= 12,
    'coast-hand': t.regionClears.coast >= 10,
    'salt-hand': t.regionClears.salt >= 10,
    'cinder-hand': t.regionClears.cinder >= 10,
    'night-owl': t.flightSec >= 3600, 'long-haul': t.distanceM >= 150000,
    'rich': career.credits >= 20000,
    'untouched': success && plane.hull >= 100 * state.stats.hull - 0.5,
    'scarred': success && plane.hull < 35,
    'sharpshooter': !!(state.dropped && state.dropped.hit && state.dropped.miss <= 25),
    'photo-finish': success && kind === 'survey',
    'endure-hand': success && kind === 'endurance',
    'climb-hand': success && kind === 'climb',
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
  // Tiers are sequential: tier N needs tier N-1 of the same system.
  if (refit.tier > 1 && !career.refits.has(`${refit.system}-${refit.tier - 1}`)) return false;
  career.credits -= refit.cost;
  career.refits.add(refit.id);
  saveCareer(career);
  return true;
}

export function buyOrSelectAircraft(career, index) {
  const bird = AIRCRAFT[index];
  if (!bird) return false;
  if (!career.aircraftOwned.has(bird.id)) {
    if (career.credits < bird.cost) return false;
    career.credits -= bird.cost;
    career.aircraftOwned.add(bird.id);
  }
  career.aircraft = bird.id;
  saveCareer(career);
  return true;
}

export { clamp, totalFuel };
