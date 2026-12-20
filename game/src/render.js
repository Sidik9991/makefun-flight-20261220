// Software 3D renderer: aurora sky, heightfield terrain, fjord water,
// pine forest, cabins, lit snow strips, gate rings and a big chase-view
// twin-prop ski plane, all projected from the same world physics uses.
import { clamp, lerp, hash2 } from './rng.js';
import { terrainHeight, terrainColor, featuresNear, stripBenchHeight } from './world.js';
import { AIRSTRIPS } from './config.js';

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
  const dawn = env.dawn;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, mix([5, 10, 34], [38, 52, 96], dawn).join ? rgb(mix([5, 10, 34], [38, 52, 96], dawn)) : '#050a22');
  g.addColorStop(0.45, rgb(mix([14, 34, 74], [96, 110, 168], dawn)));
  g.addColorStop(0.78, rgb(mix([42, 84, 110], [238, 154, 102], dawn * 0.85)));
  g.addColorStop(1, rgb(mix([90, 130, 140], [255, 196, 138], dawn)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars fade as dawn rises; positions fixed to the heading so they pan.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 190; i++) {
    const a = hash2(i, 3, 9) * Math.PI * 2;
    let rel = a - cam.heading; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > 1.15) continue;
    const sx = W / 2 + rel * W * 0.62;
    const sy = hash2(i, 4, 9) * H * 0.42 + 8;
    ctx.globalAlpha = (1 - dawn * 0.75) * (0.35 + hash2(i, 5, 9) * 0.65);
    ctx.fillRect(sx, sy, hash2(i, 6, 9) > 0.9 ? 2.4 : 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  // Moon with a pale halo, low over the highlands.
  const moonRel = Math.atan2(Math.sin(2.4 - cam.heading), Math.cos(2.4 - cam.heading));
  if (Math.abs(moonRel) < 1.2) {
    const mx = W / 2 + moonRel * W * 0.62, my = H * 0.16;
    const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    halo.addColorStop(0, 'rgba(235,244,255,0.55)'); halo.addColorStop(1, 'rgba(235,244,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef4ff'; ctx.beginPath(); ctx.arc(mx, my, 21, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(180,196,220,0.5)';
    ctx.beginPath(); ctx.arc(mx - 6, my + 4, 4.5, 0, 7); ctx.arc(mx + 7, my - 6, 3.2, 0, 7); ctx.fill();
  }
  drawAurora(ctx, W, H, cam, env, time);
}

function drawAurora(ctx, W, H, cam, env, time) {
  const strength = 1 - env.dawn * 0.55;
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const baseY = H * (0.10 + band * 0.075);
    for (let x = -40; x <= W + 40; x += 26) {
      const t = x / W;
      const y = baseY + Math.sin(t * 5.2 + time * 0.24 + band * 1.7 + cam.heading * 1.4) * 34
        + Math.sin(t * 11 + time * 0.5 + band) * 11;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 26) {
      const t = x / W;
      const y = baseY + 86 + band * 26 + Math.sin(t * 5.2 + time * 0.24 + band * 1.7 + cam.heading * 1.4) * 34
        + Math.sin(t * 13 + time * 0.62) * 16;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 130);
    const hue = band === 1 ? '150,110,255' : '64,255,178';
    grad.addColorStop(0, `rgba(${hue},${0.46 * strength})`);
    grad.addColorStop(0.55, `rgba(${hue},${0.20 * strength})`);
    grad.addColorStop(1, `rgba(${hue},0)`);
    ctx.fillStyle = grad; ctx.fill();
  }
  // Vertical rays shimmering through the brightest curtain.
  ctx.strokeStyle = `rgba(140,255,205,${0.17 * strength})`; ctx.lineWidth = 5;
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * W + Math.sin(time * 0.4 + i * 2.3) * 14;
    const y = H * 0.10 + Math.sin(i * 1.9 + time * 0.24) * 30;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 9, y + 96 + (i % 4) * 13); ctx.stroke();
  }
}

