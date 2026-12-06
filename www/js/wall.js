/* Geld – Hintergrundbilder: 8 eigene (werden auf dem Handy gezeichnet), eigenes Foto oder das vom Startbildschirm */
'use strict';

const BG_KEY = 'geldapp.bg';
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); };
/** Gewählter Hintergrund: 'soft' (sanfte Farbflecken), 'photo' (eigenes Bild) oder eine der Tapeten unten */
function bgStyle() {
  const s = S.settings.bgStyle;
  if (s === 'vivid') return 'wellen';
  if (s && (s === 'soft' || s === 'photo' || WALLS.some((w) => w.id === s))) return s;
  return glassMode() === 'liquid' ? 'wellen' : 'soft';
}

/* ---------- Zeichenhilfen ---------- */
const wRand = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function wGrad(x, x0, y0, x1, y1, stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function wFill(x, W, H, stops, diag) { x.fillStyle = wGrad(x, 0, 0, diag ? W : 0, H, stops); x.fillRect(0, 0, W, H); }
function wRidge(x, W, H, y0, amp, seed, color, steps = 9) {
  const R = wRand(seed); x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= steps; i++) x.lineTo(W * i / steps, y0 - R() * amp);
  x.lineTo(W, H); x.closePath(); x.fillStyle = color; x.fill();
}

