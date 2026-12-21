// Software 3D renderer: last-light sky over teal sea and salt, heightfield
// terrain, palms and lighthouses, lit strips, gate rings, fire lines — and
// a big chase-view plane whose two transparent wingtip tanks show their
// amber fuel levels, the feed hose glowing to the side being drunk from,
// and dump/leak spray streaming off a wing. The mechanic is the picture.
import { clamp, lerp, hash2 } from './rng.js';
import { terrainHeight, terrainColor, featuresNear, stripBenchHeight } from './world.js';
import { AIRSTRIPS } from './config.js';
import { imbalanceNorm } from './aircraft.js';

const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function shade(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }
function mix(c, d, t) { return [lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)]; }

export function makeCamera(plane, time) {
  const back = 34, up = 10.5;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  return {
    x: plane.x - fx * back, z: plane.z - fz * back,
    y: plane.y + up + Math.sin(time * 0.7) * 0.25,
    heading: plane.heading, pitch: plane.pitch * 0.55 - 0.055, roll: plane.roll * 0.42,
  };
}

export function projector(cam, W, H) {
  const f = H * 1.18, cx = W / 2, cy = H * 0.52;
  const sy = Math.sin(-cam.heading), cyaw = Math.cos(-cam.heading);
  const sp = Math.sin(-cam.pitch), cp = Math.cos(-cam.pitch);
  const sr = Math.sin(-cam.roll), cr = Math.cos(-cam.roll);
  return function project(x, y, z) {
    let dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    let tx = dx * cyaw - dz * sy, tz = dx * sy + dz * cyaw;
    let ty = dy * cp - tz * sp; tz = dy * sp + tz * cp;
    const rx = tx * cr - ty * sr, ry = tx * sr + ty * cr;
    if (tz < 2.5) return null;
    return { x: cx + f * rx / tz, y: cy - f * ry / tz, z: tz, s: f / tz };
  };
}

