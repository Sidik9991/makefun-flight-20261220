// AURORA FREIGHT entry point: career board, refit shop, the flight loop,
// debrief, pause, and deterministic ?shot= scenes for screenshots.
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { renderScene } from './render.js';
import { drawHud, drawBoard, drawShop, drawDebrief, drawPause } from './hud.js';
import {
  loadCareer, startSortie, stepObjectives, releaseCargo, finishSortie,
  buyRefit, nearDestination, saveCareer,
} from './missions.js';
import { stepAircraft } from './aircraft.js';
import { shotState } from './shots.js';
import { SORTIES, REFITS } from './config.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const input = makeInput(canvas);
const audio = makeAudio();
const career = loadCareer();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let mode = 'board';           // board | shop | fly | debrief | pause
let cursor = Math.min(career.unlocked, SORTIES.length - 1);
let shopCursor = 0;
let state = null;
let result = null;
let lastSortie = cursor;

if (shotName) {
  state = shotState(career, shotName);
  stepObjectives(state, 0);
  mode = 'fly';
}

function beginSortie(index) {
  lastSortie = index;
  state = startSortie(career, index);
  stepObjectives(state, 0);
  mode = 'fly';
  audio.unlock();
}

function handleBoardKeys() {
  if (input.take('arrowdown') || input.take('s')) cursor = Math.min(SORTIES.length - 1, cursor + 1);
  if (input.take('arrowup') || input.take('w')) cursor = Math.max(0, cursor - 1);
  if (input.take('t')) mode = 'shop';
  if (input.take('enter') && cursor <= career.unlocked) beginSortie(cursor);
}

function handleShopKeys() {
  if (input.take('arrowdown') || input.take('s')) shopCursor = Math.min(REFITS.length - 1, shopCursor + 1);
  if (input.take('arrowup') || input.take('w')) shopCursor = Math.max(0, shopCursor - 1);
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
    state.message = plane.gear ? 'Skis down' : 'Skis retracted — less drag';
    state.messageUntil = state.time + 2;
  }
  if (input.take('x') && releaseCargo(state)) audio.drop();
  if (input.take('l')) {
    state.env.lightBoost = state.env.lightBoost > 1.2 ? 1 : 1.8;
    state.message = state.env.lightBoost > 1.2 ? 'Floodlights on' : 'Floodlights off';
    state.messageUntil = state.time + 2;
  }
  if (input.take('m')) audio.toggleMute();
  if (input.take('p')) mode = 'pause';
  if (input.take('escape')) mode = 'board';
  if (input.take('r') && plane.crashed) beginSortie(lastSortie);
}

function stepFlight(dt) {
  state.time += dt;
  state.env.time = state.time;
  const before = { x: state.plane.x, z: state.plane.z };
  const outcome = stepAircraft(state.plane, input.poll(), dt, state.env, state.stats);
  career.totals.distanceM += Math.hypot(state.plane.x - before.x, state.plane.z - before.z);
  for (const event of stepObjectives(state, dt)) {
    if (event === 'gate' || event === 'center') audio.gate();
    if (event === 'drop-hit') audio.gate();
    if (event === 'drop-miss') audio.warn();
  }
  audio.update(state.plane.throttle, state.plane.speed, state.plane.airborne);
  if (state.plane.fuel < 15 && Math.floor(state.time) !== Math.floor(state.time - dt)) audio.warn();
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
      state.message = `Touchdown ${landing.grade} — sink ${landing.sink.toFixed(1)} m/s. ` +
        (gatesDone ? 'Wrong strip: take off and find the lit one.' : 'Not done yet: throttle up and fly the gates.');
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
