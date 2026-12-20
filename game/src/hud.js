// Flight instruments and career screens: compass tape, artificial horizon,
// speed and altitude tapes, fuel/hull/throttle, route minimap, mission
// card, warnings, plus the sortie board, refit shop and debrief.
import { clamp } from './rng.js';
import { headingDeg, altitudeAgl } from './aircraft.js';
import { SORTIES, REFITS, CONTRACTS, REGIONS, STORM_FRONTS } from './config.js';
import { AIRSTRIPS } from './config.js';

const INK = '#eaf4ff', DIM = '#9db8cc', AMBER = '#ffd34d', RED = '#ff6a5e', GREEN = '#4dff9d';
const panel = (ctx, x, y, w, h, a = 0.52) => {
  ctx.fillStyle = `rgba(6,16,30,${a})`;
  ctx.strokeStyle = 'rgba(150,200,230,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
};
const text = (ctx, s, x, y, size = 14, color = INK, align = 'left', weight = 600) => {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y);
};

function compassTape(ctx, W, plane) {
  const w = 460, x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 40, 0.45);
  const hdg = headingDeg(plane);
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
  text(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + 66, 15, AMBER, 'center', 800);
}

function horizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(plane.roll * 0.9);
  const pitchOff = plane.pitch * r * 1.5;
  ctx.fillStyle = '#2d6f9e'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchOff, r * 3.2, r * 1.6);
  ctx.fillStyle = '#dfeaf2'; ctx.fillRect(-r * 1.6, pitchOff, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchOff); ctx.lineTo(r * 1.6, pitchOff); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchOff - d * r / 42, w = d % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(-w * 0.35, yy);
    ctx.moveTo(w * 0.35, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(180,220,245,0.8)'; ctx.lineWidth = 2;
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
  ctx.fillStyle = 'rgba(10,24,42,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  const fw = clamp(frac, 0, 1) * w;
  if (fw > 3) { ctx.beginPath(); ctx.roundRect(x, y, fw, 11, 5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(160,205,235,0.4)'; ctx.strokeRect(x, y, w, 11);
}

function minimap(ctx, x, y, size, state) {
  panel(ctx, x, y, size, size + 24, 0.5);
  text(ctx, 'ROUTE', x + 10, y + 17, 11, DIM, 'left', 800);
  const { plane, gates, gateIndex, target } = state;
  const scale = size / 2700, cx = x + size / 2, cy = y + 24 + size / 2;
  const plot = (wx, wz) => [cx + (wx - plane.x) * scale, cy + (wz - plane.z) * scale];
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 22, size - 8, size - 4, 8); ctx.clip();
  ctx.fillStyle = 'rgba(16,44,66,0.85)'; ctx.fillRect(x, y + 20, size, size);
  for (const strip of AIRSTRIPS) {
    const [sx, sy] = plot(strip.x, strip.z);
    ctx.fillStyle = '#cfe6f5'; ctx.fillRect(sx - 5, sy - 1.6, 10, 3.2);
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
  compassTape(ctx, W, plane);
  // Mission card, top left.
  panel(ctx, 16, 14, 330, 118, 0.55);
  text(ctx, `SORTIE ${state.sortieIndex + 1}/15 · ${sortie.region.toUpperCase()}`, 30, 38, 11, DIM, 'left', 800);
  text(ctx, sortie.name, 30, 62, 21, INK, 'left', 800);
  text(ctx, state.objectiveText, 30, 86, 13.5, AMBER, 'left', 700);
  const gatePips = gates.map((_, i) => i < gateIndex ? '●' : i === gateIndex ? '◉' : '○').join(' ');
  text(ctx, gatePips, 30, 110, 14, GREEN, 'left', 700);
  text(ctx, state.objectiveDist, 332, 110, 13, INK, 'right', 700);
  // Score card, top right.
  panel(ctx, W - 246, 14, 230, 118, 0.55);
  text(ctx, 'SCORE', W - 228, 38, 11, DIM, 'left', 800);
  text(ctx, score.toLocaleString('en-US'), W - 228, 66, 27, INK, 'left', 800);
  text(ctx, `${credits.toLocaleString('en-US')} cr`, W - 228, 92, 15, AMBER, 'left', 700);
  text(ctx, `${fmtTime(state.sortieTime)} / par ${fmtTime(sortie.par)}`, W - 228, 114, 13, DIM, 'left', 600);
  if (env.stormName) {
    text(ctx, `⚠ ${env.stormName}`, W - 32, 38, 12.5, RED, 'right', 800);
    text(ctx, `wind ${Math.round(env.wind * 3.6)} km/h`, W - 32, 58, 12, DIM, 'right', 600);
  }
  // Instruments row.
  tape(ctx, 22, H - 268, 196, plane.speed * 3.6, 20, (v) => String(v), 'KM/H', 95);
  tape(ctx, W - 96, H - 268, 196, plane.y, 50, (v) => String(v), 'ALT M', null);
  horizon(ctx, 168, H - 128, 58, plane);
  // Engine and airframe cluster, bottom left of center.
  panel(ctx, 244, H - 196, 218, 178, 0.5);
  text(ctx, 'TWIN · SKI · CARGO', 258, H - 172, 11, DIM, 'left', 800);
  bar(ctx, 258, H - 146, 190, plane.throttle, AMBER, 'THROTTLE', `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, 258, H - 112, 190, plane.fuel / (100 * stats.fuel),
    plane.fuel < 18 ? RED : GREEN, 'FUEL', `${Math.round(plane.fuel)}`);
  bar(ctx, 258, H - 78, 190, plane.hull / (100 * stats.hull),
    plane.hull < 35 ? RED : '#7fd4ff', 'HULL', `${Math.round(plane.hull)}`);
  bar(ctx, 258, H - 44, 190, plane.icing, '#cfe9ff', 'ICING', `${Math.round(plane.icing * 100)}%`);
  // Vertical speed + AGL + G readout, bottom right of center.
  panel(ctx, W - 462, H - 196, 218, 178, 0.5);
  const rows = [
    ['VERT SPEED', `${plane.vy >= 0 ? '+' : ''}${plane.vy.toFixed(1)} m/s`],
    ['AGL', `${Math.round(altitudeAgl(plane))} m`],
    ['G LOAD', `${plane.gForce.toFixed(1)} g`],
    ['FLAPS', plane.flap > 0.5 ? 'DOWN' : 'UP'],
    ['GEAR', plane.gear ? 'SKIS DOWN' : 'RETRACTED'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, W - 448, H - 162 + i * 31, 11.5, DIM, 'left', 700);
    text(ctx, v, W - 258, H - 162 + i * 31, 14.5, INK, 'right', 800);
  });
  minimap(ctx, W - 216, 146, 200, state);
  // Center warnings and transient message.
  const warnings = [];
  if (plane.airborne && plane.speed < 31) warnings.push(['STALL', RED]);
  if (plane.fuel < 15) warnings.push(['LOW FUEL', RED]);
  if (plane.icing > 0.55) warnings.push(['SEVERE ICING', '#cfe9ff']);
  if (plane.airborne && altitudeAgl(plane) < 42 && plane.vy < -4) warnings.push(['SINK RATE', AMBER]);
  warnings.slice(0, 2).forEach(([w, c], i) => {
    if (Math.sin(state.time * 7) > -0.35) {
      panel(ctx, W / 2 - 110, 132 + i * 40, 220, 34, 0.62);
      text(ctx, w, W / 2, 155 + i * 40, 17, c, 'center', 800);
    }
  });
  if (state.message && state.time < state.messageUntil) {
    panel(ctx, W / 2 - 260, 84, 520, 38, 0.58);
    text(ctx, state.message, W / 2, 109, 16, INK, 'center', 700);
  }
  text(ctx, 'WASD fly · Shift/Ctrl throttle · F flaps · G gear · X drop · B brake · P pause',
    W / 2, H - 12, 12, 'rgba(220,238,250,0.75)', 'center', 600);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawBoard(ctx, W, H, career, cursor) {
  ctx.fillStyle = 'rgba(4,10,22,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'AURORA FREIGHT', W / 2, 64, 44, INK, 'center', 900);
  text(ctx, '15 sorties · 3 regions · 3 storm fronts · 10 refits · 22 contracts',
    W / 2, 94, 16, AMBER, 'center', 700);
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · ${career.contracts.size}/22 contracts · ↑↓ choose · Enter fly · T refit shop`,
    W / 2, 120, 14, DIM, 'center', 600);
  REGIONS.forEach((region, ri) => {
    const x = 70 + ri * 400;
    text(ctx, region.name.toUpperCase(), x, 162, 15, region.tint, 'left', 800);
    const storm = STORM_FRONTS[ri];
    text(ctx, storm.name, x + 330, 162, 11.5, RED, 'right', 700);
    SORTIES.forEach((sortie, i) => {
      if (sortie.region !== region.id) return;
      const row = SORTIES.filter((s, j) => s.region === region.id && j < i).length;
      const y = 186 + row * 86;
      const done = career.cleared.has(i), locked = i > career.unlocked;
      panel(ctx, x, y, 340, 76, i === cursor ? 0.85 : 0.5);
      if (i === cursor) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(x, y, 340, 76); }
      text(ctx, `${i + 1}. ${sortie.name}`, x + 14, y + 26, 16.5, locked ? DIM : INK, 'left', 800);
      text(ctx, `${sortie.kind.toUpperCase()} · ${sortie.gates} gates · par ${fmtTime(sortie.par)} · ${sortie.pay} cr`,
        x + 14, y + 48, 12.5, AMBER, 'left', 600);
      text(ctx, done ? `✓ cleared · best ${career.best[i] || '—'}` : locked ? '🔒 clear the sortie before' : sortie.note,
        x + 14, y + 67, 11.5, done ? GREEN : DIM, 'left', 600);
    });
  });
  text(ctx, 'WASD / arrows fly · mouse hold steers · Shift throttle up · Ctrl down · X drop cargo',
    W / 2, H - 26, 13, DIM, 'center', 600);
}

export function drawShop(ctx, W, H, career, cursor) {
  ctx.fillStyle = 'rgba(4,10,22,0.82)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'REFIT SHOP', W / 2, 66, 38, INK, 'center', 900);
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · ↑↓ choose · Enter buy · T / Esc back to board`,
    W / 2, 96, 15, AMBER, 'center', 700);
  REFITS.forEach((refit, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 150 + col * 510, y = 126 + row * 104;
    const owned = career.refits.has(refit.id);
    panel(ctx, x, y, 470, 90, i === cursor ? 0.88 : 0.52);
    if (i === cursor) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.strokeRect(x, y, 470, 90); }
    text(ctx, refit.name, x + 16, y + 32, 18, owned ? GREEN : INK, 'left', 800);
    text(ctx, owned ? 'INSTALLED' : `${refit.cost} cr`, x + 454, y + 32, 15,
      owned ? GREEN : AMBER, 'right', 800);
    text(ctx, refit.blurb, x + 16, y + 58, 13.5, DIM, 'left', 600);
    text(ctx, `stat: ${refit.stat} +${Math.round(refit.delta * 100)}%`, x + 16, y + 78, 12, DIM, 'left', 600);
  });
  const done = CONTRACTS.filter((c) => career.contracts.has(c.id)).length;
  text(ctx, `Contracts ${done}/22 — ${CONTRACTS.filter((c) => !career.contracts.has(c.id))
    .slice(0, 3).map((c) => c.name).join(' · ')} …`, W / 2, H - 30, 13, DIM, 'center', 600);
}

export function drawDebrief(ctx, W, H, result, career) {
  ctx.fillStyle = 'rgba(4,10,22,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 120, 660, 460, 0.88);
  text(ctx, result.title, W / 2, 176, 34, result.success ? GREEN : RED, 'center', 900);
  text(ctx, result.sortieName, W / 2, 208, 17, AMBER, 'center', 700);
  result.lines.forEach((line, i) => {
    text(ctx, line[0], W / 2 - 270, 258 + i * 36, 15, DIM, 'left', 600);
    text(ctx, line[1], W / 2 + 270, 258 + i * 36, 15.5, INK, 'right', 800);
  });
  if (result.newContracts.length) {
    text(ctx, `★ Contract${result.newContracts.length > 1 ? 's' : ''}: ${result.newContracts.join(' · ')}`,
      W / 2, 258 + result.lines.length * 36 + 8, 15, AMBER, 'center', 800);
  }
  text(ctx, `${career.credits.toLocaleString('en-US')} cr · Enter board · R refly`,
    W / 2, 548, 14.5, DIM, 'center', 600);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(4,10,22,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 42, INK, 'center', 900);
  text(ctx, 'P resume · Esc sortie board · M mute', W / 2, H / 2 + 28, 15, DIM, 'center', 600);
}