function drawSky(ctx, W, H, cam, env, time) {
  const glow = env.glow;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.74);
  g.addColorStop(0, rgb(mix([24, 32, 78], [52, 44, 96], glow)));
  g.addColorStop(0.42, rgb(mix([74, 66, 128], [150, 84, 110], glow)));
  g.addColorStop(0.74, rgb(mix([214, 116, 84], [255, 140, 78], glow)));
  g.addColorStop(1, rgb(mix([255, 190, 120], [255, 170, 96], glow)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Early stars up top, thinning into the ember.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 120; i++) {
    const a = hash2(i, 3, 9) * Math.PI * 2;
    let rel = a - cam.heading; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > 1.15) continue;
    ctx.globalAlpha = (0.75 - glow * 0.5) * (0.3 + hash2(i, 5, 9) * 0.7);
    ctx.fillRect(W / 2 + rel * W * 0.62, hash2(i, 4, 9) * H * 0.30 + 8, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  // The sun, fat and low, with a halo the tanks catch.
  const sunRel = Math.atan2(Math.sin(2.75 - cam.heading), Math.cos(2.75 - cam.heading));
  if (Math.abs(sunRel) < 1.25) {
    const sx = W / 2 + sunRel * W * 0.62, sy = H * (0.40 - glow * 0.10);
    const halo = ctx.createRadialGradient(sx, sy, 6, sx, sy, 190);
    halo.addColorStop(0, 'rgba(255,214,140,0.85)');
    halo.addColorStop(0.35, 'rgba(255,160,90,0.38)');
    halo.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9bb'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7e0'; ctx.beginPath(); ctx.arc(sx, sy, 25, 0, 7); ctx.fill();
  }
  // Long cloud bands lit from underneath, drifting with the heading.
  for (let band = 0; band < 5; band++) {
    const baseY = H * (0.10 + band * 0.085);
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 30) {
      const t = x / W;
      const y = baseY + Math.sin(t * 4.4 + band * 1.9 + cam.heading * 1.6 + time * 0.02) * 15;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 30) {
      const t = x / W;
      const y = baseY + 17 + band * 3
        + Math.sin(t * 4.4 + band * 1.9 + cam.heading * 1.6 + time * 0.02) * 15;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${band < 2 ? '70,58,110' : '150,84,96'},${0.20 - band * 0.022})`;
    ctx.fill();
  }
}

function drawTerrain(ctx, W, H, project, cam, env) {
  const step = 100, extent = 3000;
  const ox = Math.round(cam.x / step) * step, oz = Math.round(cam.z / step) * step;
  const cells = [];
  const fog = [246, 196, 150];
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const x = ox + gx, z = oz + gz;
      const cxm = x + step / 2, czm = z + step / 2;
      const dist = Math.hypot(cxm - cam.x, czm - cam.z);
      if (dist > extent) continue;
      const ahead = (cxm - cam.x) * Math.sin(cam.heading) + (czm - cam.z) * Math.cos(cam.heading);
      if (ahead < -step * 2.2) continue;
      const h00 = terrainHeight(x, z), h10 = terrainHeight(x + step, z);
      const h01 = terrainHeight(x, z + step), h11 = terrainHeight(x + step, z + step);
      const hm = (h00 + h10 + h01 + h11) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00), Math.abs(h11 - h10)) / step;
      const p = [project(x, h00, z), project(x + step, h10, z),
                 project(x + step, h11, z + step), project(x, h01, z + step)];
      if (p.some((q) => !q)) continue;
      if (p.every((q) => q.x < -160 || q.x > W + 160 || q.y < -160 || q.y > H + 160)) continue;
      let color = terrainColor(cxm, czm, hm, slope);
      const sunFace = clamp(0.86 + (h00 - h11) / step * 0.8 + (h01 - h10) / step * 0.4, 0.5, 1.28);
      color = shade(color, sunFace);
      const fogT = clamp(dist / (extent * env.visibility), 0, 1);
      color = mix(color, fog, fogT * fogT * 0.85);
      cells.push({ p, color, depth: dist });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const cell of cells) {
    ctx.beginPath();
    ctx.moveTo(cell.p[0].x, cell.p[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(cell.p[i].x, cell.p[i].y);
    ctx.closePath();
    ctx.fillStyle = rgb(cell.color);
    ctx.fill();
    ctx.strokeStyle = rgb(cell.color, 0.55); ctx.lineWidth = 1; ctx.stroke();
  }
}

function quad(ctx, project, pts, fill) {
  const p = pts.map(([x, y, z]) => project(x, y, z));
  if (p.some((q) => !q)) return false;
  ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  return p;
}

function drawStrip(ctx, project, strip, env, time, active) {
  const bench = stripBenchHeight(strip) + 0.35;
  const fx = Math.sin(strip.heading), fz = Math.cos(strip.heading);
  const sx = Math.cos(strip.heading), sz = -Math.sin(strip.heading);
  const L = strip.length / 2, halfW = 21;
  const corner = (a, s, lift = 0) => [strip.x + fx * a + sx * s, bench + lift, strip.z + fz * a + sz * s];
  quad(ctx, project, [corner(-L, -halfW), corner(L, -halfW), corner(L, halfW), corner(-L, halfW)],
    active ? '#4a4238' : '#5a5044');
  for (let a = -L + 34; a < L - 20; a += 64) {
    quad(ctx, project, [corner(a, -1.6, 0.12), corner(a + 30, -1.6, 0.12),
      corner(a + 30, 1.6, 0.12), corner(a, 1.6, 0.12)], 'rgba(255,246,230,0.9)');
  }
  for (const end of [-L + 12, L - 12]) {
    for (let s = -15; s <= 15; s += 7.5) {
      quad(ctx, project, [corner(end - 9, s - 2, 0.12), corner(end + 9, s - 2, 0.12),
        corner(end + 9, s + 2, 0.12), corner(end - 9, s + 2, 0.12)], 'rgba(255,214,120,0.95)');
    }
  }
  for (let a = -L; a <= L; a += 58) {
    for (const s of [-halfW - 3, halfW + 3]) {
      const p = project(...corner(a, s, 1.1));
      if (!p) continue;
      const r = clamp(p.s * 1.15 * env.lightBoost, 1.2, 6);
      ctx.fillStyle = 'rgba(255,176,66,0.30)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  }
  const hut = project(...corner(-L + 70, halfW + 34, 0));
  if (hut && hut.z < 2200) {
    const w = clamp(hut.s * 15, 3, 64), h = w * 0.62;
    ctx.fillStyle = '#8a5138'; ctx.fillRect(hut.x - w / 2, hut.y - h, w, h);
    ctx.fillStyle = '#c9552e';
    ctx.beginPath(); ctx.moveTo(hut.x - w * 0.62, hut.y - h); ctx.lineTo(hut.x, hut.y - h * 1.55);
    ctx.lineTo(hut.x + w * 0.62, hut.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,206,110,${0.8 + Math.sin(time * 3) * 0.15})`;
    ctx.fillRect(hut.x - w * 0.14, hut.y - h * 0.66, w * 0.28, h * 0.34);
    // Fuel drums by the hut: this is a tank town.
    ctx.fillStyle = '#b07a45';
    for (let i = 0; i < 3; i++) ctx.fillRect(hut.x + w * 0.62 + i * w * 0.2, hut.y - h * 0.42, w * 0.16, h * 0.42);
  }
}

