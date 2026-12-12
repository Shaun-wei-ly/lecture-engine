/* ==================================================================
   main.js — 讲习台渲染器 v2（EP.01 完整版，8:20）
   纯函数 render(t)；无旁白；双语字幕；板书可滚动
   ================================================================== */
'use strict';

const W = 1920, H = 1080;
const D = window.DATA || {};
const C = {
  white: '#EDE6D6',
  dim: 'rgba(200,210,225,0.55)',
  faint: 'rgba(160,175,200,0.22)',
  gold: '#E8C87A',
  cyan: '#5FD3FF',
  rose: '#FF6B8A',
  violet: '#8B7BFF',
  jade: '#59F2C8',
  red: '#FF5A5A',
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = x => clamp(x, 0, 1);
const lerp = (a, b, p) => a + (b - a) * p;
const easeOut = p => 1 - Math.pow(1 - clamp01(p), 3);
const easeInOut = p => {
  p = clamp01(p);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};
const fadeInOut = (t, t0, t1, f = 0.35) => {
  if (t < t0 || t > t1) return 0;
  return Math.min(1, (t - t0) / f, (t1 - t) / f);
};
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ST = { ox: 806, oy: 208, s: 430, w: 1060, h: 740 };
const mx = x => ST.ox + x * ST.s;
const my = y => ST.oy + y * ST.s;

const cv = document.getElementById('viz');
const ctx = cv.getContext('2d');

/* ---------------- 基础绘制 ---------------- */
function line(x1, y1, x2, y2, color, w, glow) {
  ctx.strokeStyle = color; ctx.lineWidth = w || 1;
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.shadowBlur = 0;
}
function polyline(pts, color, w, glow) {
  if (!pts || pts.length < 2) return;
  ctx.strokeStyle = color; ctx.lineWidth = w || 1.4;
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
}
function pathProgress(pts, frac) {
  const n = Math.max(2, Math.floor(clamp01(frac) * (pts.length - 1)) + 1);
  return pts.slice(0, n);
}
function dot(x, y, r, color, glow) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, color); g.addColorStop(0.35, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}
function label(txt, x, y, color, size, align, spacing) {
  ctx.fillStyle = color;
  ctx.font = `${size || 18}px "Baskerville Old Face", "Baskerville", Georgia, serif`;
  ctx.textAlign = align || 'left';
  if (spacing) {
    let xx = x;
    for (const ch of txt) { ctx.fillText(ch, xx, y); xx += ctx.measureText(ch).width + spacing; }
  } else ctx.fillText(txt, x, y);
}
function mono(txt, x, y, color, size, align) {
  ctx.fillStyle = color;
  ctx.font = `${size || 18}px Consolas, monospace`;
  ctx.textAlign = align || 'left';
  ctx.fillText(txt, x, y);
}
function arrows(x1, y1, x2, y2, color, w) {
  line(x1, y1, x2, y2, color, w || 1.4, 10);
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 10 * Math.cos(a - 0.4), y2 - 10 * Math.sin(a - 0.4));
  ctx.lineTo(x2 - 10 * Math.cos(a + 0.4), y2 - 10 * Math.sin(a + 0.4));
  ctx.closePath(); ctx.fill();
}
function flowDots(pts, t, count, color, speed, radius) {
  if (!pts || pts.length < 2) return;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const u = ((t * (speed || 0.06) + i / count) % 1 + 1) % 1;
    const f = u * (pts.length - 1);
    const j = Math.floor(f), k = Math.min(j + 1, pts.length - 1);
    const x = pts[j][0] + (pts[k][0] - pts[j][0]) * (f - j);
    const y = pts[j][1] + (pts[k][1] - pts[j][1]) * (f - j);
    ctx.beginPath(); ctx.arc(x, y, radius || 1.5, 0, 7); ctx.fill();
  }
}
function dust(t, alpha) {
  const r = rng(424242);
  ctx.save();
  for (let i = 0; i < 80; i++) {
    const bx = r() * W, by = r() * H, z = 0.2 + r() * 0.8;
    const x = (bx + t * (2 + z * 4)) % W;
    const y = (by + Math.sin(t * 0.2 + i) * 6 * z + H) % H;
    ctx.fillStyle = `rgba(210,225,250,${(0.015 + 0.04 * r()) * alpha * z})`;
    ctx.beginPath(); ctx.arc(x, y, 0.6 + z * 1.1, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function card(x, y, w, h, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,23,0.86)';
  roundRect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(200,215,240,0.16)';
  ctx.lineWidth = 1;
  roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
  ctx.fillStyle = 'rgba(232,200,122,0.9)';
  ctx.fillRect(x, y, 3, h);
  ctx.restore();
}
function globalAlpha(fn, a) {
  ctx.globalAlpha = a;
  fn();
  ctx.globalAlpha = 1;
}

/* ---------------- 舞台框架 ---------------- */
function stageFrame(labelTxt) {
  ctx.save();
  ctx.strokeStyle = 'rgba(150,175,210,0.10)';
  ctx.lineWidth = 1;
  for (let gx = ST.ox; gx <= ST.ox + ST.w; gx += 80) {
    ctx.beginPath(); ctx.moveTo(gx, ST.oy - 20); ctx.lineTo(gx, ST.oy + ST.h); ctx.stroke();
  }
  for (let gy = ST.oy; gy <= ST.oy + ST.h; gy += 80) {
    ctx.beginPath(); ctx.moveTo(ST.ox - 20, gy); ctx.lineTo(ST.ox + ST.w, gy); ctx.stroke();
  }
  const x0 = ST.ox - 26, y0 = ST.oy - 34, x1 = ST.ox + ST.w + 20, y1 = ST.oy + ST.h + 16;
  ctx.strokeStyle = 'rgba(190,205,230,0.16)';
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  const L = 26;
  ctx.strokeStyle = 'rgba(232,200,122,0.45)';
  [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
  });
  if (labelTxt) {
    ctx.fillStyle = 'rgba(200,210,225,0.42)';
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(labelTxt, x0 + 4, y0 - 10);
  }
  ctx.restore();
}

/* ---------------- P：标题 ---------------- */
function sceneTitle(t) {
  const mapH = (x, y) => [250 + x * 300, 500 + y * 300];
  const cyc = (D.paths ? D.paths.cycloid : []).map(([x, y]) => mapH(x, y));
  const lin = (D.paths ? D.paths.straight : []).map(([x, y]) => mapH(x, y));
  const draw = clamp01((t - 1.2) / 4.4);
  line(mapH(0, 0)[0], mapH(0, 0)[1], mapH(2, 1)[0], mapH(2, 1)[1], 'rgba(160,180,210,0.16)', 1);
  polyline(pathProgress(lin, draw), 'rgba(200,210,225,0.26)', 1.2);
  polyline(pathProgress(cyc, draw), 'rgba(236,206,132,0.98)', 2.6, 26);
  dot(mapH(0, 0)[0], mapH(0, 0)[1], 4, C.gold, 14);
  dot(mapH(2, 1)[0], mapH(2, 1)[1], 4, C.gold, 14);
  if (draw > 0.9) flowDots(cyc, t, 10, 'rgba(232,200,122,0.55)', 0.05, 1.7);
  label('A', mapH(0, 0)[0] - 26, mapH(0, 0)[1] + 6, 'rgba(232,200,122,0.8)', 22);
  label('B', mapH(2, 1)[0] + 14, mapH(2, 1)[1] + 6, 'rgba(232,200,122,0.8)', 22);
}

/* ---------------- I：历史 ---------------- */
const CITY = {
  g: { x: 0.17, y: 0.28, city: 'Groningen', who: 'Johann Bernoulli' },
  b: { x: 0.47, y: 0.72, city: 'Basel', who: 'Jacob Bernoulli' },
  p: { x: 0.26, y: 0.58, city: 'Paris', who: 'L’Hôpital' },
  l: { x: 0.82, y: 0.22, city: 'London', who: 'Newton' },
};
const cityXY = k => {
  const c = CITY[k];
  return [ST.ox + 70 + c.x * (ST.w - 140), ST.oy + 50 + c.y * (ST.h - 170)];
};
function qbez(p0, p1, ctrl, u) {
  const v = 1 - u;
  return [v * v * p0[0] + 2 * v * u * ctrl[0] + u * u * p1[0],
          v * v * p0[1] + 2 * v * u * ctrl[1] + u * u * p1[1]];
}
function drawArc(a, b, ctrl, color, w, glow) {
  const pts = [];
  for (let i = 0; i <= 60; i++) pts.push(qbez(cityXY(a), cityXY(b), ctrl, i / 60));
  polyline(pts, color, w, glow);
}
function envelope(p, u, color) {
  const [x, y] = p;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.15 + Math.sin(u * 9) * 0.05);
  ctx.fillStyle = 'rgba(14,18,26,0.95)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.rect(-11, -7, 22, 14); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, -7); ctx.lineTo(0, 1); ctx.lineTo(11, -7); ctx.stroke();
  ctx.restore();
}
function sceneHistory(t) {
  const local = t - 18;
  stageFrame('MODEL STAGE · EUROPE, 1696');
  for (const k of Object.keys(CITY)) {
    const [x, y] = cityXY(k);
    const a = k === 'g' ? 1 : clamp01((local - 2.5) / 2);
    dot(x, y, 4, k === 'g' ? C.gold : 'rgba(200,215,240,0.8)', 12);
    ctx.globalAlpha = a;
    label(CITY[k].city, x + 16, y - 2, 'rgba(235,240,250,0.85)', 20);
    label(CITY[k].who, x + 16, y + 20, 'rgba(190,204,226,0.45)', 13);
    ctx.globalAlpha = 1;
  }
  const ctrlGB = [(cityXY('g')[0] + cityXY('b')[0]) / 2 + 90, (cityXY('g')[1] + cityXY('b')[1]) / 2 - 40];
  const ctrlGP = [(cityXY('g')[0] + cityXY('p')[0]) / 2 + 100, (cityXY('g')[1] + cityXY('p')[1]) / 2 + 20];
  const ctrlGL = [(cityXY('g')[0] + cityXY('l')[0]) / 2, (cityXY('g')[1] + cityXY('l')[1]) / 2 - 120];
  drawArc('g', 'b', ctrlGB, 'rgba(232,200,122,0.22)', 1.2);
  drawArc('g', 'p', ctrlGP, 'rgba(232,200,122,0.20)', 1.2);
  drawArc('g', 'l', ctrlGL, 'rgba(232,200,122,0.24)', 1.4);
  const env = (t0, a, b, ctrl, dur) => {
    const u = clamp01((local - t0) / dur);
    if (u <= 0 || u >= 1) return;
    envelope(qbez(cityXY(a), cityXY(b), ctrl, u), u, 'rgba(232,200,122,0.9)');
  };
  env(5.0, 'g', 'l', ctrlGL, 2.6);
  env(7.5, 'g', 'p', ctrlGP, 2.4);
  env(9.5, 'g', 'b', ctrlGB, 2.6);
  if (local > 12 && local < 20) {
    const a = 0.5 + 0.5 * Math.sin((local - 12) * 2.2);
    label('… no solution yet', ST.ox + 70, ST.oy + ST.h - 40,
          `rgba(200,210,225,${(0.18 + 0.18 * a).toFixed(3)})`, 15);
  }
  const cards = [
    { t0: 20.0, t1: 30.0, x: 0.03, y: 0.02, w: 0.32, h: 0.18, kicker: 'JANUARY 1697', title: 'Newton', sub: 'solves it in one night' },
    { t0: 30.5, t1: 39.0, x: 0.55, y: 0.62, w: 0.34, h: 0.20, kicker: 'ANONYMOUS', title: '“Ex ungue leonem.”', sub: 'I know the lion by his claw' },
    { t0: 41.5, t1: 46.5, x: 0.02, y: 0.72, w: 0.28, h: 0.18, kicker: 'MAY 1697', title: 'The answer', sub: 'a cycloid' },
    { t0: 47.5, t1: 54.0, x: 0.58, y: 0.36, w: 0.32, h: 0.18, kicker: '1744 · 1755', title: 'Euler & Lagrange', sub: 'the general method' },
  ];
  for (const cd of cards) {
    const a = fadeInOut(local, cd.t0, cd.t1, 0.5);
    if (a <= 0) continue;
    const x = ST.ox + 70 + cd.x * (ST.w - 140);
    const y = ST.oy + 50 + cd.y * (ST.h - 170);
    const w = cd.w * (ST.w - 140), h = cd.h * (ST.h - 170);
    globalAlpha(() => card(x, y, w, h), a);
    globalAlpha(() => {
      mono(cd.kicker, x + 20, y + 28, 'rgba(232,200,122,0.85)', 12);
      label(cd.title, x + 20, y + 62, 'rgba(240,236,226,0.95)', cd.title.length > 18 ? 24 : 30);
      label(cd.sub, x + 20, y + h - 22, 'rgba(200,210,225,0.55)', 15);
    }, a);
  }
  const tx0 = ST.ox + 70, tx1 = ST.ox + ST.w - 70, ty = ST.oy + ST.h - 18;
  line(tx0, ty, tx1, ty, 'rgba(160,180,210,0.18)', 1);
  [[1696, '1696'], [1697, '1697'], [1744, '1744'], [1755, '1755']].forEach(([yr, txt], i, arr) => {
    const x = tx0 + (i / (arr.length - 1)) * (tx1 - tx0);
    line(x, ty - 5, x, ty + 5, 'rgba(200,215,240,0.4)', 1);
    mono(txt, x, ty + 22, 'rgba(200,210,225,0.4)', 12, 'center');
  });
  const sx = tx0 + clamp01((local - 2) / 44) * (tx1 - tx0);
  dot(sx, ty, 2.6, 'rgba(232,200,122,0.9)', 8);
}

