// HEAVYWING entry point: contract board (1,584 sorties), hangar (6
// aircraft), refit shop (84 refits), the flight loop where the feed valve
// and dump vents are flown every second, debrief, pause, ?shot= scenes.
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { renderScene } from './render.js';
import {
  drawHud, drawBoard, drawHangar, drawShop, drawDebrief, drawPause,
} from './hud.js';
import {
  loadCareer, startSortie, stepObjectives, releaseCargo, finishSortie,
  buyRefit, buyOrSelectAircraft, nearDestination, saveCareer,
} from './missions.js';
import { stepAircraft, imbalance } from './aircraft.js';
import { shotState } from './shots.js';
import { SORTIES, REFITS, AIRCRAFT } from './config.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const input = makeInput(canvas);
const audio = makeAudio();
const career = loadCareer();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let mode = 'board';           // board | hangar | shop | fly | debrief | pause
let cursor = 0;
let hangarCursor = Math.max(0, AIRCRAFT.findIndex((a) => a.id === career.aircraft));
let shopCursor = 0;
let state = null;
let result = null;
let lastSortie = 0;
let lastFeed = null;
let starveWarned = false;

if (shotName) {
  state = shotState(career, shotName);
  stepObjectives(state, 0);
  mode = 'fly';
}

function beginSortie(index) {
  lastSortie = index;
  state = startSortie(career, index);
  stepObjectives(state, 0);
  lastFeed = state.plane.feed;
  starveWarned = false;
  mode = 'fly';
  audio.unlock();
}

function handleBoardKeys() {
  if (input.take('arrowdown') || input.take('s')) cursor = Math.min(SORTIES.length - 1, cursor + 1);
  if (input.take('arrowup') || input.take('w')) cursor = Math.max(0, cursor - 1);
  if (input.take('pagedown')) cursor = Math.min(SORTIES.length - 1, cursor + 132);
  if (input.take('pageup')) cursor = Math.max(0, cursor - 132);
  if (input.take('a')) mode = 'hangar';
  if (input.take('t')) mode = 'shop';
  if (input.take('enter')) beginSortie(cursor);
}

function handleHangarKeys() {
  if (input.take('arrowright') || input.take('d')) hangarCursor = Math.min(AIRCRAFT.length - 1, hangarCursor + 1);
  if (input.take('arrowleft')) hangarCursor = Math.max(0, hangarCursor - 1);
  if (input.take('arrowdown') || input.take('s')) hangarCursor = Math.min(AIRCRAFT.length - 1, hangarCursor + 3);
  if (input.take('arrowup') || input.take('w')) hangarCursor = Math.max(0, hangarCursor - 3);
  if (input.take('enter')) buyOrSelectAircraft(career, hangarCursor);
  if (input.take('a') || input.take('escape')) mode = 'board';
}

function handleShopKeys() {
  if (input.take('arrowdown') || input.take('s')) shopCursor = Math.min(REFITS.length - 1, shopCursor + 1);
  if (input.take('arrowup') || input.take('w')) shopCursor = Math.max(0, shopCursor - 1);
  if (input.take('pagedown')) shopCursor = Math.min(REFITS.length - 1, shopCursor + 12);
  if (input.take('pageup')) shopCursor = Math.max(0, shopCursor - 12);
  if (input.take('enter')) buyRefit(career, shopCursor);
  if (input.take('t') || input.take('escape')) mode = 'board';
}

function handleFlightKeys() {
  const plane = state.plane;
  if (input.take('f')) {
    plane.flap = plane.flap > 0.5 ? 0 : 1;
    state.message = plane.flap ? 'Flaps down — slower, steadier' : 'Flaps up';
    state.messageUntil = state.time + 2;
  }
  if (input.take('g')) {
    plane.gear = !plane.gear;
    state.message = plane.gear ? 'Gear down' : 'Gear retracted — less drag';
    state.messageUntil = state.time + 2;
  }
  if (input.take('v')) {
    plane.crossfeed = !plane.crossfeed;
    state.message = plane.crossfeed
      ? (state.stats.pump > 0 ? 'Crossfeed pump on — creeping to balance'
        : 'Crossfeed on, but no pump fitted (refit shop)')
      : 'Crossfeed off';
    state.messageUntil = state.time + 2.4;
    audio.valve();
  }
  if (input.take('x') && releaseCargo(state)) audio.drop();
  if (input.take('m')) audio.toggleMute();
  if (input.take('p')) mode = 'pause';
  if (input.take('escape')) mode = 'board';
  if (input.take('r') && plane.crashed) beginSortie(lastSortie);
}