function drawTerrain(ctx, W, H, project, cam, env) {
  const step = 100, extent = 3000;
  const ox = Math.round(cam.x / step) * step, oz = Math.round(cam.z / step) * step;
  const cells = [];
  const fog = [196, 216, 232];
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const x = ox + gx, z = oz + gz;
      const cxm = x + step / 2, czm = z + step / 2;
      const dist = Math.hypot(cxm - cam.x, czm - cam.z);
      if (dist > extent) continue;
      // Skip cells behind the camera before paying for heights.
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
      const sunFace = clamp(0.82 + (h00 - h11) / step * 0.85 + (h01 - h10) / step * 0.45, 0.45, 1.3);
      color = shade(color, sunFace * (0.86 + env.dawn * 0.34));
      const fogT = clamp(dist / (extent * env.visibility), 0, 1);
      color = mix(color, fog, fogT * fogT * 0.88);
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
    active ? '#3d4f63' : '#46586c');
  // Centerline dashes and threshold bars.
  for (let a = -L + 34; a < L - 20; a += 64) {
    quad(ctx, project, [corner(a, -1.6, 0.12), corner(a + 30, -1.6, 0.12),
      corner(a + 30, 1.6, 0.12), corner(a, 1.6, 0.12)], 'rgba(240,248,255,0.85)');
  }
  for (const end of [-L + 12, L - 12]) {
    for (let s = -15; s <= 15; s += 7.5) {
      quad(ctx, project, [corner(end - 9, s - 2, 0.12), corner(end + 9, s - 2, 0.12),
        corner(end + 9, s + 2, 0.12), corner(end - 9, s + 2, 0.12)], 'rgba(255,214,120,0.9)');
    }
  }
  // Edge lights: amber beads that read through storm murk.
  for (let a = -L; a <= L; a += 58) {
    for (const s of [-halfW - 3, halfW + 3]) {
      const p = project(...corner(a, s, 1.1));
      if (!p) continue;
      const r = clamp(p.s * 1.15 * env.lightBoost, 1.2, 6);
      ctx.fillStyle = 'rgba(255,176,66,0.28)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  }
  // Windsack and a hut with a lit window beside every strip.
  const hut = project(...corner(-L + 70, halfW + 34, 0));
  if (hut && hut.z < 2200) {
    const w = clamp(hut.s * 15, 3, 64), h = w * 0.62;
    ctx.fillStyle = '#7a4632'; ctx.fillRect(hut.x - w / 2, hut.y - h, w, h);
    ctx.fillStyle = '#e8f1f8';
    ctx.beginPath(); ctx.moveTo(hut.x - w * 0.62, hut.y - h); ctx.lineTo(hut.x, hut.y - h * 1.55);
    ctx.lineTo(hut.x + w * 0.62, hut.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,196,92,${0.75 + Math.sin(time * 3) * 0.15})`;
    ctx.fillRect(hut.x - w * 0.14, hut.y - h * 0.66, w * 0.28, h * 0.34);
  }
}

function drawFeature(ctx, project, f, env) {
  const base = project(f.x, f.h, f.z);
  if (!base || base.z > 2600) return;
  const s = base.s * f.scale;
  if (f.kind === 'pine') {
    const h = clamp(s * 17, 2, 130), w = h * 0.34;
    ctx.fillStyle = '#4a3423'; ctx.fillRect(base.x - w * 0.06, base.y - h * 0.16, w * 0.12, h * 0.16);
    for (let tier = 0; tier < 3; tier++) {
      const ty = base.y - h * (0.12 + tier * 0.28), tw = w * (1 - tier * 0.26);
      ctx.fillStyle = tier === 2 ? '#2e6b4f' : '#1f4d3a';
      ctx.beginPath(); ctx.moveTo(base.x - tw / 2, ty); ctx.lineTo(base.x, ty - h * 0.42);
      ctx.lineTo(base.x + tw / 2, ty); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,248,255,0.75)';
      ctx.beginPath(); ctx.moveTo(base.x - tw * 0.2, ty - h * 0.27); ctx.lineTo(base.x, ty - h * 0.42);
      ctx.lineTo(base.x + tw * 0.2, ty - h * 0.27); ctx.closePath(); ctx.fill();
    }
  } else if (f.kind === 'cabin') {
    const w = clamp(s * 13, 3, 74), h = w * 0.6;
    ctx.fillStyle = '#8a5138'; ctx.fillRect(base.x - w / 2, base.y - h, w, h);
    ctx.fillStyle = '#eef5fb';
    ctx.beginPath(); ctx.moveTo(base.x - w * 0.64, base.y - h); ctx.lineTo(base.x, base.y - h * 1.6);
    ctx.lineTo(base.x + w * 0.64, base.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffca6a'; ctx.fillRect(base.x - w * 0.12, base.y - h * 0.62, w * 0.24, h * 0.32);
    ctx.fillStyle = 'rgba(230,238,246,0.5)';
    ctx.beginPath(); ctx.arc(base.x + w * 0.3, base.y - h * 1.75, w * 0.16, 0, 7); ctx.fill();
  } else {
    const h = clamp(s * 26, 3, 150);
    ctx.strokeStyle = '#39465a'; ctx.lineWidth = Math.max(1, s * 0.5);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x - h * 0.16, base.y - h * 0.82);
    ctx.lineTo(base.x + h * 0.16, base.y - h * 0.82); ctx.stroke();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(base.x, base.y - h, Math.max(1.6, s * 0.8), 0, 7); ctx.fill();
  }
}

function drawGate(ctx, project, gate, state, time, navBoost) {
  const center = project(gate.x, gate.y, gate.z);
  if (!center) return;
  const r = gate.radius * center.s;
  if (r < 3) return;
  const colors = { next: '#ffd34d', later: 'rgba(120,220,255,0.75)', done: 'rgba(110,255,170,0.35)' };
  ctx.save();
  ctx.strokeStyle = colors[state]; ctx.lineWidth = clamp(r * 0.055, 2, 11);
  ctx.shadowColor = colors[state]; ctx.shadowBlur = state === 'next' ? 22 * navBoost : 6;
  ctx.beginPath(); ctx.arc(center.x, center.y, r, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  // Beacon chevrons point the way through the hoop.
  ctx.fillStyle = colors[state];
  for (let i = 0; i < 4; i++) {
    const a = time * (state === 'next' ? 1.6 : 0.5) + i * Math.PI / 2;
    const bx = center.x + Math.cos(a) * r, by = center.y + Math.sin(a) * r;
    ctx.beginPath(); ctx.arc(bx, by, clamp(r * 0.07, 2, 8), 0, 7); ctx.fill();
  }
  if (state === 'next') {
    ctx.font = `700 ${clamp(r * 0.34, 13, 34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3c4';
    ctx.fillText(String(gate.index + 1), center.x, center.y + clamp(r * 0.12, 5, 12));
  }
  ctx.restore();
}

function drawDropTarget(ctx, project, target, time, lightBoost) {
  const c = project(target.x, target.y + 1, target.z);
  if (!c) return;
  for (const [rr, col] of [[target.radius, 'rgba(255,90,78,0.9)'], [target.radius * 0.55, 'rgba(255,211,77,0.95)'],
                            [target.radius * 0.22, 'rgba(255,255,255,0.95)']]) {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * Math.PI * 2;
      const p = project(target.x + Math.cos(a) * rr, target.y + 1.2, target.z + Math.sin(a) * rr);
      if (!p) continue;
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = col; ctx.lineWidth = clamp(c.s * 2.2, 2, 7); ctx.stroke();
  }
  const beam = project(target.x, target.y + 150, target.z);
  if (beam) {
    const grad = ctx.createLinearGradient(c.x, c.y, beam.x, beam.y);
    grad.addColorStop(0, `rgba(255,120,90,${0.4 * lightBoost})`); grad.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.strokeStyle = grad; ctx.lineWidth = clamp(c.s * 7, 3, 26);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(beam.x, beam.y); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9d6'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('DROP', c.x, c.y - 14 - Math.sin(time * 3) * 3);
}

export function drawPlane(ctx, W, H, plane, time, stats) {
  const cx = W / 2, cy = H * 0.665 + plane.pitch * -46;
  const span = W * 0.46, bodyL = H * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.88);
  const wingY = -bodyL * 0.16, tailY = bodyL * 0.46;
  const shadow = (pts, fill) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  // Skis and struts first, under everything.
  ctx.strokeStyle = '#2c3542'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * span * 0.10, bodyL * 0.10);
    ctx.lineTo(side * span * 0.17, bodyL * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * span * 0.17, bodyL * 0.30);
    ctx.lineTo(side * span * 0.17, bodyL * 0.52); ctx.stroke();
    ctx.strokeStyle = '#d8563a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * span * 0.17, bodyL * 0.52);
    ctx.quadraticCurveTo(side * span * 0.17, bodyL * 0.60, side * span * 0.15, bodyL * 0.64); ctx.stroke();
    ctx.strokeStyle = '#2c3542'; ctx.lineWidth = 5;
  }
  // Tailplane and fin with the aurora stripe.
  shadow([[-span * 0.21, tailY], [span * 0.21, tailY], [span * 0.16, tailY + bodyL * 0.10],
          [-span * 0.16, tailY + bodyL * 0.10]], '#e8eef4');
  shadow([[-span * 0.21, tailY], [-span * 0.13, tailY], [-span * 0.10, tailY + bodyL * 0.10],
          [-span * 0.16, tailY + bodyL * 0.10]], '#d8563a');
  shadow([[span * 0.13, tailY], [span * 0.21, tailY], [span * 0.16, tailY + bodyL * 0.10],
          [span * 0.10, tailY + bodyL * 0.10]], '#d8563a');
  shadow([[-7, tailY + bodyL * 0.06], [0, tailY - bodyL * 0.30], [7, tailY + bodyL * 0.06]], '#175f63');
  shadow([[-7, tailY - bodyL * 0.02], [0, tailY - bodyL * 0.30], [7, tailY - bodyL * 0.02]], '#37d99a');
  // Main wing: high-wing twin with dihedral tips and lit nav lamps.
  for (const side of [-1, 1]) {
    shadow([[side * span * 0.05, wingY - bodyL * 0.05], [side * span * 0.5, wingY - bodyL * 0.13],
            [side * span * 0.5, wingY + bodyL * 0.015], [side * span * 0.05, wingY + bodyL * 0.075]],
      side < 0 ? '#dfe7ee' : '#eef3f8');
    shadow([[side * span * 0.42, wingY - bodyL * 0.115], [side * span * 0.5, wingY - bodyL * 0.13],
            [side * span * 0.5, wingY + bodyL * 0.015], [side * span * 0.42, wingY + bodyL * 0.005]], '#d8563a');
    ctx.fillStyle = side < 0 ? '#ff4444' : '#2dff7a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(side * span * 0.5, wingY - bodyL * 0.05, 5.5, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Engine nacelles and spinning prop discs.
  for (const side of [-1, 1]) {
    const ex = side * span * 0.235, ey = wingY + bodyL * 0.01;
    const grad = ctx.createLinearGradient(ex - 26, ey, ex + 26, ey);
    grad.addColorStop(0, '#9fb2c2'); grad.addColorStop(0.5, '#eef3f8'); grad.addColorStop(1, '#8496a8');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(ex, ey, 27, bodyL * 0.115, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#175f63';
    ctx.beginPath(); ctx.ellipse(ex, ey - bodyL * 0.085, 19, 13, 0, 0, 7); ctx.fill();
    const discR = bodyL * 0.21;
    ctx.fillStyle = `rgba(220,232,242,${0.10 + plane.throttle * 0.13})`;
    ctx.beginPath(); ctx.ellipse(ex, ey - bodyL * 0.10, discR, discR * 0.30, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,52,0.55)'; ctx.lineWidth = 4;
    for (let b = 0; b < 3; b++) {
      const a = plane.propPhase + b * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(ex, ey - bodyL * 0.10);
      ctx.lineTo(ex + Math.cos(a) * discR, ey - bodyL * 0.10 + Math.sin(a) * discR * 0.30); ctx.stroke();
    }
    ctx.fillStyle = '#d8563a';
    ctx.beginPath(); ctx.arc(ex, ey - bodyL * 0.10, 6, 0, 7); ctx.fill();
  }
  // Fuselage: rounded cabin, cargo door, aurora cheatline, registration.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#aebfd0'); bodyGrad.addColorStop(0.42, '#f4f8fb');
  bodyGrad.addColorStop(0.62, '#e6eef5'); bodyGrad.addColorStop(1, '#93a8bc');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -bodyL * 0.52);
  ctx.bezierCurveTo(40, -bodyL * 0.46, 47, -bodyL * 0.18, 40, bodyL * 0.16);
  ctx.bezierCurveTo(34, bodyL * 0.38, 16, tailY, 0, tailY + bodyL * 0.05);
  ctx.bezierCurveTo(-16, tailY, -34, bodyL * 0.38, -40, bodyL * 0.16);
  ctx.bezierCurveTo(-47, -bodyL * 0.18, -40, -bodyL * 0.46, 0, -bodyL * 0.52);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,90,110,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  // Cockpit glass with aurora reflection.
  const glass = ctx.createLinearGradient(0, -bodyL * 0.5, 0, -bodyL * 0.2);
  glass.addColorStop(0, '#9fe8ff'); glass.addColorStop(0.55, '#1d4e63'); glass.addColorStop(1, '#37d99a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -bodyL * 0.50);
  ctx.bezierCurveTo(30, -bodyL * 0.45, 36, -bodyL * 0.30, 30, -bodyL * 0.20);
  ctx.lineTo(-30, -bodyL * 0.20);
  ctx.bezierCurveTo(-36, -bodyL * 0.30, -30, -bodyL * 0.45, 0, -bodyL * 0.50);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-13, -bodyL * 0.38, 8, bodyL * 0.07, 0.4, 0, 7); ctx.fill();
  // Cabin windows, cheatline, cargo crate on the rack.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1d4e63';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(side * 33, -bodyL * 0.10 + i * bodyL * 0.11, 6.5, 9, side * 0.18, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#d8563a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(side * 41, -bodyL * 0.02);
    ctx.quadraticCurveTo(side * 38, bodyL * 0.22, side * 20, tailY - 4); ctx.stroke();
    ctx.strokeStyle = '#37d99a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(side * 41, bodyL * 0.045);
    ctx.quadraticCurveTo(side * 37, bodyL * 0.27, side * 18, tailY + 2); ctx.stroke();
  }
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(-19, bodyL * 0.20, 38, bodyL * 0.13);
  ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 3;
  ctx.strokeRect(-19, bodyL * 0.20, 38, bodyL * 0.13);
  ctx.beginPath(); ctx.moveTo(-19, bodyL * 0.20); ctx.lineTo(19, bodyL * 0.33);
  ctx.moveTo(19, bodyL * 0.20); ctx.lineTo(-19, bodyL * 0.33); ctx.stroke();
  ctx.fillStyle = '#175f63'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('AF-15', 0, bodyL * 0.155);
  // Beacon strobe.
  if (Math.sin(time * 6) > 0.72) {
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(0, -bodyL * 0.05, 5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
  void stats;
}

function drawWeather(ctx, W, H, plane, env, time) {
  if (env.snow > 0.03) {
    ctx.strokeStyle = `rgba(245,250,255,${0.16 + env.snow * 0.34})`;
    ctx.lineWidth = 1.6; ctx.beginPath();
    const count = Math.floor(24 + env.snow * 110);
    for (let i = 0; i < count; i++) {
      const seed = hash2(i, Math.floor(time * 2), 31);
      const x = ((hash2(i, 1, 31) * W + time * (60 + env.wind * 22) * (0.5 + seed)) % (W + 80)) - 40;
      const y = ((hash2(i, 2, 31) * H + time * (90 + plane.speed * 2.4) * (0.4 + seed)) % (H + 60)) - 30;
      const len = 7 + plane.speed * 0.22 + env.wind;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.55, y + len * 0.4);
    }
    ctx.stroke();
  }
  if (plane.icing > 0.04) {
    const frost = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    frost.addColorStop(0, 'rgba(225,242,255,0)');
    frost.addColorStop(1, `rgba(225,242,255,${plane.icing * 0.55})`);
    ctx.fillStyle = frost; ctx.fillRect(0, 0, W, H);
  }
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(2,6,16,0.42)');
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
  for (const { f } of features) drawFeature(ctx, project, f, env);
  for (const strip of AIRSTRIPS) {
    if (Math.hypot(strip.x - plane.x, strip.z - plane.z) < 3400) {
      drawStrip(ctx, project, strip, env, time, activeStripIds.includes(strip.id));
    }
  }
  if (target) drawDropTarget(ctx, project, target, time, stats.lights);
  gates.forEach((gate, i) => {
    drawGate(ctx, project, gate, i < gateIndex ? 'done' : i === gateIndex ? 'next' : 'later', time, stats.nav);
  });
  drawPlane(ctx, W, H, plane, time, stats);
  drawWeather(ctx, W, H, plane, env, time);
  return { cam, project };
}