/* ---------- Die 8 Tapeten ---------- */
const WALLS = [
  { id: 'wellen', name: 'Smaragd', draw(x, W, H, dark) {
    // Farbwellen mit klaren Kanten – daran sieht man die Lichtbrechung am besten
    const c = dark ? ['#020906', '#06190f', '#0a3d29', '#126245', '#7a5c1c', '#1b3f73', '#6e3224', '#2f7a5a']
      : ['#e7f6ec', '#bfe8cf', '#2fb57a', '#0d8a5c', '#ffcf5c', '#4f9fe8', '#ff8a5c', '#a6e35a'];
    const sx = W / 400; const sy = H / 860; x.save(); x.scale(sx, sy);
    x.fillStyle = wGrad(x, 0, 0, 0, 860, [c[0], c[1]]); x.fillRect(0, 0, 400, 860);
    const band = (d) => x.fill(new Path2D(d));
    x.fillStyle = c[4]; x.beginPath(); x.arc(330, 70, 74, 0, 7); x.fill();
    x.fillStyle = wGrad(x, 0, 140, 400, 400, [c[7], c[2], c[3]]); band('M-40 150 C 90 60 210 290 440 140 L 440 360 C 290 470 120 260 -40 400 Z');
    x.strokeStyle = c[0]; x.globalAlpha = 0.7; x.lineWidth = 7; x.stroke(new Path2D('M-40 300 C 100 220 240 420 440 290')); x.globalAlpha = 1;
    x.fillStyle = c[5]; x.beginPath(); x.arc(70, 470, 46, 0, 7); x.fill();
    x.fillStyle = wGrad(x, 0, 0, 400, 0, [c[4], c[6]]); band('M-40 500 C 120 410 260 620 440 480 L 440 610 C 280 730 140 540 -40 670 Z');
    x.globalAlpha = 0.55; x.lineWidth = 5; x.stroke(new Path2D('M-40 580 C 110 520 270 690 440 560')); x.globalAlpha = 1;
    x.fillStyle = c[7]; x.beginPath(); x.arc(300, 690, 30, 0, 7); x.fill();
    x.fillStyle = wGrad(x, 400, 700, 0, 900, [c[5], c[3]]); band('M-40 730 C 90 660 250 850 440 720 L 440 900 L -40 900 Z');
    x.restore();
  } },
  { id: 'aurora', name: 'Polarlicht', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(7);
    wFill(x, W, H, dark ? ['#01060d', '#04182a', '#06302e', '#041a14'] : ['#bfe0ff', '#d9ccff', '#c9f5e3', '#e9f7ef']);
    if (dark) { for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.6})`; const r = (R() < 0.08 ? 1.6 : 0.8) * u; x.fillRect(R() * W, R() * H * 0.75, r, r); } }
    x.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    const rib = [['#2dffa0', 0.2, 0.9, 1.6], ['#29d3ff', 0.33, 1.4, 0.4], ['#b77bff', 0.46, 0.8, 2.6], ['#3dff8b', 0.58, 1.2, 4.1]];
    rib.forEach(([col, base, f, ph], k) => {
      x.fillStyle = col;
      for (let px = 0; px < W; px += 2 * u) {
        const t = px / W; const y = H * base + Math.sin(t * Math.PI * 2 * f + ph) * H * 0.06 + Math.sin(t * 17 + k) * H * 0.012;
        const len = H * (0.12 + 0.08 * Math.sin(t * 9 + ph * 2) ** 2);
        const a = dark ? 0.09 : 0.06;
        x.globalAlpha = a * 0.5; x.fillRect(px, y - len, 2 * u + 0.5, len);
        x.globalAlpha = a; x.fillRect(px, y - len * 0.45, 2 * u + 0.5, len * 0.45);
        x.globalAlpha = a * 3.2; x.fillRect(px, y - 4 * u, 2 * u + 0.5, 4 * u);
      }
    });
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    wRidge(x, W, H, H * 0.8, H * 0.1, 3, dark ? '#061d18' : '#7fb8a2', 7);
    wRidge(x, W, H, H * 0.88, H * 0.07, 11, dark ? '#020b08' : '#4f8f78', 11);
    // Tannen
    const T = wRand(5); x.fillStyle = dark ? '#010604' : '#2f6b57';
    for (let i = 0; i < 26; i++) { const tx = T() * W; const th = (24 + T() * 46) * u; const ty = H * (0.92 + T() * 0.06); x.beginPath(); x.moveTo(tx, ty - th); x.lineTo(tx + th * 0.28, ty); x.lineTo(tx - th * 0.28, ty); x.fill(); }
    x.fillRect(0, H * 0.965, W, H);
  } },
  { id: 'gold', name: 'Goldregen', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(21);
    const g = x.createRadialGradient(W * 0.3, H * 0.3, 0, W * 0.5, H * 0.5, H * 0.8);
    (dark ? ['#2a1d06', '#120c03', '#040301'] : ['#fff8e6', '#f6e3b4', '#e9c97e']).forEach((c, i) => g.addColorStop(i / 2, c));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (let i = 0; i < 46; i++) {
      const cx = R() * W; const cy = R() * H; const r = (12 + R() ** 2 * 80) * u;
      const warm = R() < 0.75; const a = dark ? 0.18 + R() * 0.3 : 0.25 + R() * 0.35;
      const col = warm ? (dark ? '255,190,70' : '214,150,40') : '255,250,235';
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, `rgba(${col},${a * 0.55})`); rg.addColorStop(0.82, `rgba(${col},${a * 0.8})`); rg.addColorStop(0.92, `rgba(${col},${a})`); rg.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = rg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
    // Lichtstreifen
    x.globalAlpha = dark ? 0.22 : 0.35;
    for (let i = 0; i < 5; i++) { const y0 = R() * H; x.fillStyle = wGrad(x, 0, y0, W, y0 - H * 0.3, ['rgba(255,220,130,0)', dark ? 'rgba(255,215,120,.9)' : 'rgba(255,255,255,.95)', 'rgba(255,220,130,0)']); x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0 - H * 0.3); x.lineTo(W, y0 - H * 0.3 + 6 * u); x.lineTo(0, y0 + 6 * u); x.fill(); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  } },
  { id: 'schein', name: 'Geldschein', draw(x, W, H, dark) {
    const u = W / 400;
    wFill(x, W, H, dark ? ['#05150f', '#082027', '#0c2a1d', '#1d1709'] : ['#e3f3e7', '#cde6ef', '#e1f0dc', '#f4e8c9'], true);
    const cols = dark ? ['rgba(63,211,155,.55)', 'rgba(91,143,232,.5)', 'rgba(224,176,74,.5)'] : ['rgba(31,128,90,.5)', 'rgba(48,96,170,.42)', 'rgba(170,120,30,.45)'];
    x.lineWidth = 0.9 * u;
    // Guilloche-Rosetten wie auf echten Scheinen
    const rose = (cx, cy, Rr, k, n, col) => {
      x.strokeStyle = col; x.beginPath();
      for (let i = 0; i <= 2600; i++) {
        const t = i / 2600 * Math.PI * 2 * n;
        const r = Rr * (0.62 + 0.38 * Math.cos(k * t / n)) ;
        const a = t + 0.35 * Math.sin(t * 7 / n);
        const px = cx + r * Math.cos(a); const py = cy + r * Math.sin(a);
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    };
    for (let j = 0; j < 9; j++) rose(W * 0.74, H * 0.2, (130 - j * 9) * u, 13, 1, cols[j % 2 ? 1 : 0]);
    for (let j = 0; j < 8; j++) rose(W * 0.2, H * 0.62, (120 - j * 10) * u, 11, 1, cols[j % 2 ? 2 : 0]);
    for (let j = 0; j < 6; j++) rose(W * 0.78, H * 0.9, (95 - j * 11) * u, 9, 1, cols[j % 2 ? 1 : 2]);
    // Wellenbänder
    for (let j = 0; j < 34; j++) {
      x.strokeStyle = cols[j % 3]; x.beginPath();
      for (let px = -10; px <= W + 10; px += 4 * u) { const py = H * 0.4 + j * 3.2 * u + Math.sin(px / W * Math.PI * 3 + j * 0.22) * 28 * u + Math.sin(px / W * 13 + j * 0.5) * 6 * u; if (px < 0) x.moveTo(px, py); else x.lineTo(px, py); }
      x.stroke();
    }
    // großes €
    x.font = `800 ${Math.round(300 * u)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 2.2 * u; x.strokeStyle = dark ? 'rgba(224,176,74,.45)' : 'rgba(31,128,90,.35)'; x.strokeText('€', W * 0.55, H * 0.66);
    x.fillStyle = dark ? 'rgba(224,176,74,.07)' : 'rgba(31,128,90,.06)'; x.fillText('€', W * 0.55, H * 0.66);
  } },
  { id: 'prisma', name: 'Prisma', draw(x, W, H, dark) {
    const R = wRand(42); const cols = 6; const rows = Math.round(cols * H / W);
    const pts = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows;
      pts.push([i / cols * W + (edge && (i === 0 || i === cols) ? 0 : (R() - 0.5) * W / cols * 0.8), j / rows * H + (edge && (j === 0 || j === rows) ? 0 : (R() - 0.5) * H / rows * 0.8)]);
    }
    const P = (i, j) => pts[j * (cols + 1) + i];
    const pal = dark ? [[4, 22, 40], [8, 70, 64], [14, 110, 80], [30, 60, 120], [60, 30, 90]] : [[180, 236, 214], [100, 205, 170], [120, 180, 240], [250, 214, 120], [255, 170, 150]];
    const col = (fx, fy) => {
      const t = clamp(fy * 0.75 + fx * 0.35 + (R() - 0.5) * 0.12, 0, 0.999) * (pal.length - 1); const a = pal[Math.floor(t)]; const b = pal[Math.floor(t) + 1]; const f = t % 1;
      const l = (R() - 0.5) * (dark ? 18 : 26);
      return `rgb(${[0, 1, 2].map((k) => Math.round(clamp(a[k] + (b[k] - a[k]) * f + l, 0, 255))).join(',')})`;
    };
    x.lineJoin = 'round'; x.lineWidth = 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = P(i, j); const b = P(i + 1, j); const c = P(i + 1, j + 1); const d = P(i, j + 1);
      [[a, b, c], [a, c, d]].forEach((tri) => {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3; const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        x.fillStyle = col(cx / W, cy / H); x.strokeStyle = x.fillStyle;
        x.beginPath(); x.moveTo(tri[0][0], tri[0][1]); x.lineTo(tri[1][0], tri[1][1]); x.lineTo(tri[2][0], tri[2][1]); x.closePath(); x.fill(); x.stroke();
      });
    }
    // helle Kanten
    x.strokeStyle = dark ? 'rgba(120,255,200,.10)' : 'rgba(255,255,255,.35)'; x.lineWidth = W / 400;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = P(i, j); const c = P(i + 1, j + 1); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(c[0], c[1]); x.stroke(); }
  } },
  { id: 'sonne', name: 'Abendsonne', draw(x, W, H, dark) {
    const u = W / 400;
    const sky = dark ? ['#0d0420', '#2a0c3d', '#5a1846', '#8a2c4a'] : ['#ffe3b8', '#ffb8c6', '#d6a6ff', '#9fb5ff'];
    wFill(x, W, H, sky);
    const cx = W * 0.5; const cy = H * 0.42; const r = W * 0.34;
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
    x.fillStyle = wGrad(x, 0, cy - r, 0, cy + r, dark ? ['#ffd166', '#ff7a59', '#d6337a'] : ['#fff27a', '#ffad5a', '#ff5d8f']); x.fillRect(cx - r, cy - r, r * 2, r * 2);
    // Streifen unten im Kreis
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = cy + r * (0.05 + i * 0.14); x.fillRect(cx - r, y, r * 2, (2 + i * 2.2) * u); }
    x.restore();
    // Berge
    const m = dark ? ['#3a1240', '#250a2e', '#14061c'] : ['#c48ad6', '#8d63c9', '#5a43a3'];
    wRidge(x, W, H, H * 0.66, H * 0.1, 4, m[0], 6);
    wRidge(x, W, H, H * 0.76, H * 0.08, 9, m[1], 8);
    wRidge(x, W, H, H * 0.86, H * 0.06, 13, m[2], 10);
    // Gitterboden
    x.strokeStyle = dark ? 'rgba(255,120,200,.35)' : 'rgba(255,255,255,.45)'; x.lineWidth = 1.2 * u;
    const top = H * 0.9;
    for (let i = 0; i < 9; i++) { const y = top + (H - top) * (i / 8) ** 1.6; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(cx + i * 18 * u, top); x.lineTo(cx + i * 80 * u, H); x.stroke(); }
  } },
  { id: 'boerse', name: 'Börse', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(9);
    wFill(x, W, H, dark ? ['#020c08', '#051a17', '#07182a'] : ['#f4faf6', '#e3f1ea', '#e2ebf7']);
    x.strokeStyle = dark ? 'rgba(80,255,180,.08)' : 'rgba(20,90,60,.08)'; x.lineWidth = u;
    for (let gx = 0; gx < W; gx += 40 * u) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
    for (let gy = 0; gy < H; gy += 40 * u) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
    // Kerzen
    let v = H * 0.36;
    for (let i = 0; i < 22; i++) {
      const cx = (i + 0.5) / 22 * W; const o = v; v += (R() - 0.47) * 28 * u; const hi = Math.min(o, v) - R() * 14 * u; const lo = Math.max(o, v) + R() * 14 * u;
      const up = v < o; x.strokeStyle = x.fillStyle = up ? (dark ? '#2df59a' : '#14a06a') : (dark ? '#ff5f6d' : '#e0464f');
      x.lineWidth = 1.4 * u; x.beginPath(); x.moveTo(cx, hi); x.lineTo(cx, lo); x.stroke();
      x.fillRect(cx - 5 * u, Math.min(o, v), 10 * u, Math.max(2 * u, Math.abs(v - o)));
    }
    // Kurslinien mit Leuchten
    const lines = dark ? [['#38ffb0', 0.62], ['#4fd2ff', 0.75], ['#d07bff', 0.86]] : [['#13a36b', 0.62], ['#2f7fe0', 0.75], ['#f08a24', 0.86]];
    lines.forEach(([c, base], k) => {
      const pts = []; let y = H * base;
      for (let px = 0; px <= W; px += 10 * u) { y += (R() - 0.52) * 16 * u; pts.push([px, y]); }
      x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
      if (k === 0) { x.save(); x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fillStyle = wGrad(x, 0, H * base - 60 * u, 0, H, [dark ? 'rgba(56,255,176,.28)' : 'rgba(19,163,107,.22)', 'rgba(0,0,0,0)']); x.fill(); x.restore(); x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); }
      x.strokeStyle = c; x.lineWidth = 2.6 * u; x.lineJoin = 'round'; x.shadowColor = c; x.shadowBlur = dark ? 14 * u : 4 * u; x.stroke(); x.shadowBlur = 0;
    });
  } },
  { id: 'muenzen', name: 'Münzen', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(77);
    wFill(x, W, H, dark ? ['#03110a', '#072519', '#0b301f'] : ['#eaf7ee', '#cdebd8', '#b5e0c6'], true);
    const coins = [];
    for (let i = 0; i < 24; i++) coins.push({ cx: R() * W, cy: R() * H, r: (16 + R() ** 1.5 * 46) * u, tilt: 0.45 + R() * 0.55, rot: R() * Math.PI, bi: R() < 0.4 });
    coins.sort((a, b) => a.r - b.r).forEach((c) => {
      x.save(); x.translate(c.cx, c.cy); x.rotate(c.rot); x.scale(1, c.tilt);
      x.shadowColor = dark ? 'rgba(0,0,0,.6)' : 'rgba(30,80,50,.3)'; x.shadowBlur = c.r * 0.5; x.shadowOffsetY = c.r * 0.2;
      // Rand (Dicke)
      x.fillStyle = dark ? '#6b4a10' : '#a9791f'; x.beginPath(); x.arc(0, c.r * 0.08 / c.tilt, c.r, 0, 7); x.fill(); x.shadowColor = 'transparent';
      const g = x.createRadialGradient(-c.r * 0.35, -c.r * 0.35, c.r * 0.1, 0, 0, c.r);
      if (c.bi) { g.addColorStop(0, '#fff6cc'); g.addColorStop(0.6, '#e2b84e'); g.addColorStop(1, '#9c6c16'); } else { g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, '#d9a33a'); g.addColorStop(1, '#8a5a10'); }
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, c.r, 0, 7); x.fill();
      if (c.bi) { const s = x.createRadialGradient(-c.r * 0.2, -c.r * 0.2, 0, 0, 0, c.r * 0.62); s.addColorStop(0, '#ffffff'); s.addColorStop(1, '#9aa3ad'); x.fillStyle = s; x.beginPath(); x.arc(0, 0, c.r * 0.62, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(255,240,190,.7)'; x.lineWidth = Math.max(1, c.r * 0.05); x.beginPath(); x.arc(0, 0, c.r * 0.88, 0, 7); x.stroke();
      x.fillStyle = c.bi ? 'rgba(70,80,90,.55)' : 'rgba(110,70,10,.55)'; x.font = `800 ${Math.round(c.r * 0.9)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('€', 0, c.r * 0.04);
      x.restore();
    });
  } }
];

/* ---------- Rendern und zwischenspeichern ---------- */
const WALL = { url: {}, thumbs: {}, busy: null };
function wallSize() {
  const k = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(screen.width || innerWidth, innerWidth); const h = Math.max(screen.height || innerHeight, innerHeight);
  return [Math.round(Math.min(w, 700) * k), Math.round(Math.min(h, 1500) * k)];
}
function wallCanvas(id, W, H, dark) {
  const w = WALLS.find((q) => q.id === id) || WALLS[0];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); w.draw(x, W, H, dark);
  return c;
}
/** Tapete als Bild-URL – einmal gezeichnet, danach aus dem Speicher (IndexedDB) */
async function wallURL(id, dark) {
  const [W, H] = wallSize(); const key = `wall:${id}:${dark ? 'd' : 'l'}:${W}x${H}`;
  if (WALL.url[key]) return WALL.url[key];
  let blob = typeof photoGet === 'function' ? await photoGet(key) : null;
  if (!(blob instanceof Blob)) {
    const c = wallCanvas(id, W, H, dark);
    blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
    if (blob && typeof photoPut === 'function') photoPut(key, blob);
  }
  if (!blob) return '';
  WALL.url[key] = URL.createObjectURL(blob);
  return WALL.url[key];
}
function wallThumb(id, dark) {
  const k = id + (dark ? 'd' : 'l');
  if (!WALL.thumbs[k]) WALL.thumbs[k] = wallCanvas(id, 180, 320, dark).toDataURL('image/jpeg', 0.85);
  return WALL.thumbs[k];
}
/** Hintergrund setzen (aus applyTheme über lgSync) */
async function bgSync() {
  const bg = $('.bg'); if (!bg) return;
  const s = bgStyle(); const dark = isDark();
  const key = s + (s === 'photo' ? ':' + (S.settings.bgPhotoTs || 0) : ':' + (dark ? 'd' : 'l'));
  if (bg.dataset.wall === key) return;
  bg.dataset.wall = key;
  let img = '';
  if (s === 'photo') { let d = null; try { d = localStorage.getItem(BG_KEY); } catch (e) { /* kein Speicher */ } if (d) img = d; }
  else if (s !== 'soft') img = await wallURL(s, dark);
  if (bg.dataset.wall !== key) return; // inzwischen umgestellt
  bg.classList.toggle('wall', !!img); bg.classList.toggle('photo', s === 'photo' && !!img);
  bg.style.backgroundImage = img ? `url("${img}")` : '';
}
function setBgPhoto(data, msg) {
  try { localStorage.setItem(BG_KEY, data); } catch (e) { toast('Bild ist zu groß'); return; }
  S.settings.bgStyle = 'photo'; S.settings.bgPhotoTs = Date.now(); save(); bgSync(); render(false); toast(msg || 'Hintergrund gesetzt');
}
function pickBgPhoto() { pickImage(false, 1440, 0.86).then((d) => { if (d) setBgPhoto(d); }); }

/* ---------- Bild vom Startbildschirm übernehmen ---------- */
let wallWait = false;
async function takeHomeWallpaper(again) {
  const P = plugin('HomeWallpaper');
  if (!isNative() || !P) { toast('Das geht nur in der App – wähl stattdessen ein Foto'); return; }
  let r = {}; try { r = await P.get(); } catch (e) { r = { error: String(e && e.message) }; }
  if (r.data) { closeSheet(); setBgPhoto(r.data, 'Hintergrund vom Startbildschirm übernommen'); return; }
  const fromWidget = r.widget ? `<button type="button" class="btn ghost" id="hw-widget">${svg('image')}Bild vom Widget nehmen</button>` : '';
  if (r.need === 'permission') {
    if (again) { toast('Noch keine Erlaubnis – du kannst auch ein Foto wählen'); }
    openSheet(`<div class="cs-head">${catIcon({ color: '#2F6FD6', icon: 'image' }, 52)}<div class="grow"><h2>Bild vom Startbildschirm</h2><span class="small">Einmal kurz erlauben</span></div></div>
      <p class="muted" style="margin:0">Android gibt das Hintergrundbild nur an Apps heraus, die <b>„Zugriff auf alle Dateien“</b> haben. Geld liest damit nur dein Hintergrundbild, kopiert es in die App und schickt nichts weg.</p>
      <p class="small" style="margin:0">Danach kannst du die Erlaubnis gleich wieder ausschalten – das Bild bleibt.</p>
      <button type="button" class="btn" id="hw-perm">${svg('gear')}Erlaubnis öffnen</button>${fromWidget}
      <button type="button" class="btn ghost" id="hw-pick">${svg('image')}Lieber selbst ein Foto wählen</button>`, (el) => {
      $('#hw-perm', el).onclick = () => { wallWait = true; P.openSettings().catch(() => toast('Einstellungen ließen sich nicht öffnen')); };
      $('#hw-pick', el).onclick = () => { closeSheet(); pickBgPhoto(); };
      if ($('#hw-widget', el)) $('#hw-widget', el).onclick = () => P.fromWidget().then((w) => { if (w && w.data) { closeSheet(); setBgPhoto(w.data, 'Bild vom Widget übernommen'); } }).catch(() => toast('Ging nicht'));
    });
    return;
  }
  openSheet(`<h2>Ging leider nicht</h2><p class="muted" style="margin:0">${r.error === 'live' ? 'Du hast ein bewegtes Hintergrundbild – davon gibt Android kein Bild heraus.' : 'Android hat das Hintergrundbild nicht herausgegeben.'} Mach einfach einen Screenshot vom leeren Startbildschirm und wähl ihn als Foto.</p>
    ${fromWidget}<button type="button" class="btn" id="hw-pick">${svg('image')}Foto wählen</button>`, (el) => {
    $('#hw-pick', el).onclick = () => { closeSheet(); pickBgPhoto(); };
    if ($('#hw-widget', el)) $('#hw-widget', el).onclick = () => P.fromWidget().then((w) => { if (w && w.data) { closeSheet(); setBgPhoto(w.data, 'Bild vom Widget übernommen'); } }).catch(() => toast('Ging nicht'));
  });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wallWait) { wallWait = false; setTimeout(() => takeHomeWallpaper(true), 400); } });

/* ---------- Auswahl ---------- */
const bgName = (s) => (s === 'soft' ? 'Sanft' : s === 'photo' ? 'Eigenes Foto' : (WALLS.find((w) => w.id === s) || {}).name || '');
function bgPickSheet() {
  const dark = isDark(); const cur = bgStyle();
  const tile = (id, label, inner, extra = '') => `<button type="button" class="wp-tile${cur === id ? ' on' : ''}" data-wp="${id}" ${extra}><span class="wp-img">${inner}</span><span class="wp-l">${label}</span></button>`;
  let photo = null; try { photo = localStorage.getItem(BG_KEY); } catch (e) { /* */ }
  openSheet(`<h2>Hintergrund</h2>
    <p class="small" style="margin:0 2px">Mit Liquid Glass am schönsten: kräftige Bilder mit klaren Kanten – daran sieht man die Lichtbrechung.</p>
    <div class="wp-grid">
      ${tile('soft', 'Sanft', '<i class="wp-soft"></i>')}
      ${WALLS.map((w) => tile(w.id, w.name, `<img src="${wallThumb(w.id, dark)}" alt="">`)).join('')}
      ${photo ? tile('photo', 'Eigenes Foto', `<img src="${photo}" alt="">`) : ''}
    </div>
    <div class="two-btns"><button type="button" class="btn ghost" id="wp-photo">${svg('image')}Foto wählen</button><button type="button" class="btn ghost" id="wp-home">${svg('home')}Startbildschirm</button></div>`, (el) => {
    $$('[data-wp]', el).forEach((b) => b.onclick = () => {
      $$('.wp-tile', el).forEach((t) => t.classList.toggle('on', t === b)); vibrate(8);
      S.settings.bgStyle = b.dataset.wp; save(); bgSync();
      const r = $('#s-bgname'); if (r) r.textContent = bgName(b.dataset.wp);
    });
    $('#wp-photo', el).onclick = () => { closeSheet(); pickBgPhoto(); };
    $('#wp-home', el).onclick = () => takeHomeWallpaper();
  });
}