function drawFeature(ctx, project, f, env, time) {
  const base = project(f.x, f.h, f.z);
  if (!base || base.z > 2600) return;
  const s = base.s * f.scale;
  if (f.kind === 'palm') {
    const h = clamp(s * 16, 2, 120);
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.4, s * 0.55); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(base.x + h * 0.10, base.y - h * 0.6, base.x + h * 0.22, base.y - h);
    ctx.stroke();
    ctx.strokeStyle = '#3f7a4a'; ctx.lineWidth = Math.max(1.2, s * 0.42);
    for (let i = 0; i < 6; i++) {
      const a = -0.3 - i * 0.52;
      ctx.beginPath(); ctx.moveTo(base.x + h * 0.22, base.y - h);
      ctx.quadraticCurveTo(base.x + h * 0.22 + Math.cos(a) * h * 0.34,
        base.y - h + Math.sin(a) * h * 0.30 - h * 0.10,
        base.x + h * 0.22 + Math.cos(a) * h * 0.52,
        base.y - h + Math.sin(a) * h * 0.34 + h * 0.10);
      ctx.stroke();
    }
  } else if (f.kind === 'hut') {
    const w = clamp(s * 13, 3, 74), h = w * 0.6;
    ctx.fillStyle = '#9a6242'; ctx.fillRect(base.x - w / 2, base.y - h, w, h);
    ctx.fillStyle = '#c9552e';
    ctx.beginPath(); ctx.moveTo(base.x - w * 0.64, base.y - h); ctx.lineTo(base.x, base.y - h * 1.6);
    ctx.lineTo(base.x + w * 0.64, base.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffce6e'; ctx.fillRect(base.x - w * 0.12, base.y - h * 0.62, w * 0.24, h * 0.32);
  } else {
    const h = clamp(s * 30, 3, 170), w = h * 0.20;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#c9552e' : '#f2e7d5';
      const y0 = base.y - h * i / 4, ww = w * (1 - i * 0.13);
      ctx.fillRect(base.x - ww / 2, y0 - h / 4, ww, h / 4);
    }
    const blink = Math.sin(time * 2.4 + f.seed * 9) > 0.55;
    ctx.fillStyle = blink ? '#ffe9bb' : '#8a7a5a';
    if (blink) { ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 22; }
    ctx.beginPath(); ctx.arc(base.x, base.y - h - w * 0.2, Math.max(2, w * 0.30), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  void env;
}

function drawGate(ctx, project, gate, state, time, navBoost) {
  const center = project(gate.x, gate.y, gate.z);
  if (!center) return;
  const r = gate.radius * center.s;
  if (r < 3) return;
  const colors = { next: '#ffd34d', later: 'rgba(120,230,255,0.75)', done: 'rgba(110,255,170,0.35)' };
  ctx.save();
  ctx.strokeStyle = colors[state]; ctx.lineWidth = clamp(r * 0.055, 2, 11);
  ctx.shadowColor = colors[state]; ctx.shadowBlur = state === 'next' ? 22 * navBoost : 6;
  ctx.beginPath(); ctx.arc(center.x, center.y, r, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = colors[state];
  for (let i = 0; i < 4; i++) {
    const a = time * (state === 'next' ? 1.6 : 0.5) + i * Math.PI / 2;
    ctx.beginPath();
    ctx.arc(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r, clamp(r * 0.07, 2, 8), 0, 7);
    ctx.fill();
  }
  if (state === 'next') {
    ctx.font = `700 ${clamp(r * 0.34, 13, 34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3c4';
    ctx.fillText(String(gate.index + 1), center.x, center.y + clamp(r * 0.12, 5, 12));
  }
  ctx.restore();
}

function drawTarget(ctx, project, target, time, lightBoost, isFire) {
  const c = project(target.x, target.y + 1, target.z);
  if (!c) return;
  for (const [rr, col] of [[target.radius, 'rgba(255,90,60,0.92)'],
    [target.radius * 0.55, 'rgba(255,180,60,0.95)'],
    [target.radius * 0.22, 'rgba(255,246,220,0.95)']]) {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * Math.PI * 2;
      const p = project(target.x + Math.cos(a) * rr, target.y + 1.2, target.z + Math.sin(a) * rr);
      if (!p) continue;
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = col; ctx.lineWidth = clamp(c.s * 2.2, 2, 7); ctx.stroke();
  }
  if (isFire) {
    // A fire line: layered flame tongues and smoke the dump must drown.
    for (let i = 0; i < 26; i++) {
      const a = hash2(i, 8, 3) * Math.PI * 2, rr = hash2(i, 9, 3) * target.radius * 0.8;
      const fx = target.x + Math.cos(a) * rr, fz = target.z + Math.sin(a) * rr;
      const fh = 16 + hash2(i, 10, 3) * 34 + Math.sin(time * 7 + i * 2.1) * 7;
      const base = project(fx, target.y + 1, fz);
      const tip = project(fx, target.y + fh, fz);
      if (!base || !tip) continue;
      const w = clamp(base.s * 7, 2, 26);
      const grad = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
      grad.addColorStop(0, 'rgba(255,90,40,0.95)');
      grad.addColorStop(0.55, 'rgba(255,160,50,0.85)');
      grad.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2, base.y);
      ctx.quadraticCurveTo(base.x, (base.y + tip.y) / 2, tip.x + Math.sin(time * 5 + i) * 4, tip.y);
      ctx.quadraticCurveTo(base.x + w / 2, (base.y + tip.y) / 2, base.x + w / 2, base.y);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 7; i++) {
      const p = project(target.x + Math.sin(i * 2.4) * 30, target.y + 70 + i * 26, target.z);
      if (!p) continue;
      ctx.fillStyle = `rgba(70,58,64,${0.20 - i * 0.02})`;
      ctx.beginPath(); ctx.arc(p.x + i * 9, p.y, clamp(p.s * (10 + i * 4), 3, 34), 0, 7); ctx.fill();
    }
  }
  const beam = project(target.x, target.y + 150, target.z);
  if (beam) {
    const grad = ctx.createLinearGradient(c.x, c.y, beam.x, beam.y);
    grad.addColorStop(0, `rgba(255,140,80,${0.38 * lightBoost})`);
    grad.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.strokeStyle = grad; ctx.lineWidth = clamp(c.s * 7, 3, 26);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(beam.x, beam.y); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9d6'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(isFire ? 'FIRE — DUMP HERE' : 'DROP', c.x, c.y - 14 - Math.sin(time * 3) * 3);
}

// One transparent wingtip tank: glass capsule, amber fuel filled to its
// true level with a sloshing surface, big L/R readout. This is the game.
function drawTank(ctx, x, y, len, wid, frac, label, value, feedHere, tankColor, time, side) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(side * 0.10);
  const r = wid / 2;
  // Glass body.
  ctx.beginPath(); ctx.roundRect(-len / 2, -wid / 2, len, wid, r);
  ctx.fillStyle = 'rgba(210,235,245,0.20)'; ctx.fill();
  // Fuel: fills from the inboard end, surface sloshes against the bank.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-len / 2, -wid / 2, len, wid, r); ctx.clip();
  const fillW = len * clamp(frac, 0, 1);
  const x0 = side < 0 ? len / 2 - fillW : -len / 2;
  const slosh = Math.sin(time * 3.1 + side) * 3;
  const grad = ctx.createLinearGradient(0, -wid / 2, 0, wid / 2);
  grad.addColorStop(0, '#ffd98a'); grad.addColorStop(0.5, tankColor); grad.addColorStop(1, '#c96a12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0, -wid / 2 + slosh);
  ctx.lineTo(x0 + fillW, -wid / 2 - slosh);
  ctx.lineTo(x0 + fillW, wid / 2);
  ctx.lineTo(x0, wid / 2);
  ctx.closePath(); ctx.fill();
  // Bubbles rising through the amber.
  ctx.fillStyle = 'rgba(255,246,220,0.55)';
  for (let i = 0; i < 7; i++) {
    const bx = x0 + hash2(i, side * 3, 4) * Math.max(4, fillW);
    const by = wid / 2 - ((time * 22 + i * 17) % Math.max(8, wid));
    ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, 7); ctx.fill();
  }
  ctx.restore();
  // Hoops, glass rim, feed glow.
  ctx.strokeStyle = feedHere ? '#ffe9a8' : 'rgba(240,248,255,0.85)';
  ctx.lineWidth = feedHere ? 4 : 2.6;
  if (feedHere) { ctx.shadowColor = '#ffcf4d'; ctx.shadowBlur = 18; }
  ctx.beginPath(); ctx.roundRect(-len / 2, -wid / 2, len, wid, r); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(60,44,30,0.75)'; ctx.lineWidth = 3;
  for (const t of [-0.28, 0.28]) {
    ctx.beginPath(); ctx.moveTo(len * t, -wid / 2); ctx.lineTo(len * t, wid / 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-len * 0.18, -wid * 0.26, len * 0.20, wid * 0.13, -0.15, 0, 7); ctx.fill();
  // Readout stamped on the glass.
  ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,24,8,0.88)';
  ctx.fillText(`${label} ${Math.round(value)}`, 0, 7);
  if (feedHere) {
    ctx.font = '900 12px system-ui, sans-serif'; ctx.fillStyle = '#fff3c4';
    ctx.fillText('▼ FEED', 0, -wid / 2 - 8);
  }
  ctx.restore();
}

function drawSpray(ctx, x, y, time, side, strength, color) {
  // Dump / leak stream: a fan of droplets blown back off the wing.
  ctx.save();
  // A bright core stream plus a droplet fan, unmissable at sheet size.
  ctx.strokeStyle = color.replace('A', String(strength * 0.75));
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + side * 22, y + 62, x + side * 52, y + 148);
  ctx.stroke();
  for (let i = 0; i < 64; i++) {
    const t = ((time * 2.6 + hash2(i, side, 6)) % 1);
    const px = x + side * t * 58 + (hash2(i, 2, 6) - 0.5) * 44 * t;
    const py = y + t * 158 + (hash2(i, 3, 6) - 0.5) * 38 * t;
    ctx.fillStyle = color.replace('A', String((1 - t * 0.7) * strength));
    ctx.beginPath(); ctx.arc(px, py, 2.2 + t * 6.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawPlane(ctx, W, H, state, time) {
  const plane = state.plane, bird = state.aircraft;
  const cx = W / 2, cy = H * 0.665 + plane.pitch * -46;
  const span = W * bird.span, bodyL = H * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.88);
  const wingY = -bodyL * 0.16, tailY = bodyL * 0.46;
  const shadow = (pts, fill) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  // Gear legs and wheels.
  ctx.strokeStyle = '#2c3542'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * span * 0.10, bodyL * 0.10);
    ctx.lineTo(side * span * 0.17, bodyL * 0.34); ctx.stroke();
    ctx.fillStyle = '#232a34';
    ctx.beginPath(); ctx.ellipse(side * span * 0.17, bodyL * 0.42, 10, bodyL * 0.075, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8d4de';
    ctx.beginPath(); ctx.arc(side * span * 0.17, bodyL * 0.42, 4, 0, 7); ctx.fill();
  }
  // Tailplane and fin in accent.
  shadow([[-span * 0.21, tailY], [span * 0.21, tailY], [span * 0.16, tailY + bodyL * 0.10],
          [-span * 0.16, tailY + bodyL * 0.10]], bird.body);
  shadow([[-span * 0.21, tailY], [-span * 0.13, tailY], [-span * 0.10, tailY + bodyL * 0.10],
          [-span * 0.16, tailY + bodyL * 0.10]], bird.accent);
  shadow([[span * 0.13, tailY], [span * 0.21, tailY], [span * 0.16, tailY + bodyL * 0.10],
          [span * 0.10, tailY + bodyL * 0.10]], bird.accent);
  shadow([[-7, tailY + bodyL * 0.06], [0, tailY - bodyL * 0.30], [7, tailY + bodyL * 0.06]], bird.accent);
  // Main wing with dihedral tips.
  for (const side of [-1, 1]) {
    shadow([[side * span * 0.05, wingY - bodyL * 0.05], [side * span * 0.5, wingY - bodyL * 0.13],
            [side * span * 0.5, wingY + bodyL * 0.015], [side * span * 0.05, wingY + bodyL * 0.075]],
      side < 0 ? shadeHex(bird.body, 0.92) : bird.body);
    // Flap / aileron line; flap deflection shades the trailing edge.
    if (plane.flap > 0.5) {
      shadow([[side * span * 0.08, wingY + bodyL * 0.045], [side * span * 0.46, wingY - bodyL * 0.02],
              [side * span * 0.46, wingY + bodyL * 0.015], [side * span * 0.08, wingY + bodyL * 0.075]],
        'rgba(60,44,30,0.45)');
    }
  }
  // Feed hoses: the live one glows amber from tank to engine.
  for (const side of [-1, 1]) {
    const feedHere = (side < 0 && plane.feed === 'L') || (side > 0 && plane.feed === 'R');
    ctx.strokeStyle = feedHere ? 'rgba(255,190,70,0.95)' : 'rgba(90,70,50,0.55)';
    ctx.lineWidth = feedHere ? 5 : 3;
    if (feedHere) { ctx.shadowColor = '#ffb02e'; ctx.shadowBlur = 12; }
    ctx.beginPath();
    ctx.moveTo(side * span * 0.40, wingY - bodyL * 0.05);
    ctx.quadraticCurveTo(side * span * 0.24, wingY + bodyL * 0.055, side * span * 0.06, wingY + bodyL * 0.02);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Engines and prop discs (one or two by airframe).
  const engineXs = bird.props === 2 ? [-span * 0.235, span * 0.235] : [0];
  for (const ex of engineXs) {
    const ey = ex === 0 ? -bodyL * 0.40 : wingY + bodyL * 0.01;
    if (ex !== 0) {
      const grad = ctx.createLinearGradient(ex - 26, ey, ex + 26, ey);
      grad.addColorStop(0, '#9fb2c2'); grad.addColorStop(0.5, bird.body); grad.addColorStop(1, '#8496a8');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(ex, ey, 27, bodyL * 0.115, 0, 0, 7); ctx.fill();
      ctx.fillStyle = bird.accent;
      ctx.beginPath(); ctx.ellipse(ex, ey - bodyL * 0.085, 19, 13, 0, 0, 7); ctx.fill();
    }
    const discR = bodyL * (ex === 0 ? 0.26 : 0.21);
    const py = ex === 0 ? ey : ey - bodyL * 0.10;
    ctx.fillStyle = `rgba(255,240,220,${0.10 + plane.throttle * 0.13})`;
    ctx.beginPath(); ctx.ellipse(ex, py, discR, discR * 0.30, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(40,32,24,0.55)'; ctx.lineWidth = 4;
    for (let b = 0; b < 3; b++) {
      const a = plane.propPhase + b * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(ex, py);
      ctx.lineTo(ex + Math.cos(a) * discR, py + Math.sin(a) * discR * 0.30); ctx.stroke();
    }
    ctx.fillStyle = bird.accent;
    ctx.beginPath(); ctx.arc(ex, py, 6, 0, 7); ctx.fill();
  }
  // Fuselage, glass, cheatline, cargo crate.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, shadeHex(bird.body, 0.78));
  bodyGrad.addColorStop(0.42, bird.body);
  bodyGrad.addColorStop(1, shadeHex(bird.body, 0.72));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -bodyL * 0.52);
  ctx.bezierCurveTo(40, -bodyL * 0.46, 47, -bodyL * 0.18, 40, bodyL * 0.16);
  ctx.bezierCurveTo(34, bodyL * 0.38, 16, tailY, 0, tailY + bodyL * 0.05);
  ctx.bezierCurveTo(-16, tailY, -34, bodyL * 0.38, -40, bodyL * 0.16);
  ctx.bezierCurveTo(-47, -bodyL * 0.18, -40, -bodyL * 0.46, 0, -bodyL * 0.52);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,60,40,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  const glass = ctx.createLinearGradient(0, -bodyL * 0.5, 0, -bodyL * 0.2);
  glass.addColorStop(0, '#ffd98a'); glass.addColorStop(0.55, '#7a4a63'); glass.addColorStop(1, '#2d4a63');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -bodyL * 0.50);
  ctx.bezierCurveTo(30, -bodyL * 0.45, 36, -bodyL * 0.30, 30, -bodyL * 0.20);
  ctx.lineTo(-30, -bodyL * 0.20);
  ctx.bezierCurveTo(-36, -bodyL * 0.30, -30, -bodyL * 0.45, 0, -bodyL * 0.50);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-13, -bodyL * 0.38, 8, bodyL * 0.07, 0.4, 0, 7); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2d4a63';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(side * 33, -bodyL * 0.10 + i * bodyL * 0.11, 6.5, 9, side * 0.18, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = bird.accent; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(side * 41, -bodyL * 0.02);
    ctx.quadraticCurveTo(side * 38, bodyL * 0.22, side * 20, tailY - 4); ctx.stroke();
  }
  if (state.cargoAboard) {
    ctx.fillStyle = '#b07a45';
    ctx.fillRect(-19, bodyL * 0.20, 38, bodyL * 0.13);
    ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 3;
    ctx.strokeRect(-19, bodyL * 0.20, 38, bodyL * 0.13);
    ctx.beginPath(); ctx.moveTo(-19, bodyL * 0.20); ctx.lineTo(19, bodyL * 0.33);
    ctx.moveTo(19, bodyL * 0.20); ctx.lineTo(-19, bodyL * 0.33); ctx.stroke();
  }
  ctx.fillStyle = bird.accent; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`HW-${bird.tankCap}`, 0, bodyL * 0.155);
  // THE TANKS, last and largest, at the wingtips.
  const tankLen = span * 0.30, tankWid = bodyL * 0.21;
  const tankY = wingY - bodyL * 0.055;
  drawTank(ctx, -span * 0.415, tankY, tankLen, tankWid,
    plane.tankL / plane.tankCap, 'L', plane.tankL, plane.feed === 'L', bird.tank, time, -1);
  drawTank(ctx, span * 0.415, tankY, tankLen, tankWid,
    plane.tankR / plane.tankCap, 'R', plane.tankR, plane.feed === 'R', bird.tank, time, 1);
  // Nav lamps just outboard of the tanks.
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#ff4444' : '#2dff7a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(side * span * 0.515, tankY, 5.5, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Dump and leak spray off the guilty wing.
  if (plane.dumping === 'L' || plane.dumping === 'B') {
    drawSpray(ctx, -span * 0.45, tankY + tankWid * 0.4, time, -1, 0.85, 'rgba(255,190,90,A)');
  }
  if (plane.dumping === 'R' || plane.dumping === 'B') {
    drawSpray(ctx, span * 0.45, tankY + tankWid * 0.4, time, 1, 0.85, 'rgba(255,190,90,A)');
  }
  if (plane.leaking === 'L') drawSpray(ctx, -span * 0.45, tankY + tankWid * 0.4, time, -1, 0.85, 'rgba(255,205,120,A)');
  if (plane.leaking === 'R') drawSpray(ctx, span * 0.45, tankY + tankWid * 0.4, time, 1, 0.85, 'rgba(255,205,120,A)');
  if (Math.sin(time * 6) > 0.72) {
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(0, -bodyL * 0.05, 5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
  void imbalanceNorm;
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * f, 0, 255) | 0;
  const b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

function drawWeather(ctx, W, H, plane, env, time) {
  if (env.dust > 0.03) {
    ctx.strokeStyle = `rgba(255,224,190,${0.14 + env.dust * 0.30})`;
    ctx.lineWidth = 1.6; ctx.beginPath();
    const count = Math.floor(20 + env.dust * 100);
    for (let i = 0; i < count; i++) {
      const seed = hash2(i, Math.floor(time * 2), 31);
      const x = ((hash2(i, 1, 31) * W + time * (60 + env.wind * 22) * (0.5 + seed)) % (W + 80)) - 40;
      const y = ((hash2(i, 2, 31) * H + time * (70 + plane.speed * 2.2) * (0.4 + seed)) % (H + 60)) - 30;
      const len = 7 + plane.speed * 0.22 + env.wind;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.55, y + len * 0.4);
    }
    ctx.stroke();
  }
  if (plane.grit > 0.04) {
    const haze = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    haze.addColorStop(0, 'rgba(255,214,170,0)');
    haze.addColorStop(1, `rgba(255,214,170,${plane.grit * 0.5})`);
    ctx.fillStyle = haze; ctx.fillRect(0, 0, W, H);
  }
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(26,10,16,0.40)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

export function renderScene(ctx, W, H, state) {
  const { plane, env, time, gates, gateIndex, target, activeStripIds, stats } = state;
  const cam = makeCamera(plane, time);
  const project = projector(cam, W, H);
  drawSky(ctx, W, H, cam, env, time);
  drawTerrain(ctx, W, H, project, cam, env);
  const features = featuresNear(plane.x, plane.z, 2400)
    .map((f) => ({ f, d: Math.hypot(f.x - plane.x, f.z - plane.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { f } of features) drawFeature(ctx, project, f, env, time);
  for (const strip of AIRSTRIPS) {
    if (Math.hypot(strip.x - plane.x, strip.z - plane.z) < 3400) {
      drawStrip(ctx, project, strip, env, time, activeStripIds.includes(strip.id));
    }
  }
  if (target) drawTarget(ctx, project, target, time, stats.lights, state.sortie.kind === 'douse');
  if (state.dropped && !state.dropped.landed) {
    const c = state.dropped;
    const p = project(c.x, c.y, c.z);
    if (p) {
      const s = clamp(p.s * 7, 3, 30);
      ctx.fillStyle = '#b07a45'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.strokeStyle = '#7d5527'; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    }
  }
  gates.forEach((gate, i) => {
    drawGate(ctx, project, gate, i < gateIndex ? 'done' : i === gateIndex ? 'next' : 'later', time, stats.nav);
  });
  drawPlane(ctx, W, H, state, time);
  drawWeather(ctx, W, H, plane, env, time);
  return { cam, project };
}