/* ---------------- II：问题 ---------------- */
function raceAt(arr, tPhys) {
  if (!arr || !arr.length) return null;
  const T = arr[arr.length - 1][0];
  if (tPhys <= 0) return arr[0];
  if (tPhys >= T) return arr[arr.length - 1];
  const u = tPhys / T * (arr.length - 1);
  const i = Math.floor(u), f = u - i;
  const a = arr[i], b = arr[Math.min(i + 1, arr.length - 1)];
  return [a[0], lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
function sceneQuestion(t) {
  const local = t - 72;
  stageFrame('MODEL STAGE · BRACHISTOCHRONE');
  const A = [mx(0), my(0)], B = [mx(2), my(1)];
  const paths = D.paths || {};
  const rev = {
    straight: clamp01((local - 4.0) / 2.4),
    arc: clamp01((local - 5.4) / 2.4),
    cycloid: clamp01((local - 6.6) / 2.6),
  };
  line(mx(-0.1), my(0), mx(2.2), my(0), 'rgba(160,180,210,0.14)', 1);
  line(mx(0), my(-0.1), mx(0), my(1.25), 'rgba(160,180,210,0.14)', 1);
  const drawOne = (key, color, w, glow) => {
    const pts = (paths[key] || []).map(([x, y]) => [mx(x), my(y)]);
    if (pts.length) polyline(pathProgress(pts, rev[key]), color, w, glow);
  };
  drawOne('straight', 'rgba(200,210,225,0.32)', 1.4);
  drawOne('arc', 'rgba(139,123,255,0.5)', 1.4);
  drawOne('cycloid', 'rgba(232,200,122,0.92)', 2.4, 16);
  dot(A[0], A[1], 4, C.gold, 14);
  dot(B[0], B[1], 4, C.gold, 14);
  label('A', A[0] - 30, A[1] + 8, 'rgba(232,200,122,0.85)', 22);
  label('B', B[0] + 16, B[1] + 8, 'rgba(232,200,122,0.85)', 22);
  if (rev.straight > 0.9) label('straight', mx(1.05) - 30, my(0.45) - 12, 'rgba(200,210,225,0.42)', 16);
  if (rev.arc > 0.9) label('circular arc', mx(0.55), my(0.06) - 12, 'rgba(139,123,255,0.65)', 16);
  if (rev.cycloid > 0.9) {
    label('cycloid', mx(1.42), my(0.74) + 28, 'rgba(232,200,122,0.9)', 16);
    flowDots((paths.cycloid || []).map(([x, y]) => [mx(x), my(y)]), t, 8,
             'rgba(232,200,122,0.45)', 0.05, 1.5);
  }
  if (local > 9.0) {
    const x = ST.ox + 20, y = ST.oy + ST.h - 112, w = 300, h = 92;
    card(x, y, w, h);
    mono('T  :  curve  →  number', x + 16, y + 24, 'rgba(200,210,225,0.55)', 12);
    const rows = [['straight', D.times.straight, 'rgba(200,210,225,0.6)'],
                  ['arc', D.times.arc, 'rgba(139,123,255,0.75)'],
                  ['cycloid', D.times.cycloid, C.gold]];
    rows.forEach(([k, v, c], i) => {
      const a = clamp01((local - 10 - i * 1.2) / 0.8);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      mono(k, x + 16, y + 48 + i * 18, c, 13);
      mono(v.toFixed(2) + ' s', x + w - 16, y + 48 + i * 18, c, 13, 'right');
      ctx.globalAlpha = 1;
    });
  }
  const raceStart = 54.0, raceDur = 3.6;
  if (local >= raceStart) {
    const tau = local - raceStart;
    const k = raceDur / D.times.straight;
    const ps = raceAt(D.race && D.race.straight, tau / k);
    const pc = raceAt(D.race && D.race.cycloid, tau / k);
    if (ps) dot(mx(ps[1]), my(ps[2]), 4.2, '#DCE6F5', 14);
    if (pc) dot(mx(pc[1]), my(pc[2]), 5, C.gold, 20);
    const tPhys = Math.min(tau / k, D.times.straight);
    mono(`t = ${tPhys.toFixed(2)} s`, mx(2.24), my(0.10), 'rgba(220,230,245,0.65)', 17, 'right');
    if (tau / k >= D.times.cycloid) {
      label(`T = ${D.times.cycloid.toFixed(2)} s`, mx(1.68), my(1.03) + 34, C.gold, 20);
      label('fastest', mx(1.68), my(1.03) + 58, 'rgba(232,200,122,0.7)', 15);
    }
    if (tau / k >= D.times.straight) {
      label(`T = ${D.times.straight.toFixed(2)} s`, mx(1.24), my(0.88) + 30, 'rgba(200,210,225,0.55)', 18);
    }
  }
}

/* ---------------- III：变分 + E-L ---------------- */
function sceneVariation(t) {
  const local = t - 142;
  stageFrame('MODEL STAGE · A PERTURBED MINIMUM');
  const base = (D.paths.cycloid || []).filter((_, i) => i % 2 === 0);
  const x1 = 2.0;
  const eta = x => Math.sin(Math.PI * x / x1);
  let eps = 0;
  if (local > 8 && local < 24) eps = 0.10 * Math.sin(Math.PI * clamp01((local - 8) / 16));
  else if (local > 30 && local < 44) eps = 0.10 * Math.sin(Math.PI * clamp01((local - 30) / 14));
  const basePts = base.map(([x, y]) => [mx(x), my(y)]);
  polyline(basePts, 'rgba(232,200,122,0.9)', 2.2, 14);
  if (eps > 1e-4) {
    const pert = [];
    for (const [x, y] of base) pert.push([mx(x), my(Math.max(0.001, y + eps * eta(x)))]);
    polyline(pert, 'rgba(95,211,255,0.5)', 1.3);
    const xa = 1.0;
    let by = 0;
    for (const [xx, yy] of base) if (Math.abs(xx - xa) < 0.03) by = yy;
    const py = by + eps * eta(xa);
    line(mx(xa), my(by), mx(xa), my(py), 'rgba(95,211,255,0.75)', 1.4, 8);
    arrows(mx(xa), my(py) - 2, mx(xa), my(py) - 24, 'rgba(95,211,255,0.8)', 1.2);
    label('δy', mx(xa) + 10, my((by + py) / 2) + 5, 'rgba(95,211,255,0.9)', 17);
  }
  dot(mx(0), my(0), 4, C.gold, 12);
  dot(mx(2), my(1), 4, C.gold, 12);
  label('A', mx(0) - 28, my(0) + 6, 'rgba(232,200,122,0.8)', 20);
  label('B', mx(2) + 14, my(1) + 6, 'rgba(232,200,122,0.8)', 20);
  label('δy = 0', mx(0) + 12, my(0) + 26, 'rgba(200,210,225,0.45)', 13);
  label('δy = 0', mx(2) - 58, my(1) + 26, 'rgba(200,210,225,0.45)', 13);
  if (local > 28 && local < 46) {
    const xa = ST.ox + 20, ya = ST.oy + ST.h - 120;
    card(xa, ya, 330, 104);
    mono('for every admissible δy', xa + 16, ya + 22, 'rgba(200,210,225,0.5)', 12);
    const shapes = [x => Math.sin(Math.PI * x / 2), x => Math.sin(2 * Math.PI * x / 2), x => x * (2 - x) / 1];
    shapes.forEach((f, i) => {
      const a = clamp01((local - 29 - i * 2.2) / 1.0);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.strokeStyle = ['rgba(95,211,255,0.7)', 'rgba(139,123,255,0.7)', 'rgba(89,242,200,0.7)'][i];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k <= 50; k++) {
        const u = k / 50, xx = xa + 30 + u * 120, yy = ya + 76 - f(u) * 22;
        k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }
  if (local > 6) {
    const T0 = D.times.cycloid;
    const Tpert = T0 + 3.1 * eps * eps;
    const x = ST.ox + ST.w - 280, y = ST.oy + 30;
    card(x, y, 250, 84);
    mono('T  perturbed', x + 16, y + 24, 'rgba(200,210,225,0.5)', 12);
    mono(Tpert.toFixed(4) + ' s', x + 16, y + 54, eps > 1e-4 ? C.cyan : C.gold, 20);
    mono('minimum at ε = 0', x + 16, y + 74, 'rgba(200,210,225,0.38)', 11);
  }
  if (local > 46) {
    const a = clamp01((local - 46) / 1.0);
    ctx.globalAlpha = a;
    label('δT = 0', mx(1.02), my(0.10), C.gold, 32);
    label('for every admissible δy', mx(1.02), my(0.10) + 28, 'rgba(200,210,225,0.5)', 15);
    ctx.globalAlpha = 1;
  }
}

/* ---------------- IV：Beltrami 守恒量 ---------------- */
function sceneInvariant(t) {
  const local = t - 252;
  stageFrame('MODEL STAGE · CONSERVED QUANTITY');
  const a = D.a, g = D.g, th1 = D.theta1;
  const cx = th => a * (th - Math.sin(th));
  const cy = th => a * (1 - Math.cos(th));
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const th = th1 * i / 200;
    pts.push([mx(cx(th)), my(cy(th))]);
  }
  polyline(pts, 'rgba(232,200,122,0.9)', 2.2, 16);
  dot(mx(0), my(0), 4, C.gold, 12);
  const Lp = 3.0;
  const u = ((local - 2.0) % Lp + Lp) % Lp / Lp;
  const thS = 0.10;
  const th = thS + (th1 - thS) * u;
  dot(mx(cx(th)), my(cy(th)), 5, C.white, 22);
  const p = Math.sin(th) / (1 - Math.cos(th));
  const yv = a * (1 - Math.cos(th));
  const Lv = Math.sqrt(1 + p * p) / Math.sqrt(2 * g * yv);
  const Fv = 1 / (Math.sqrt(2 * g * yv) * Math.sqrt(1 + p * p));
  const rx = ST.ox + ST.w - 220, ry = ST.oy + 24;
  const rows = [
    ['y', yv.toFixed(3), C.cyan],
    ['y′', p.toFixed(3), C.violet],
    ['L', Lv.toFixed(3), C.rose],
    ['L − y′L_y′', Fv.toFixed(3), C.gold],
  ];
  rows.forEach(([k, v, c], i) => {
    mono(k, rx, ry + i * 30, 'rgba(200,210,225,0.5)', 15);
    mono(v, rx + 160, ry + i * 30, c, 16, 'right');
  });
  mono('constant', rx + 160, ry + 3 * 30 + 18, 'rgba(232,200,122,0.6)', 12, 'right');
  if (local > 6) {
    const x0 = ST.ox + 40, y0 = ST.oy + ST.h - 148, w = ST.w - 120, h = 92;
    ctx.save();
    ctx.strokeStyle = 'rgba(160,180,210,0.14)'; ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, w, h);
    const N = 170;
    const series = [[], [], [], []];
    for (let i = 0; i <= N; i++) {
      const thh = thS + (th1 - thS) * i / N;
      const yv2 = a * (1 - Math.cos(thh));
      const p2 = Math.sin(thh) / (1 - Math.cos(thh));
      const L2 = Math.sqrt(1 + p2 * p2) / Math.sqrt(2 * g * yv2);
      const F2 = 1 / (Math.sqrt(2 * g * yv2) * Math.sqrt(1 + p2 * p2));
      series[0].push(yv2); series[1].push(p2); series[2].push(L2); series[3].push(F2);
    }
    const colors = [C.cyan, C.violet, C.rose, C.gold];
    for (let s = 0; s < 4; s++) {
      const vals = series[s];
      let lo = Math.min(...vals), hi = Math.max(...vals);
      const span = Math.max(1e-6, hi - lo);
      ctx.strokeStyle = colors[s];
      ctx.lineWidth = s === 3 ? 2.2 : 1.2;
      if (s === 3) { ctx.shadowColor = C.gold; ctx.shadowBlur = 10; }
      ctx.beginPath();
      vals.forEach((v, i) => {
        const xx = x0 + (i / N) * w;
        const yy = y0 + h - ((v - lo) / span) * (h - 20) - 10;
        i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      });
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    const cur = clamp01((th - thS) / (th1 - thS));
    line(x0 + cur * w, y0, x0 + cur * w, y0 + h, 'rgba(240,245,255,0.28)', 1);
    mono('0', x0 - 12, y0 + h + 4, 'rgba(200,210,225,0.3)', 11);
    mono('θ', x0 + w + 8, y0 + h - 2, 'rgba(200,210,225,0.4)', 12);
    mono('y  y′  L', x0 + 6, y0 - 8, 'rgba(200,210,225,0.4)', 12);
    label('L − y′L_y′  stays flat', x0 + w - 8, y0 - 8, 'rgba(232,200,122,0.8)', 14, 'right');
    ctx.restore();
  }
  label('the invariant is constant along the true path', mx(0.86), my(1.24) + 6,
        'rgba(200,210,225,0.42)', 15);
}

/* ---------------- V：悬链面 ---------------- */
function sceneCatenoid(t) {
  const local = t - 312;
  stageFrame('MODEL STAGE · A MINIMAL SURFACE');
  const Cc = 0.70, Lhalf = 0.80;
  const R = Cc * Math.cosh(Lhalf / Cc);
  const S = 150;
  const cx = ST.ox + ST.w * 0.46, cy = ST.oy + ST.h * 0.50;
  const rOf = x => Cc * Math.cosh(x / Cc);
  line(cx - (Lhalf + 0.45) * S, cy, cx + (Lhalf + 0.45) * S, cy, 'rgba(160,180,210,0.18)', 1);
  const prof = [];
  for (let i = 0; i <= 70; i++) prof.push(-Lhalf + 2 * Lhalf * i / 70);
  const rot = local * 0.05;
  const NPHI = 12;
  for (let k = 0; k < NPHI; k++) {
    const phi = rot + k * 2 * Math.PI / NPHI;
    const front = Math.sin(phi) < 0;
    const pts = [];
    for (const x of prof) {
      const r = rOf(x);
      const X = cx + x * S + 0.34 * r * Math.cos(phi) * S;
      const Y = cy + 0.72 * r * Math.sin(phi) * S;
      pts.push([X, Y]);
    }
    polyline(pts, front ? 'rgba(140,190,235,0.22)' : 'rgba(120,160,210,0.10)', 1);
  }
  const genPts = [];
  for (const x of prof) {
    const r = rOf(x);
    genPts.push([cx + x * S, cy + 0.72 * r * S]);
  }
  polyline(genPts, 'rgba(232,200,122,0.95)', 2.4, 16);
  for (const xs of [-Lhalf, Lhalf]) {
    const r = rOf(xs);
    const rcy = cx + xs * S;
    ctx.strokeStyle = 'rgba(200,235,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(rcy, cy, 0.34 * r * S, 0.72 * r * S, 0, 0, 7);
    ctx.stroke();
  }
  const u = clamp01((local - 6) / 26);
  const xc = -Lhalf + 2 * Lhalf * u;
  const rc = rOf(xc);
  const X = cx + xc * S, Y = cy + 0.72 * rc * S;
  dot(X, Y, 4.5, C.white, 18);
  const rp = Math.sinh(xc / Cc);
  const F = rc / Math.sqrt(1 + rp * rp);
  const panelX = ST.ox + ST.w - 260, panelY = ST.oy + 26;
  card(panelX, panelY, 232, 104);
  mono('moving point', panelX + 16, panelY + 22, 'rgba(200,210,225,0.5)', 12);
  mono('r', panelX + 16, panelY + 48, C.cyan, 14);
  mono(rc.toFixed(3), panelX + 206, panelY + 48, C.cyan, 14, 'right');
  mono('r / √(1+r′²)', panelX + 16, panelY + 70, C.gold, 14);
  mono(F.toFixed(3), panelX + 206, panelY + 70, C.gold, 14, 'right');
  mono('= C  (constant)', panelX + 16, panelY + 92, 'rgba(232,200,122,0.7)', 12);
  label('soap film between two rings', cx - 130, cy + 0.72 * R * S + 36,
        'rgba(200,210,225,0.45)', 15);
  label('rotate the catenary → catenoid', cx - 40, cy - 0.72 * R * S - 28,
        'rgba(200,210,225,0.45)', 15);
  if (local > 34) {
    const a = clamp01((local - 34) / 1.2);
    ctx.globalAlpha = a;
    label('F − r′F_r′ = C', cx - 90, cy + 0.72 * R * S + 66, 'rgba(232,200,122,0.75)', 17);
    ctx.globalAlpha = 1;
  }
  flowDots(genPts, t, 6, 'rgba(232,200,122,0.5)', 0.05, 1.4);
}

/* ---------------- VI：相平面 ---------------- */
function sceneContour(t) {
  const local = t - 362;
  stageFrame('MODEL STAGE · PHASE PLANE  (y, y′)');
  const bx0 = ST.ox + 90, bx1 = ST.ox + ST.w - 120;
  const by0 = ST.oy + 40, by1 = ST.oy + ST.h - 60;
  const yMin = 0.0, yMax = 1.12, pMin = -1.6, pMax = 4.0;
  const X = y => bx0 + (y - yMin) / (yMax - yMin) * (bx1 - bx0);
  const Y = p => by1 - (p - pMin) / (pMax - pMin) * (by1 - by0);
  line(bx0, Y(0), bx1, Y(0), 'rgba(160,180,210,0.2)', 1);
  line(X(0), by0, X(0), by1, 'rgba(160,180,210,0.2)', 1);
  label('y  →', bx1 - 4, Y(0) - 14, 'rgba(200,210,225,0.5)', 16, 'right');
  label('y′  ↑', bx0 + 8, by0 + 16, 'rgba(200,210,225,0.5)', 16);
  mono('0', X(0) + 6, Y(0) + 18, 'rgba(200,210,225,0.3)', 11);
  const cd = D.contour;
  if (cd) {
    for (const lev of cd.contours) {
      const isSol = Math.abs(lev.value - cd.F0) < 1e-9;
      for (const poly of lev.polys) {
        const pts = poly.filter(([yy, pp]) => yy >= yMin && yy <= yMax)
          .map(([yy, pp]) => [X(yy), Y(pp)]);
        if (pts.length > 2) {
          polyline(pts, isSol ? 'rgba(232,200,122,0.9)' : 'rgba(150,175,215,0.16)',
                   isSol ? 2.4 : 1, isSol ? 14 : 0);
        }
      }
    }
    const traj = cd.trajectory || [];
    const rev = clamp01((local - 2.0) / 8.0);
    const pts = traj.filter(([yy, pp]) => yy >= yMin && yy <= yMax)
      .map(([yy, pp]) => [X(yy), Y(pp)]);
    polyline(pathProgress(pts, rev), 'rgba(95,211,255,0.85)', 2.0, 10);
    if (pts.length) {
      const i = Math.max(0, Math.min(pts.length - 1, Math.floor(rev * (pts.length - 1))));
      dot(pts[i][0], pts[i][1], 4.5, C.cyan, 18);
    }
    label('level set:  L − y′L_y′ = C', bx1 - 6, by0 + 18, 'rgba(232,200,122,0.8)', 15, 'right');
    label('the solution is trapped on one level set', bx0 + 12, by1 + 26,
          'rgba(200,210,225,0.45)', 15);
  }
}

/* ---------------- VII：解 + 边界条件 ---------------- */
function sceneSolve(t) {
  const local = t - 404;
  stageFrame('MODEL STAGE · FIT THE ENDPOINT');
  const a = D.a, th1 = D.theta1;
  const A = [mx(0), my(0)];
  const px = th => mx(a * (th - Math.sin(th)));
  const py = th => my(a * (1 - Math.cos(th)));
  const B = [px(th1), py(th1)];
  dot(A[0], A[1], 4, C.gold, 12);
  dot(B[0], B[1], 4, C.gold, 14);
  label('A (0, 0)', A[0] - 26, A[1] + 26, 'rgba(232,200,122,0.8)', 15);
  label(`B (${D.endpoint[0]}, ${D.endpoint[1]})`, B[0] + 16, B[1] + 26, 'rgba(232,200,122,0.8)', 15);
  const rev = easeInOut(clamp01((local - 3.0) / 14.0));
  const pts = [];
  for (let i = 0; i <= Math.round(200 * rev); i++) {
    const th = th1 * i / 200;
    pts.push([px(th), py(th)]);
  }
  polyline(pts, 'rgba(232,200,122,0.92)', 2.2, 16);
  if (rev > 0.02) {
    const thNow = th1 * rev;
    dot(px(thNow), py(thNow), 4.5, C.white, 18);
  }
  const infoX = ST.ox + 30, infoY = ST.oy + 26;
  card(infoX, infoY, 250, 96);
  mono('solution parameters', infoX + 16, infoY + 22, 'rgba(200,210,225,0.5)', 11);
  mono('θ₁', infoX + 16, infoY + 50, 'rgba(200,210,225,0.55)', 14);
  mono('3.5084', infoX + 232, infoY + 50, C.gold, 15, 'right');
  mono('a', infoX + 16, infoY + 76, 'rgba(200,210,225,0.55)', 14);
  mono('0.5172', infoX + 232, infoY + 76, C.gold, 15, 'right');
  if (local > 16) {
    const sx = ST.ox + ST.w - 350, sy = ST.oy + ST.h - 250, sw = 320, sh = 220;
    card(sx, sy, sw, sh);
    mono('bisection  f(θ) = 0', sx + 16, sy + 24, 'rgba(200,210,225,0.5)', 11);
    const its = (D.solver && D.solver.iterations) || [];
    its.slice(0, 7).forEach((it, i) => {
      const ap = clamp01((local - 17 - i * 1.6) / 0.8);
      if (ap <= 0) return;
      ctx.globalAlpha = ap;
      mono(`k=${String(it.k).padStart(2, '0')}`, sx + 16, sy + 52 + i * 22, 'rgba(200,210,225,0.4)', 12);
      mono(it.theta.toFixed(6), sx + 90, sy + 52 + i * 22, 'rgba(220,230,245,0.7)', 12);
      mono(it.f >= 0 ? '+' : '', sx + 262, sy + 52 + i * 22, 'rgba(232,200,122,0.55)', 11, 'right');
      mono(it.f.toFixed(4), sx + sw - 16, sy + 52 + i * 22, 'rgba(232,200,122,0.55)', 11, 'right');
      ctx.globalAlpha = 1;
    });
  }
  if (local > 34) {
    const ap = clamp01((local - 34) / 1.2);
    ctx.globalAlpha = ap;
    label(`T = ${D.times.cycloid.toFixed(2)} s`, B[0] - 20, B[1] + 64, C.gold, 20);
    ctx.globalAlpha = 1;
  }
  flowDots(pts, t, 7, 'rgba(232,200,122,0.5)', 0.05, 1.4);
}

/* ---------------- VIII：等时性 ---------------- */
function sceneTautochrone(t) {
  const local = t - 452;
  stageFrame('MODEL STAGE · TAUTOCHRONE');
  const a = D.a;
  const OXs = ST.ox + 170, OYs = ST.oy + 60;
  const S = 760;
  const px = th => OXs + a * (th - Math.sin(th)) * S / 1.6;
  const py = th => OYs + a * (1 - Math.cos(th)) * S / 1.6;
  const arc = [];
  for (let i = 0; i <= 180; i++) {
    const th = Math.PI * i / 180;
    arc.push([px(th), py(th)]);
  }
  polyline(arc, 'rgba(232,200,122,0.92)', 2.2, 16);
  dot(px(0), py(0), 4, C.gold, 12);
  dot(px(Math.PI), py(Math.PI), 4, C.gold, 14);
  label('start', px(0) - 10, py(0) - 14, 'rgba(200,210,225,0.45)', 14);
  label('bottom', px(Math.PI) + 12, py(Math.PI) + 18, 'rgba(232,200,122,0.7)', 14);
  const beads = (D.tautochrone && D.tautochrone.beads) || [];
  const cyc = 4.6;
  const phase = ((local - 3.0) % cyc + cyc) % cyc;
  const u = clamp01(phase / (cyc - 1.2));
  beads.forEach((b, i) => {
    const sa = b.samples;
    const f = u * (sa.length - 1);
    const j = Math.floor(f), k = Math.min(j + 1, sa.length - 1);
    const xx = lerp(sa[j][1], sa[k][1], f - j);
    const yy = lerp(sa[j][2], sa[k][2], f - j);
    const X = OXs + xx * S / 1.6, Y = OYs + yy * S / 1.6;
    const col = [C.cyan, C.jade, C.violet, C.rose, '#ffd9a0'][i % 5];
    dot(X, Y, 4.2, col, 14);
  });
  beads.forEach((b) => {
    const X = px(b.th0), Y = py(b.th0);
    ctx.strokeStyle = 'rgba(200,220,245,0.25)';
    ctx.beginPath(); ctx.arc(X, Y, 7, 0, 7); ctx.stroke();
  });
  const tx = ST.ox + ST.w - 300, ty = ST.oy + 30;
  card(tx, ty, 270, 96);
  mono('stopwatch', tx + 16, ty + 22, 'rgba(200,210,225,0.5)', 11);
  const tNow = (D.tautochrone ? D.tautochrone.T_bottom : 0.7213) * u;
  mono(tNow.toFixed(3) + ' s', tx + 16, ty + 56, u >= 0.999 ? C.gold : C.cyan, 26);
  mono('π√(a/g) = 0.721 s', tx + 16, ty + 82, 'rgba(232,200,122,0.65)', 12);
  if (u >= 0.999) {
    const a2 = clamp01((phase - (cyc - 1.2)) / 0.6);
    if (a2 > 0) {
      ctx.globalAlpha = a2;
      const bx = ST.ox + 120, byb = ST.oy + ST.h - 40, bw = 44, gap = 26;
      beads.forEach((b, i) => {
        const x = bx + i * (bw + gap);
        ctx.fillStyle = 'rgba(232,200,122,0.7)';
        ctx.fillRect(x, byb - 34, bw, 34);
        mono('T', x + bw / 2, byb + 16, 'rgba(232,200,122,0.7)', 11, 'center');
      });
      label('all equal', bx + beads.length * (bw + gap) + 6, byb - 12,
            'rgba(232,200,122,0.8)', 15);
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------------- IX：收尾 ---------------- */
function endScene(t) {
  const al = 1 - clamp01((t - 486.5) / 2.0);
  if (al <= 0.01) return;
  dust(t, al * 0.6);
  ctx.globalAlpha = al * 0.45;
  const a = D.a, th1 = D.theta1;
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const th = th1 * i / 200;
    pts.push([mx(-0.4) + a * (th - Math.sin(th)) * 300, my(0.55) + a * (1 - Math.cos(th)) * 300]);
  }
  polyline(pts, 'rgba(232,200,122,0.4)', 2, 12);
  ctx.globalAlpha = 1;
}

/* ---------------- 环境光 / 主绘制 ---------------- */
function deskGlow() {
  const cx = ST.ox + ST.w * 0.52, cy = ST.oy + ST.h * 0.46;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 820);
  g.addColorStop(0, 'rgba(70,120,190,0.07)');
  g.addColorStop(0.55, 'rgba(40,70,130,0.028)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ST.ox - 120, ST.oy - 120, ST.w + 240, ST.h + 240);
  const lg = ctx.createLinearGradient(0, H - 260, 0, H);
  lg.addColorStop(0, 'rgba(120,160,220,0)');
  lg.addColorStop(1, 'rgba(80,120,180,0.045)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, H - 260, W, 260);
}

const SCENES = {
  title: sceneTitle,
  history: sceneHistory,
  question: sceneQuestion,
  variation: sceneVariation,
  invariant: sceneInvariant,
  catenoid: sceneCatenoid,
  contour: sceneContour,
  solve: sceneSolve,
  tautochrone: sceneTautochrone,
  end: endScene,
};

function currentAct(t) {
  let act = EP.acts[0];
  for (const a of EP.acts) if (t >= a.t0) act = a;
  return act;
}

function drawViz(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (t < 18) {
    dust(t, 1.0);
    ctx.save();
    const s = 1 + 0.03 * clamp01(t / 18);
    ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
    sceneTitle(t);
    ctx.restore();
    return;
  }
  if (t >= 484) {
    endScene(t);
    return;
  }
  deskGlow();
  dust(t, 0.5);
  const s = 1 + 0.02 * clamp01((t - 18) / 466);
  const cx = ST.ox + ST.w / 2, cy = ST.oy + ST.h / 2;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
  const act = currentAct(t);
  (SCENES[act.scene] || (() => {}))(t);
  ctx.restore();
}

/* ==================================================================
   板书（DOM + KaTeX，可滚动）
   ================================================================== */
const boardEl = document.getElementById('board');
const boardLines = document.getElementById('board-lines');
const boardGroups = {};

const STEP_SIZE = {
  B1: 40, B2: 40, B3: 30, B4: 34,
  C1: 34, C2: 32, C3: 25, C4: 21, C5: 30, C6: 25, C7: 32, C8: 32, C9: 36, C10: 30,
  D1: 32, D2: 20, D3: 36, D4: 36,
  X1: 32, X2: 27, X3: 30, X4: 32, X5: 34,
  E1: 36, E2: 23, E3: 38,
  F1: 36, F2: 31, F3: 24, F4: 30, F5: 36, F6: 46,
  G1: 40, G2: 34,
};

function measureBoard() {
  const keys = Object.keys(boardGroups);
  const prev = {};
  for (const k of keys) {
    prev[k] = boardGroups[k].el.style.display;
    boardGroups[k].el.style.display = 'block';
  }
  for (const k of keys) {
    const g = boardGroups[k];
    const viewH = g.scroll.clientHeight || 520;
    g.tops = {}; g.heights = {};
    let maxBottom = 0;
    for (const st of g.def.steps) {
      const el = g.el.querySelector('#step-' + st.id);
      if (!el) continue;
      g.tops[st.id] = el.offsetTop;
      g.heights[st.id] = el.offsetHeight;
      maxBottom = Math.max(maxBottom, el.offsetTop + el.offsetHeight);
    }
    g.viewH = viewH;
    g.maxScroll = Math.max(0, maxBottom - viewH);
    g.lastScroll = -1;
  }
  for (const k of keys) boardGroups[k].el.style.display = prev[k];
}

function buildBoard() {
  for (const act of Object.keys(EP.board)) {
    const def = EP.board[act];
    const g = document.createElement('div');
    g.className = 'bgroup';
    g.dataset.act = act;
    const kicker = document.createElement('div');
    kicker.className = 'bkicker';
    kicker.textContent = def.kicker;
    g.appendChild(kicker);
    const scroll = document.createElement('div');
    scroll.className = 'bscroll';
    const pane = document.createElement('div');
    pane.className = 'bpane';
    for (const st of def.steps) {
      const lineEl = document.createElement('div');
      lineEl.className = 'bstep';
      lineEl.id = 'step-' + st.id;
      lineEl.style.opacity = '0';
      const lab = document.createElement('div');
      lab.className = 'blabel';
      lab.textContent = st.label;
      lineEl.appendChild(lab);
      if (st.type === 'text') {
        const tx = document.createElement('div');
        tx.className = 'btext';
        tx.textContent = st.text;
        lineEl.appendChild(tx);
      } else {
        const f = document.createElement('div');
        f.className = 'bformula' + (st.hl ? ' result' : '');
        f.style.fontSize = (STEP_SIZE[st.id] || 30) + 'px';
        try {
          katex.render(st.tex, f, { displayMode: true, throwOnError: false });
        } catch (e) { f.textContent = st.tex; }
        lineEl.appendChild(f);
      }
      pane.appendChild(lineEl);
    }
    scroll.appendChild(pane);
    g.appendChild(scroll);
    if (def.note) {
      const n = document.createElement('div');
      n.className = 'bnote';
      n.textContent = def.note.text;
      g.appendChild(n);
    }
    g.style.display = 'none';
    boardLines.appendChild(g);
    boardGroups[act] = { el: g, def: def, scroll: scroll, pane: pane, shown: false };
  }
}

function updateBoard(t) {
  const act = currentAct(t);
  const key = act.board;
  boardEl.style.opacity = (key && t < 484) ? '1' : '0';
  for (const k of Object.keys(boardGroups)) {
    const g = boardGroups[k];
    const show = (k === key);
    if (g.shown !== show) { g.el.style.display = show ? 'block' : 'none'; g.shown = show; }
  }
  if (!key || t >= 484) return;
  const g = boardGroups[key];
  if (!g.tops) measureBoard();
  const def = g.def;
  let activeId = null;
  def.steps.forEach(st => {
    const el = g.el.querySelector('#step-' + st.id);
    if (!el) return;
    const rev = clamp01((t - st.t0) / 0.6);
    if (rev <= 0) {
      if (el.dataset.op !== '0') { el.style.opacity = '0'; el.dataset.op = '0'; }
      return;
    }
    activeId = st.id;
    if (rev < 1) {
      el.style.transform = `translateY(${(1 - easeOut(rev)) * 10}px)`;
    } else if (el.style.transform) {
      el.style.transform = '';
    }
    if (st.hl) {
      const f = el.querySelector('.bformula');
      const on = t >= st.hl[0].t0;
      if (f && (f.classList.contains('result-on') !== on)) f.classList.toggle('result-on', on);
    }
  });
  def.steps.forEach(st => {
    if (t < st.t0) return;
    const el = g.el.querySelector('#step-' + st.id);
    if (!el) return;
    const isActive = st.id === activeId;
    if (isActive) {
      el.style.opacity = (0.93 + 0.07 * (0.5 + 0.5 * Math.sin(t * 1.7))).toFixed(3);
      el.dataset.op = 'A';
    } else if (el.dataset.op !== '44') {
      el.style.opacity = '0.44'; el.dataset.op = '44';
    }
  });
  if (activeId) {
    const bottom = (g.tops[activeId] || 0) + (g.heights[activeId] || 0);
    let target = 0;
    if (bottom > g.viewH - 20) target = Math.min(g.maxScroll, bottom - g.viewH + 20);
    target = Math.round(target);
    if (target !== g.lastScroll) {
      g.pane.style.transform = `translateY(${-target}px)`;
      g.lastScroll = target;
    }
  }
  if (def.note) {
    const n = g.el.querySelector('.bnote');
    if (n) n.style.opacity = (clamp01((t - def.note.t0) / 0.5) * 0.95).toFixed(3);
  }
}

/* ==================================================================
   HUD / 双语字幕 / 卡片 / 后期
   ================================================================== */
const hudEl = document.getElementById('hud');
const hudNum = document.getElementById('hud-num');
const hudTitle = document.getElementById('hud-title');
const hudEn = document.getElementById('hud-en');
const progFill = document.getElementById('prog-fill');
const subWrap = document.getElementById('sub');
const subEN = document.getElementById('sub-en');
const subZH = document.getElementById('sub-zh');
const titleCard = document.getElementById('title-card');
const endCard = document.getElementById('end-card');
const seriesEl = document.getElementById('series-tag');

function updateHUD(t) {
  progFill.style.width = (100 * clamp01(t / EP.duration)).toFixed(2) + '%';
  const act = currentAct(t);
  if (!act.hud || t >= 484) {
    hudEl.style.opacity = '0';
    seriesEl.style.opacity = (t > 18 && t < 484) ? '1' : '0';
    return;
  }
  const a = Math.min(1, (t - act.t0) / 0.4, (act.t1 - t) / 0.3);
  hudEl.style.opacity = clamp01(a).toFixed(3);
  hudNum.textContent = act.hud.num;
  hudTitle.textContent = act.hud.title;
  hudEn.textContent = act.hud.en;
  seriesEl.style.opacity = '1';
}

function accentHTML(text) {
  let out = text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  out = out.replace(/\*([^*]+)\*/g, '<span class="accent">$1</span>');
  return out;
}
let lastCue = -1;
function updateSubs(t) {
  let idx = -1, cur = null;
  for (let i = 0; i < EP.cues.length; i++) {
    const c = EP.cues[i];
    if (t >= c.t0 && t < c.t1) { idx = i; cur = c; break; }
  }
  if (idx !== lastCue) {
    lastCue = idx;
    if (idx < 0) { subWrap.style.opacity = '0'; return; }
    subEN.innerHTML = accentHTML(cur.en);
    subZH.innerHTML = accentHTML(cur.zh || '');
  }
  if (!cur) { subWrap.style.opacity = '0'; return; }
  const a = Math.min(1, (t - cur.t0) / 0.20, (cur.t1 - t) / 0.20);
  subWrap.style.opacity = clamp01(a).toFixed(3);
}

function updateCards(t) {
  const tc = EP.titleCard;
  const ta = fadeInOut(t, tc.t0, tc.t1, 0.8);
  titleCard.style.opacity = ta.toFixed(3);
  titleCard.style.transform = `translate(-50%, -50%) scale(${(0.985 + 0.015 * easeOut(clamp01((t - tc.t0) / 2))).toFixed(4)})`;
  const ec = EP.endCard;
  endCard.style.opacity = fadeInOut(t, ec.t0, ec.t1, 0.9).toFixed(3);
}

/* 颗粒 */
const grainCv = document.getElementById('grain');
const gctx = grainCv.getContext('2d');
const GRAIN = [];
function buildGrain() {
  const r = rng(20261207);
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const cc = c.getContext('2d');
    const img = cc.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 256);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    cc.putImageData(img, 0, 0);
    GRAIN.push(c);
  }
}
function drawGrain(t) {
  const f = Math.round(t * EP.fps);
  gctx.clearRect(0, 0, W, H);
  gctx.save();
  gctx.globalAlpha = 0.032;
  const ox = (f * 71) % 256, oy = (f * 137) % 256;
  const pat = gctx.createPattern(GRAIN[f % 4], 'repeat');
  gctx.translate(-ox, -oy);
  gctx.fillStyle = pat;
  gctx.fillRect(ox, oy, W, H);
  gctx.restore();
}

/* ==================================================================
   主循环
   ================================================================== */
function render(t) {
  t = clamp(t, 0, EP.duration - 1 / EP.fps);
  drawViz(t);
  updateBoard(t);
  updateHUD(t);
  updateSubs(t);
  updateCards(t);
  drawGrain(t);
  window.__ready = true;
}

function boot() {
  buildBoard();
  measureBoard();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureBoard);
  buildGrain();
  document.getElementById('tc-title').textContent = EP.title;
  document.getElementById('tc-sub').textContent = EP.subtitle;
  try {
    katex.render(String.raw`L \;-\; y'\frac{\partial L}{\partial y'} \;=\; C`,
                 document.getElementById('ec-formula'),
                 { displayMode: true, throwOnError: false });
  } catch (e) { /* noop */ }
  const q = new URLSearchParams(location.search);
  const t0 = parseFloat(q.get('t') || '0');
  render(t0);
  window.__film = { duration: EP.duration, fps: EP.fps, seek: tt => { render(tt); return true; } };
}

window.addEventListener('DOMContentLoaded', boot);

