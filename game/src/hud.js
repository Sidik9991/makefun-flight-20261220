// Flight instruments and career screens. The tank cluster is the hero:
// two big amber level bars, the feed valve state, and a trim needle that
// leans toward the heavy wing — the same story the wingtip tanks tell.
// Gauge-lie faults corrupt these needles exactly as briefed.
import { clamp } from './rng.js';
import { headingDeg, altitudeAgl, imbalance, imbalanceNorm } from './aircraft.js';
import {
  SORTIES, REFITS, CONTRACTS, AIRCRAFT, REGIONS, kindById,
} from './config.js';
import { AIRSTRIPS } from './config.js';
import { kindGoal } from './missions.js';

const INK = '#fff4e2', DIM = '#d8bfa4', AMBER = '#ffd34d', RED = '#ff6a5e', GREEN = '#4dff9d';
const panel = (ctx, x, y, w, h, a = 0.52) => {
  ctx.fillStyle = `rgba(28,16,20,${a})`;
  ctx.strokeStyle = 'rgba(255,205,160,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
};
const text = (ctx, s, x, y, size = 14, color = INK, align = 'left', weight = 600) => {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y);
};

function compassTape(ctx, W, plane, fault) {
  const w = 460, x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 40, 0.45);
  const drift = fault && fault.type === 'compassDrift' ? fault.sev * 7 : 0;
  const hdg = headingDeg(plane) + drift;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, 40, 10); ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    let degv = Math.round((hdg + d) / 5) * 5;
    const off = (degv - hdg) * 3.1;
    degv = ((degv % 360) + 360) % 360;
    const sx = W / 2 + off;
    ctx.strokeStyle = degv % 30 === 0 ? INK : DIM; ctx.lineWidth = degv % 30 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(sx, y + 26); ctx.lineTo(sx, y + (degv % 30 === 0 ? 34 : 30)); ctx.stroke();
    if (degv % 30 === 0) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[degv] || String(degv / 10).padStart(2, '0');
      text(ctx, label, sx, y + 20, 14, degv === 0 ? AMBER : INK, 'center', 800);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, y + 40); ctx.lineTo(W / 2 + 7, y + 40);
  ctx.lineTo(W / 2, y + 49); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(((hdg % 360) + 360) % 360)).padStart(3, '0')}°`,
    W / 2, y + 66, 15, AMBER, 'center', 800);
}

function horizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(plane.roll * 0.9);
  const pitchOff = plane.pitch * r * 1.5;
  ctx.fillStyle = '#8a5a78'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchOff, r * 3.2, r * 1.6);
  ctx.fillStyle = '#e8c898'; ctx.fillRect(-r * 1.6, pitchOff, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchOff); ctx.lineTo(r * 1.6, pitchOff); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchOff - d * r / 42, w = d % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(-w * 0.35, yy);
    ctx.moveTo(w * 0.35, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,220,180,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y);
  ctx.lineTo(x - r * 0.18, y + r * 0.14); ctx.moveTo(x + r * 0.55, y);
  ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.18, y + r * 0.14); ctx.stroke();
  ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
  text(ctx, 'ATT', x, y + r + 16, 11, DIM, 'center', 700);
}

function tape(ctx, x, y, h, value, step, fmt, label, danger) {
  panel(ctx, x, y, 74, h, 0.45);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, 74, h, 10); ctx.clip();
  const center = y + h / 2;
  for (let i = -4; i <= 4; i++) {
    const v = Math.round(value / step + i) * step;
    if (v < 0) continue;
    const yy = center - (v - value) * (h / (step * 7.4));
    text(ctx, fmt(v), x + 37, yy + 5, 13, danger && v <= danger ? RED : DIM, 'center', 700);
    ctx.strokeStyle = DIM; ctx.beginPath(); ctx.moveTo(x + 6, yy); ctx.lineTo(x + 16, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,211,77,0.16)';
  ctx.fillRect(x + 2, center - 15, 70, 30);
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6; ctx.strokeRect(x + 2, center - 15, 70, 30);
  text(ctx, fmt(Math.round(value)), x + 37, center + 6, 17, AMBER, 'center', 800);
  text(ctx, label, x + 37, y + h + 17, 11, DIM, 'center', 700);
}

function bar(ctx, x, y, w, frac, color, label, valueText) {
  text(ctx, label, x, y - 5, 11, DIM, 'left', 700);
  text(ctx, valueText, x + w, y - 5, 11, INK, 'right', 700);
  ctx.fillStyle = 'rgba(40,22,18,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  const fw = clamp(frac, 0, 1) * w;
  if (fw > 3) { ctx.beginPath(); ctx.roundRect(x, y, fw, 11, 5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,205,160,0.4)'; ctx.strokeRect(x, y, w, 11);
}

// Displayed tank values: gauge-lie faults read high, as briefed.
function shownTanks(state) {
  const p = state.plane, f = state.fault;
  let L = p.tankL, R = p.tankR;
  if (f && f.type === 'gaugeLieL') L = Math.min(p.tankCap, L + f.sev * 9);
  if (f && f.type === 'gaugeLieR') R = Math.min(p.tankCap, R + f.sev * 9);
  return { L, R };
}

function tankCluster(ctx, x, y, state) {
  const p = state.plane;
  const { L, R } = shownTanks(state);
  panel(ctx, x, y, 300, 178, 0.55);
  text(ctx, `${state.aircraft.name.toUpperCase()} · WING TANKS`, x + 14, y + 24, 11, DIM, 'left', 800);
  // Two vertical amber columns, feed side lit, dump side flashing.
  for (const [side, val, cx] of [['L', L, x + 62], ['R', R, x + 238]]) {
    const top = y + 44, h = 92, w = 54;
    ctx.fillStyle = 'rgba(40,22,18,0.8)';
    ctx.beginPath(); ctx.roundRect(cx - w / 2, top, w, h, 9); ctx.fill();
    const frac = clamp(val / p.tankCap, 0, 1);
    const grad = ctx.createLinearGradient(0, top + h, 0, top);
    grad.addColorStop(0, '#c96a12'); grad.addColorStop(0.6, '#ffb02e'); grad.addColorStop(1, '#ffd98a');
    ctx.fillStyle = grad;
    if (frac > 0.02) {
      ctx.beginPath();
      ctx.roundRect(cx - w / 2 + 3, top + h - frac * (h - 6) - 3, w - 6, frac * (h - 6), 7);
      ctx.fill();
    }
    const feedHere = p.feed === side;
    ctx.strokeStyle = feedHere ? '#ffe9a8' : 'rgba(255,220,180,0.5)';
    ctx.lineWidth = feedHere ? 3 : 1.6;
    if (feedHere) { ctx.shadowColor = '#ffb02e'; ctx.shadowBlur = 10; }
    ctx.beginPath(); ctx.roundRect(cx - w / 2, top, w, h, 9); ctx.stroke();
    ctx.shadowBlur = 0;
    text(ctx, `${side} ${Math.round(val)}`, cx, top + h / 2 + 7, 20, '#2a1a08', 'center', 900);
    text(ctx, feedHere ? '▼ FEED' : side === 'L' ? 'Q feed' : 'E feed',
      cx, top - 8, 11.5, feedHere ? AMBER : DIM, 'center', 800);
    const dumping = p.dumping === side || p.dumping === 'B';
    const leaking = p.leaking === side;
    text(ctx, dumping ? 'DUMPING' : leaking ? 'LEAKING' : side === 'L' ? 'hold Z dump' : 'hold C dump',
      cx, top + h + 18, 11, dumping || leaking ? RED : DIM, 'center', 800);
  }
  // Trim needle between the columns: leans toward the heavy wing.
  const nx = x + 150, ny = y + 96;
  text(ctx, 'TRIM', nx, y + 52, 11, DIM, 'center', 800);
  ctx.strokeStyle = 'rgba(255,220,180,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(nx, ny, 34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    const a = Math.PI * 1.5 + t * 0.62;
    ctx.beginPath();
    ctx.moveTo(nx + Math.cos(a) * 29, ny + Math.sin(a) * 29);
    ctx.lineTo(nx + Math.cos(a) * 36, ny + Math.sin(a) * 36);
    ctx.stroke();
  }
  const imb = imbalanceNorm(p);
  const na = Math.PI * 1.5 - imb * 0.62; // heavy left: needle falls left
  ctx.strokeStyle = Math.abs(imb) > 0.42 ? RED : AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(nx, ny);
  ctx.lineTo(nx + Math.cos(na) * 32, ny + Math.sin(na) * 32); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(nx, ny, 4, 0, 7); ctx.fill();
  const heavy = Math.abs(imbalance(p)) < 6 ? 'BALANCED'
    : imbalance(p) > 0 ? `HEAVY LEFT Δ${Math.round(imbalance(p))}` : `HEAVY RIGHT Δ${Math.round(-imbalance(p))}`;
  text(ctx, heavy, nx, ny + 34, 12.5, Math.abs(imb) > 0.42 ? RED : GREEN, 'center', 900);
  text(ctx, p.crossfeed ? 'crossfeed ON (V)' : 'crossfeed off (V)', nx, ny + 52, 11, DIM, 'center', 700);
  if (p.feedPending) {
    text(ctx, `valve → ${p.feedPending === 'L' ? 'LEFT' : 'RIGHT'}…`, nx, y + 24, 11.5, AMBER, 'center', 800);
  }
}

function minimap(ctx, x, y, size, state) {
  panel(ctx, x, y, size, size + 24, 0.5);
  text(ctx, 'ROUTE', x + 10, y + 17, 11, DIM, 'left', 800);
  const { plane, gates, gateIndex, target } = state;
  const scale = size / 2700, cx = x + size / 2, cy = y + 24 + size / 2;
  const plot = (wx, wz) => [cx + (wx - plane.x) * scale, cy + (wz - plane.z) * scale];
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 22, size - 8, size - 4, 8); ctx.clip();
  ctx.fillStyle = 'rgba(30,44,52,0.88)'; ctx.fillRect(x, y + 20, size, size);
  for (const strip of AIRSTRIPS) {
    const [sx, sy] = plot(strip.x, strip.z);
    ctx.fillStyle = '#ffe9c4'; ctx.fillRect(sx - 5, sy - 1.6, 10, 3.2);
  }
  ctx.strokeStyle = 'rgba(255,211,77,0.75)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  gates.slice(gateIndex).forEach((g) => { const [gx, gy] = plot(g.x, g.z); ctx.lineTo(gx, gy); });
  if (target) { const [tx, ty] = plot(target.x, target.z); ctx.lineTo(tx, ty); }
  ctx.stroke(); ctx.setLineDash([]);
  gates.forEach((g, i) => {
    const [gx, gy] = plot(g.x, g.z);
    ctx.fillStyle = i < gateIndex ? GREEN : i === gateIndex ? AMBER : '#7fd4ff';
    ctx.beginPath(); ctx.arc(gx, gy, i === gateIndex ? 5 : 3.4, 0, 7); ctx.fill();
  });
  if (target) {
    const [tx, ty] = plot(target.x, target.z);
    ctx.strokeStyle = RED; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tx, ty, 7, 0, 7); ctx.stroke();
  }
  ctx.translate(cx, cy); ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(5.5, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-5.5, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N', x + size - 13, y + 17, 11, AMBER, 'center', 800);
}

export function drawHud(ctx, W, H, state) {
  const { plane, sortie, gateIndex, gates, score, credits, env, stats } = state;
  compassTape(ctx, W, plane, state.fault);
  panel(ctx, 16, 14, 360, 132, 0.55);
  text(ctx, `SORTIE ${state.sortieIndex + 1}/1,584 · ${kindById(sortie.kind).name.toUpperCase()} · ${sortie.region.toUpperCase()}`,
    30, 38, 11, DIM, 'left', 800);
  const shortName = sortie.name.length > 42 ? `${sortie.name.slice(0, 41)}…` : sortie.name;
  text(ctx, shortName, 30, 62, 19, INK, 'left', 800);
  text(ctx, state.objectiveText, 30, 86, 13.5, AMBER, 'left', 700);
  const gatePips = gates.map((_, i) => i < gateIndex ? '●' : i === gateIndex ? '◉' : '○').join(' ');
  text(ctx, gatePips, 30, 110, 14, GREEN, 'left', 700);
  text(ctx, state.objectiveDist, 362, 110, 13, INK, 'right', 700);
  text(ctx, kindGoal(state), 30, 132, 12.5, '#ffd98a', 'left', 700);
  panel(ctx, W - 246, 14, 230, 118, 0.55);
  text(ctx, 'SCORE', W - 228, 38, 11, DIM, 'left', 800);
  text(ctx, score.toLocaleString('en-US'), W - 228, 66, 27, INK, 'left', 800);
  text(ctx, `${credits.toLocaleString('en-US')} cr`, W - 228, 92, 15, AMBER, 'left', 700);
  text(ctx, `${fmtTime(state.sortieTime)} / par ${fmtTime(sortie.par)}`, W - 228, 114, 13, DIM, 'left', 600);
  if (env.stormName) {
    text(ctx, `⚠ ${env.stormName}`, W - 32, 38, 12.5, RED, 'right', 800);
    text(ctx, `wind ${Math.round(env.wind * 3.6)} km/h`, W - 32, 58, 12, DIM, 'right', 600);
  }
  if (state.fault) {
    panel(ctx, W - 246, 140, 230, 34, 0.6);
    text(ctx, `⚙ ${state.fault.name}`, W - 131, 162, 13, '#ffb59a', 'center', 800);
  }
  tape(ctx, 22, H - 268, 196, plane.speed * 3.6, 20, (v) => String(v), 'KM/H',
    Math.round((plane.stallSpeed || 26) * 3.6));
  tape(ctx, W - 96, H - 268, 196, plane.y, 50, (v) => String(v), 'ALT M', null);
  horizon(ctx, 168, H - 128, 58, plane);
  tankCluster(ctx, 244, H - 196, state);
  panel(ctx, W - 462, H - 196, 218, 178, 0.5);
  const rows = [
    ['THROTTLE', `${Math.round(plane.throttle * 100)}%`],
    ['VERT SPEED', `${plane.vy >= 0 ? '+' : ''}${plane.vy.toFixed(1)} m/s`],
    ['AGL', `${Math.round(altitudeAgl(plane))} m`],
    ['G LOAD', `${plane.gForce.toFixed(1)} g`],
    ['FLAPS / GEAR', `${plane.flap > 0.5 ? 'DOWN' : 'UP'} / ${plane.gear ? 'DOWN' : 'UP'}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, W - 448, H - 168 + i * 27, 11.5, DIM, 'left', 700);
    text(ctx, v, W - 258, H - 168 + i * 27, 14.5, INK, 'right', 800);
  });
  bar(ctx, W - 448, H - 30, 190, plane.hull / (100 * stats.hull),
    plane.hull < 35 ? RED : '#7fd4ff', 'HULL', `${Math.round(plane.hull)}`);
  minimap(ctx, W - 216, state.fault ? 182 : 146, 200, state);
  const warnings = [];
  if (plane.starved) warnings.push([`ENGINE STARVED — FEED ${plane.feed === 'L' ? 'RIGHT (E)' : 'LEFT (Q)'}`, RED]);
  if (plane.airborne && plane.speed < (plane.stallSpeed || 26) + 4) warnings.push(['STALL', RED]);
  if (Math.abs(imbalanceNorm(plane)) > 0.55 && plane.airborne) {
    warnings.push([imbalance(plane) > 0 ? 'HEAVY LEFT WING' : 'HEAVY RIGHT WING', AMBER]);
  }
  if (plane.tankL + plane.tankR < plane.tankCap * 0.24) warnings.push(['LOW TOTAL FUEL', RED]);
  if (plane.airborne && altitudeAgl(plane) < 42 && plane.vy < -4) warnings.push(['SINK RATE', AMBER]);
  warnings.slice(0, 2).forEach(([w, c], i) => {
    if (Math.sin(state.time * 7) > -0.35) {
      panel(ctx, W / 2 - 190, 132 + i * 40, 380, 34, 0.62);
      text(ctx, w, W / 2, 155 + i * 40, 16, c, 'center', 800);
    }
  });
  if (state.message && state.time < state.messageUntil) {
    panel(ctx, W / 2 - 258, 84, 516, 38, 0.58);
    const msg = state.message.length > 72 ? `${state.message.slice(0, 71)}…` : state.message;
    text(ctx, msg, W / 2, 109, 15.5, INK, 'center', 700);
  }
  text(ctx, 'WASD fly · Q/E feed L/R · hold Z/C dump L/R · V crossfeed · Shift/Ctrl throttle · F flaps · G gear · X drop · P pause',
    W / 2, H - 12, 12, 'rgba(255,240,220,0.8)', 'center', 600);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawBoard(ctx, W, H, career, cursor) {
  ctx.fillStyle = 'rgba(24,10,16,0.80)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'HEAVYWING', W / 2, 58, 44, INK, 'center', 900);
  text(ctx, 'she rolls toward her fuller wing tank — the engine drinks from the side you choose',
    W / 2, 86, 16, AMBER, 'center', 700);
  text(ctx, `1,584 sorties · 12 mission kinds · 6 aircraft · 84 refits · 42 faults · ${career.cleared.size} cleared · ${career.credits.toLocaleString('en-US')} cr`,
    W / 2, 110, 14.5, DIM, 'center', 700);
  text(ctx, `flying the ${AIRCRAFT.find((a) => a.id === career.aircraft).name} · ↑↓ choose · PgUp/PgDn jump 132 · Enter fly · A hangar · T refits`,
    W / 2, 132, 13.5, DIM, 'center', 600);
  const rows = 9;
  const start = clamp(cursor - 4, 0, SORTIES.length - rows);
  for (let r = 0; r < rows; r++) {
    const i = start + r, sortie = SORTIES[i];
    const y = 152 + r * 56;
    const done = career.cleared.has(i);
    panel(ctx, 150, y, W - 300, 48, i === cursor ? 0.88 : 0.5);
    if (i === cursor) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(150, y, W - 300, 48); }
    const region = REGIONS.find((rg) => rg.id === sortie.region);
    text(ctx, `${i + 1}. ${sortie.name}`, 168, y + 21, 15.5, INK, 'left', 800);
    text(ctx, `${kindById(sortie.kind).name.toUpperCase()} · ${region.name} · ${sortie.gates} gates · par ${fmtTime(sortie.par)} · ${sortie.pay} cr`
      + (sortie.storm >= 0 ? ' · FRONT' : '') + (sortie.fault >= 0 ? ' · FAULT' : '')
      + (done ? ` · ✓ best ${career.best[i] || '—'}` : ''),
    168, y + 40, 12, done ? GREEN : AMBER, 'left', 600);
  }
  text(ctx, 'Q/E choose the feed tank · hold Z/C dump a wing · V crossfeed · the heavy wing always drops',
    W / 2, H - 24, 13, DIM, 'center', 600);
}