function stepFlight(dt) {
  state.time += dt;
  state.env.time = state.time;
  const before = { x: state.plane.x, z: state.plane.z };
  const outcome = stepAircraft(state.plane, input.poll(), dt, state.env,
    state.stats, state.aircraft, state.fault);
  career.totals.distanceM += Math.hypot(state.plane.x - before.x, state.plane.z - before.z);
  if (state.plane.feed !== lastFeed) {
    lastFeed = state.plane.feed;
    audio.valve();
    state.message = `Feeding ${lastFeed === 'L' ? 'LEFT' : 'RIGHT'} — Δ ${Math.round(imbalance(state.plane))}`;
    state.messageUntil = state.time + 1.8;
  }
  if (state.plane.starved && !starveWarned) {
    starveWarned = true;
    audio.warn();
    state.message = `Feed tank dry — switch to ${state.plane.feed === 'L' ? 'RIGHT (E)' : 'LEFT (Q)'}!`;
    state.messageUntil = state.time + 3.5;
  }
  if (!state.plane.starved) starveWarned = false;
  for (const event of stepObjectives(state, dt)) {
    if (event === 'gate' || event === 'center' || event === 'drop-hit') audio.gate();
    if (event === 'drop-miss') audio.warn();
  }
  audio.update(state.plane.throttle, state.plane.speed, state.plane.airborne,
    state.plane.starved, !!state.plane.dumping);
  if (outcome && outcome.touchdown) {
    const landing = outcome.touchdown;
    state.landing = landing;
    audio.land(landing.grade);
    if (landing.crashed) audio.crash();
    const gatesDone = state.gateIndex >= state.gates.length;
    if (landing.crashed || (gatesDone && nearDestination(state))) {
      result = finishSortie(career, state, landing);
      mode = 'debrief';
    } else {
      state.message = `Touchdown ${landing.grade} — sink ${landing.sink.toFixed(1)} m/s, Δ ${Math.round(landing.imbalance)}. `
        + (gatesDone ? 'Wrong strip: take off and find the lit one.'
          : 'Not done yet: throttle up and fly the gates.');
      state.messageUntil = state.time + 5;
      state.score += { S: 220, A: 150, B: 90, C: 40 }[landing.grade] || 0;
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === 'board') {
    if (!state) { state = shotState(career, 'cover'); stepObjectives(state, 0); }
    state.time += dt * 0.25; state.env.time = state.time;
    state.plane.heading += dt * 0.012;
    renderScene(ctx, W, H, state);
    drawBoard(ctx, W, H, career, cursor);
    handleBoardKeys();
  } else if (mode === 'hangar') {
    renderScene(ctx, W, H, state);
    drawHangar(ctx, W, H, career, hangarCursor);
    handleHangarKeys();
  } else if (mode === 'shop') {
    renderScene(ctx, W, H, state);
    drawShop(ctx, W, H, career, shopCursor);
    handleShopKeys();
  } else if (mode === 'fly') {
    if (!shotName) { handleFlightKeys(); stepFlight(dt); }
    else { state.time += dt; state.env.time = state.time; state.plane.propPhase += dt * 30; }
    renderScene(ctx, W, H, state);
    drawHud(ctx, W, H, state);
  } else if (mode === 'pause') {
    renderScene(ctx, W, H, state);
    drawHud(ctx, W, H, state);
    drawPause(ctx, W, H);
    if (input.take('p')) mode = 'fly';
    if (input.take('escape')) mode = 'board';
    if (input.take('m')) audio.toggleMute();
  } else if (mode === 'debrief') {
    renderScene(ctx, W, H, state);
    drawHud(ctx, W, H, state);
    drawDebrief(ctx, W, H, result, career);
    if (input.take('enter') || input.take('escape')) { mode = 'board'; saveCareer(career); }
    if (input.take('r')) beginSortie(lastSortie);
  }
  input.clearPressed();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