export function drawHangar(ctx, W, H, career, cursor) {
  ctx.fillStyle = 'rgba(24,10,16,0.84)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'HANGAR — 6 AIRCRAFT', W / 2, 62, 36, INK, 'center', 900);
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · ↑↓ choose · Enter buy / fly her · A / Esc back`,
    W / 2, 92, 15, AMBER, 'center', 700);
  AIRCRAFT.forEach((bird, i) => {
    const x = 110 + (i % 3) * 370, y = 122 + Math.floor(i / 3) * 238;
    const owned = career.aircraftOwned.has(bird.id);
    const current = career.aircraft === bird.id;
    panel(ctx, x, y, 340, 216, i === cursor ? 0.9 : 0.52);
    if (i === cursor) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(x, y, 340, 216); }
    // Mini top-view with amber tip tanks sized by capacity.
    const cy = y + 78, spanPx = bird.span * 560;
    ctx.fillStyle = bird.body;
    ctx.fillRect(x + 170 - spanPx / 2, cy - 9, spanPx, 18);
    ctx.beginPath(); ctx.ellipse(x + 170, cy + 16, 17, 52, 0, 0, 7); ctx.fill();
    ctx.fillStyle = bird.accent;
    ctx.fillRect(x + 170 - spanPx * 0.22, cy + 58, spanPx * 0.44, 10);
    for (const side of [-1, 1]) {
      const tw = 34 + bird.tankCap * 0.28;
      ctx.fillStyle = bird.tank;
      ctx.beginPath();
      ctx.roundRect(x + 170 + side * spanPx * 0.42 - tw / 2, cy - 15, tw, 30, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,235,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    }
    text(ctx, bird.name, x + 170, y + 152, 18, current ? GREEN : INK, 'center', 800);
    text(ctx, owned ? (current ? 'FLYING HER' : 'OWNED') : `${bird.cost.toLocaleString('en-US')} cr`,
      x + 170, y + 176, 14, owned ? GREEN : AMBER, 'center', 800);
    text(ctx, `tanks ${bird.tankCap}/wing · stall ${bird.stall} · thrust ×${bird.thrust}`,
      x + 170, y + 198, 12, DIM, 'center', 600);
  });
  text(ctx, AIRCRAFT[cursor].blurb, W / 2, H - 30, 14, '#ffd98a', 'center', 700);
}

export function drawShop(ctx, W, H, career, cursor) {
  ctx.fillStyle = 'rgba(24,10,16,0.84)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'REFIT SHOP — 84 REFITS', W / 2, 58, 36, INK, 'center', 900);
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · ${career.refits.size}/84 owned · ↑↓ choose · Enter buy (tiers in order) · T / Esc back`,
    W / 2, 88, 14.5, AMBER, 'center', 700);
  const rows = 9;
  const start = clamp(cursor - 4, 0, REFITS.length - rows);
  for (let r = 0; r < rows; r++) {
    const i = start + r, refit = REFITS[i];
    const y = 112 + r * 56;
    const owned = career.refits.has(refit.id);
    const locked = refit.tier > 1 && !career.refits.has(`${refit.system}-${refit.tier - 1}`);
    panel(ctx, 220, y, W - 440, 48, i === cursor ? 0.9 : 0.52);
    if (i === cursor) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(220, y, W - 440, 48); }
    text(ctx, `${i + 1}. ${refit.name}`, 240, y + 21, 16, owned ? GREEN : INK, 'left', 800);
    text(ctx, owned ? 'INSTALLED' : locked ? `needs tier ${refit.tier - 1} first` : `${refit.cost} cr`,
      W - 240, y + 21, 14.5, owned ? GREEN : AMBER, 'right', 800);
    text(ctx, refit.blurb, 240, y + 40, 12.5, DIM, 'left', 600);
  }
  const done = CONTRACTS.filter((c) => career.contracts.has(c.id)).length;
  text(ctx, `Contracts ${done}/${CONTRACTS.length} — ${CONTRACTS.filter((c) => !career.contracts.has(c.id))
    .slice(0, 3).map((c) => c.name).join(' · ')} …`, W / 2, H - 26, 13, DIM, 'center', 600);
}

export function drawDebrief(ctx, W, H, result, career) {
  ctx.fillStyle = 'rgba(24,10,16,0.74)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 104, 720, 500, 0.9);
  text(ctx, result.title, W / 2, 162, 34, result.success ? GREEN : RED, 'center', 900);
  const name = result.sortieName.length > 58 ? `${result.sortieName.slice(0, 57)}…` : result.sortieName;
  text(ctx, name, W / 2, 194, 16, AMBER, 'center', 700);
  result.lines.forEach((line, i) => {
    text(ctx, line[0], W / 2 - 300, 240 + i * 36, 15, DIM, 'left', 600);
    text(ctx, line[1], W / 2 + 300, 240 + i * 36, 15.5, INK, 'right', 800);
  });
  if (result.newContracts.length) {
    text(ctx, `★ Contract${result.newContracts.length > 1 ? 's' : ''}: ${result.newContracts.join(' · ')}`,
      W / 2, 240 + result.lines.length * 36 + 10, 15, AMBER, 'center', 800);
  }
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · Enter board · R refly`,
    W / 2, 572, 14.5, DIM, 'center', 600);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(24,10,16,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 42, INK, 'center', 900);
  text(ctx, 'P resume · Esc contract board · M mute', W / 2, H / 2 + 28, 15, DIM, 'center', 600);
}
