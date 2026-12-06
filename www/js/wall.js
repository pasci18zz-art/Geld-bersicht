/* Geld – Hintergrundbilder: 14 eigene (werden auf dem Handy gezeichnet), eigenes Foto oder das vom Startbildschirm */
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

/* ---------- Die 14 Tapeten ---------- */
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
  } },
  { id: 'skyline', name: 'Skyline', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(31);
    wFill(x, W, H, dark ? ['#03040f', '#0b1236', '#2a1a55', '#6a2a5c'] : ['#7cc4ff', '#bfe0ff', '#ffe0c4', '#ffbe98']);
    if (dark) { for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.6})`; const r = (R() < 0.1 ? 1.6 : 0.8) * u; x.fillRect(R() * W, R() * H * 0.5, r, r); } }
    // Mond bzw. Sonne mit Schein
    const mx = W * 0.74; const my = H * 0.2; const mr = 30 * u;
    const halo = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    halo.addColorStop(0, dark ? 'rgba(255,230,190,.35)' : 'rgba(255,255,230,.7)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = halo; x.fillRect(0, 0, W, H);
    x.fillStyle = dark ? '#ffe9c2' : '#fff6d8'; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
    // drei Reihen Hochhäuser, vorne dunkler und größer
    const rows = dark ? [['#1b1d4a', 0.5, 0.75], ['#111233', 0.6, 0.85], ['#06071a', 0.72, 1]] : [['#a7b6e6', 0.5, 0.35], ['#7487c6', 0.6, 0.5], ['#3e4f8e', 0.72, 0.7]];
    rows.forEach(([col, top, lit], L) => {
      let px = -8 * u;
      while (px < W) {
        const bw = (22 + R() * 40) * u * (1 + L * 0.35); const bt = H * (top + R() * 0.16 - (R() < 0.18 ? 0.12 : 0));
        x.fillStyle = col; x.fillRect(px, bt, bw, H - bt);
        if (R() < 0.3) { x.fillRect(px + bw * 0.45, bt - 22 * u, 2 * u, 22 * u); }
        if (R() < 0.25) { x.beginPath(); x.moveTo(px, bt); x.lineTo(px + bw / 2, bt - bw * 0.35); x.lineTo(px + bw, bt); x.fill(); }
        // Fenster
        const ww = 3.2 * u * (1 + L * 0.3); const gap = ww * 1.9;
        for (let wy = bt + gap; wy < H - gap; wy += gap * 1.25) for (let wx = px + gap * 0.6; wx < px + bw - ww - 2 * u; wx += gap) {
          if (R() < (dark ? 0.42 : 0.5) * lit) { x.fillStyle = dark ? (R() < 0.8 ? 'rgba(255,205,110,.9)' : 'rgba(140,220,255,.85)') : 'rgba(255,255,255,.55)'; x.fillRect(wx, wy, ww, ww * 1.3); }
        }
        x.fillStyle = col; px += bw + (R() < 0.3 ? 6 * u : 1 * u);
      }
    });
    // Dunst über dem Boden
    x.fillStyle = wGrad(x, 0, H * 0.82, 0, H, ['rgba(0,0,0,0)', dark ? 'rgba(255,90,160,.18)' : 'rgba(255,190,150,.35)']); x.fillRect(0, H * 0.82, W, H * 0.18);
  } },
  { id: 'marmor', name: 'Marmor', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(58);
    wFill(x, W, H, dark ? ['#08090b', '#16181c', '#0c0d10', '#121418'] : ['#fbfaf7', '#eeebe5', '#f7f4ef', '#e9e5de'], true);
    for (let i = 0; i < 40; i++) {
      const cx = R() * W; const cy = R() * H; const r = (60 + R() * 160) * u; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, dark ? 'rgba(120,130,150,.07)' : 'rgba(120,110,100,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    x.lineCap = 'round';
    const vein = (sx, sy, ang, len, w0, col, glow, depth) => {
      let px = sx; let py = sy; let a = ang; const n = Math.round(len / (5 * u));
      for (let i = 0; i < n; i++) {
        a += (R() - 0.5) * 0.45; const nx = px + Math.cos(a) * 5 * u; const ny = py + Math.sin(a) * 5 * u;
        const t = i / n; x.lineWidth = Math.max(0.4 * u, w0 * (0.25 + Math.sin(t * Math.PI) * (0.6 + R() * 0.4)));
        x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = glow;
        x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny;
        if (depth < 2 && R() < 0.025) vein(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), len * 0.35, w0 * 0.5, col, glow, depth + 1);
      }
    };
    const grey = dark ? 'rgba(200,205,215,.28)' : 'rgba(90,85,80,.32)';
    for (let i = 0; i < 9; i++) vein(-20 * u, R() * H, -0.6 + R() * 0.9, W * (1 + R()), (1.5 + R() * 2.5) * u, grey, 0, 0);
    const gold = dark ? '#e2b55a' : '#c49a3c';
    for (let i = 0; i < 4; i++) vein(R() * W * 0.3, R() * H, -0.9 + R() * 1.6, W * 1.3, (3 + R() * 3) * u, gold, dark ? 8 * u : 2 * u, 0);
    x.shadowBlur = 0;
  } },
  { id: 'ozean', name: 'Ozean', draw(x, W, H, dark) {
    const u = W / 400;
    wFill(x, W, H, dark ? ['#01040c', '#04122a', '#0a2244'] : ['#e8fbff', '#c3eef8', '#9fe2f0']);
    if (dark) { const g = x.createRadialGradient(W * 0.3, H * 0.12, 0, W * 0.3, H * 0.12, W * 0.6); g.addColorStop(0, 'rgba(160,210,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#e6f2ff'; x.beginPath(); x.arc(W * 0.3, H * 0.12, 22 * u, 0, 7); x.fill(); }
    else { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(W * 0.78, H * 0.1, 34 * u, 0, 7); x.fill(); }
    const pal = dark ? ['#0f5577', '#0d4868', '#0b3b5a', '#09304d', '#072641', '#061d35', '#04152a', '#030e1f'] : ['#86e3e8', '#55cfdc', '#2fb4d4', '#1f94c6', '#1a74b0', '#155894', '#103f76', '#0b2c58'];
    pal.forEach((c, k) => {
      const y0 = H * (0.24 + k * 0.1); const amp = (12 + k * 3) * u; const f = 1 + (k % 3) * 0.5; const ph = k * 1.7;
      const yAt = (px) => y0 + Math.sin(px / W * Math.PI * 2 * f + ph) * amp + Math.sin(px / W * 11 + k * 3) * amp * 0.22;
      x.beginPath(); x.moveTo(0, H);
      for (let px = 0; px <= W; px += 4 * u) x.lineTo(px, yAt(px));
      x.lineTo(W, H); x.closePath();
      x.fillStyle = wGrad(x, 0, y0 - amp, 0, y0 + H * 0.25, [c, pal[Math.min(k + 2, pal.length - 1)]]); x.fill();
      x.beginPath(); for (let px = 0; px <= W; px += 4 * u) (px ? x.lineTo(px, yAt(px)) : x.moveTo(px, yAt(px)));
      x.strokeStyle = dark ? 'rgba(170,220,255,.22)' : 'rgba(255,255,255,.7)'; x.lineWidth = (2.5 - k * 0.15) * u; x.stroke();
    });
  } },
  { id: 'duenen', name: 'Dünen', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(14);
    wFill(x, W, H, dark ? ['#07061a', '#1a1440', '#3d2457', '#6b3459'] : ['#ffe7b8', '#ffcf96', '#ffb38f', '#f59a86']);
    const sx = W * 0.32; const sy = H * 0.3; const sr = 46 * u;
    const g = x.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4); g.addColorStop(0, dark ? 'rgba(255,200,230,.25)' : 'rgba(255,250,220,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = dark ? '#ffd9ec' : '#fff8e0'; x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill();
    const lit = dark ? ['#5b3a7a', '#4c3070', '#3d2862', '#2e1f50', '#20163d', '#140d2b'] : ['#f6c18a', '#efab72', '#e5955f', '#d8804f', '#c76b42', '#b05836'];
    const shade = dark ? ['#2a1a45', '#22153b', '#1b1131', '#140d27', '#0e091d', '#080512'] : ['#d98f63', '#c97a52', '#b86845', '#a5583a', '#8f4930', '#783c27'];
    for (let k = 0; k < 6; k++) {
      const base = H * (0.46 + k * 0.095); const peaks = [];
      for (let i = -1; i <= 3; i++) peaks.push([W * (i * 0.42 + R() * 0.25), base - (20 + R() * 50) * u]);
      // Kamm: hell links vom Grat, dunkel rechts
      x.beginPath(); x.moveTo(-10, H);
      peaks.forEach(([px, py], i) => { const prev = i ? peaks[i - 1] : [-W * 0.6, base]; x.bezierCurveTo(prev[0] + (px - prev[0]) * 0.5, base + 18 * u, px - 30 * u, py, px, py); });
      x.lineTo(W + 10, base + 10 * u); x.lineTo(W + 10, H); x.closePath();
      x.fillStyle = wGrad(x, 0, base - 70 * u, W, base + 60 * u, [lit[k], shade[k]]); x.fill();
      x.save(); x.clip();
      peaks.forEach(([px, py]) => { x.fillStyle = shade[k]; x.globalAlpha = 0.55; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 40 * u, py + 40 * u, px + 20 * u, H); x.lineTo(px + 260 * u, H); x.lineTo(px + 260 * u, py); x.fill(); });
      x.restore(); x.globalAlpha = 1;
    }
  } },
  { id: 'neon', name: 'Neon', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(66);
    wFill(x, W, H, dark ? ['#06020e', '#0d0522', '#05091a'] : ['#fff4fb', '#eef3ff', '#fff7ec'], true);
    const cols = dark ? ['#ff3dc8', '#2ef2ff', '#b4ff39', '#ffb020', '#8c6bff'] : ['#ff5fa8', '#22b3d8', '#6cc72a', '#ffa41a', '#7c5cff'];
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < 22; i++) {
      const cx = (0.06 + R() * 0.88) * W; const cy = (0.04 + R() * 0.92) * H; const s = (18 + R() * 40) * u; const c = cols[i % cols.length]; const rot = R() * Math.PI;
      x.save(); x.translate(cx, cy); x.rotate(rot); x.strokeStyle = c; x.fillStyle = c; x.lineWidth = (5 + R() * 3) * u; x.shadowColor = c; x.shadowBlur = dark ? 16 * u : 0;
      const t = i % 6; x.beginPath();
      if (t === 0) x.arc(0, 0, s, 0, 7);
      else if (t === 1) { x.moveTo(0, -s); x.lineTo(s * 0.9, s * 0.6); x.lineTo(-s * 0.9, s * 0.6); x.closePath(); }
      else if (t === 2) { for (let k = 0; k <= 24; k++) { const px = -s * 1.4 + k / 24 * s * 2.8; const py = Math.sin(k / 24 * Math.PI * 3) * s * 0.3; k ? x.lineTo(px, py) : x.moveTo(px, py); } }
      else if (t === 3) { x.moveTo(-s * 0.6, 0); x.lineTo(s * 0.6, 0); x.moveTo(0, -s * 0.6); x.lineTo(0, s * 0.6); }
      else if (t === 4) { x.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4); }
      else { x.arc(0, 0, s * 0.7, 0.3, Math.PI * 1.3); }
      x.stroke();
      if (!dark && R() < 0.35) { x.globalAlpha = 0.18; x.fill(); }
      x.restore();
    }
    // Punktraster
    x.fillStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(40,40,80,.12)';
    for (let gy = 10 * u; gy < H; gy += 22 * u) for (let gx = 10 * u; gx < W; gx += 22 * u) x.fillRect(gx, gy, 1.6 * u, 1.6 * u);
  } },
  { id: 'perlen', name: 'Glasperlen', draw(x, W, H, dark) {
    const u = W / 400; const R = wRand(91);
    wFill(x, W, H, dark ? ['#050712', '#0b1026', '#130a22'] : ['#eef1ff', '#f6ecff', '#e9fbf4'], true);
    const cols = dark ? [[46, 200, 150], [70, 120, 255], [255, 90, 170], [255, 190, 60], [150, 100, 255]] : [[40, 190, 140], [80, 140, 255], [255, 110, 170], [255, 190, 70], [160, 120, 255]];
    const balls = [];
    for (let i = 0; i < 20; i++) balls.push({ cx: R() * W, cy: R() * H, r: (14 + R() ** 1.6 * 70) * u, c: cols[i % cols.length] });
    balls.sort((a, b) => a.r - b.r).forEach(({ cx, cy, r, c }) => {
      const [cr, cg, cb] = c; const dk = (f) => `rgb(${Math.round(cr * f)},${Math.round(cg * f)},${Math.round(cb * f)})`;
      x.shadowColor = dark ? `rgba(${cr},${cg},${cb},.45)` : 'rgba(40,40,90,.25)'; x.shadowBlur = r * 0.6; x.shadowOffsetY = r * 0.25;
      const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
      g.addColorStop(0, `rgb(${Math.min(255, cr + 120)},${Math.min(255, cg + 120)},${Math.min(255, cb + 120)})`); g.addColorStop(0.45, `rgb(${cr},${cg},${cb})`); g.addColorStop(1, dk(0.35));
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.shadowColor = 'transparent';
      // Glanzpunkt und Lichtkante unten
      x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(cx - r * 0.38, cy - r * 0.45, r * 0.22, r * 0.12, -0.6, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = Math.max(1, r * 0.05); x.beginPath(); x.arc(cx, cy, r * 0.86, 0.3, Math.PI - 0.3); x.stroke();
    });
    x.shadowBlur = 0; x.shadowOffsetY = 0;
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
    <p class="small" style="margin:0 2px">Tipp ein Bild an – du siehst es gleich auf deiner Startseite und kannst dort weiterwischen.</p>
    <div class="wp-grid">
      ${tile('soft', 'Sanft', '<i class="wp-soft"></i>')}
      ${WALLS.map((w) => tile(w.id, w.name, `<img src="${wallThumb(w.id, dark)}" alt="">`)).join('')}
      ${photo ? tile('photo', 'Eigenes Foto', `<img src="${photo}" alt="">`) : ''}
    </div>
    <div class="two-btns"><button type="button" class="btn ghost" id="wp-photo">${svg('image')}Foto wählen</button><button type="button" class="btn ghost" id="wp-home">${svg('home')}Startbildschirm</button></div>`, (el) => {
    // Antippen öffnet die Vorschau auf der Startseite – dort kann man weiterwischen
    $$('[data-wp]', el).forEach((b) => b.onclick = () => { vibrate(8); wpvOpen(b.dataset.wp); });
    $('#wp-photo', el).onclick = () => { closeSheet(); pickBgPhoto(); };
    $('#wp-home', el).onclick = () => takeHomeWallpaper();
  });
}

/* ---------- Vorschau: direkt auf der Startseite durchwischen ---------- */
const WPV = { on: false, paintSeq: 0 };
function wpvOpts() { let photo = null; try { photo = localStorage.getItem(BG_KEY); } catch (e) { /* */ } return ['soft', ...WALLS.map((w) => w.id), ...(photo ? ['photo'] : [])]; }
async function wpvSrc(id) {
  if (id === 'soft') return '';
  if (id === 'photo') { try { return localStorage.getItem(BG_KEY) || ''; } catch (e) { return ''; } }
  return wallURL(id, isDark());
}
/** Eine Ebene so aussehen lassen wie der Hintergrund mit dieser Wahl */
function wpvPaint(layer, id) {
  layer.dataset.id = id;
  layer.classList.toggle('wall', id !== 'soft'); layer.classList.toggle('photo', id === 'photo');
  layer.style.backgroundImage = '';
  wpvSrc(id).then((src) => { if (layer.dataset.id === id && src) layer.style.backgroundImage = `url("${src}")`; });
}
function wpvOpen(startId) {
  if (WPV.on) return;
  closeSheetNow();
  if (curPath() !== homeTab()) tabTo(homeTab());
  window.scrollTo(0, 0);
  const opts = wpvOpts(); let i = Math.max(0, opts.indexOf(startId || bgStyle()));
  const orbs = '<i class="orb a"></i><i class="orb b"></i><i class="orb c"></i><i class="orb d"></i>';
  const real = $('.bg');
  const mk = () => { const d = document.createElement('div'); d.className = 'bg wpv-l'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = orbs; real.after(d); return d; };
  const side = mk(); const cur = mk();
  side.style.transform = 'translate3d(200vw,0,0)';
  const ui = document.createElement('div'); ui.id = 'wpv';
  ui.innerHTML = `<div class="wpv-top glass lg-always"><button type="button" class="wpv-x" aria-label="Abbrechen">${svg('close')}</button>
    <div class="wpv-mid"><b id="wpv-name"></b><span class="wpv-dots">${opts.map(() => '<i></i>').join('')}</span></div>
    <button type="button" class="btn wpv-ok">${svg('check')}Nehmen</button></div>
    <div class="wpv-hint glass lg-always"><span>‹</span>Wischen zum Wechseln<span>›</span></div>`;
  document.body.appendChild(ui);
  Object.assign(WPV, { on: true, opts, cur, side, ui, pick: null });
  const W = () => innerWidth;
  const at = (k) => (k + opts.length) % opts.length;
  const show = () => {
    $('#wpv-name', ui).textContent = bgName(opts[i]);
    $$('.wpv-dots i', ui).forEach((d, k) => d.classList.toggle('on', k === i));
  };
  // Nachbarn schon mal zeichnen lassen, damit das Wischen flüssig ist
  const warm = () => { [1, -1, 2, -2].forEach((d) => { const id = opts[at(i + d)]; if (id !== 'soft' && id !== 'photo') wallURL(id, isDark()); }); };
  wpvPaint(cur, opts[i]); show(); warm();
  let x0 = null; let y0 = 0; let t0 = 0; let dx = 0; let dir = 0; let anim = false; let lock = null;
  const place = (d) => {
    WPV.cur.style.transform = `translate3d(${d}px,0,0)`;
    WPV.side.style.transform = `translate3d(${d + (dir > 0 ? W() : -W())}px,0,0)`;
  };
  const prep = (d) => { const nd = d < 0 ? 1 : -1; if (nd !== dir) { dir = nd; wpvPaint(WPV.side, opts[at(i + dir)]); } };
  const settle = (go) => {
    anim = true; const ease = 'transform .34s cubic-bezier(.2,.8,.2,1)';
    WPV.cur.style.transition = ease; WPV.side.style.transition = ease;
    place(go ? (dir > 0 ? -W() : W()) : 0);
    setTimeout(() => {
      WPV.cur.style.transition = ''; WPV.side.style.transition = '';
      if (go) { const t = WPV.cur; WPV.cur = WPV.side; WPV.side = t; i = at(i + dir); show(); warm(); vibrate(6); }
      WPV.cur.style.transform = ''; WPV.side.style.transform = 'translate3d(200vw,0,0)';
      dir = 0; anim = false;
    }, 350);
  };
  const step = (d) => { if (anim) return; prep(d); settle(true); };
  ui.addEventListener('pointerdown', (e) => {
    if (anim || e.target.closest('button, .wpv-top')) return;
    e.preventDefault(); x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); dx = 0; lock = null;
    try { ui.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  });
  ui.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (lock === null && Math.abs(dx) + Math.abs(e.clientY - y0) > 8) lock = Math.abs(dx) > Math.abs(e.clientY - y0) ? 'x' : 'y';
    if (lock === 'y') { window.scrollBy(0, -(e.clientY - y0)); y0 = e.clientY; return; }
    if (lock !== 'x' || !dx) return;
    prep(dx); place(dx);
  });
  const up = (e) => {
    if (x0 === null) return; x0 = null;
    if (lock !== 'x') {
      // Tippen links/rechts blättert auch
      if (lock === null) { const third = innerWidth / 3; if (e.clientX < third) step(1); else if (e.clientX > third * 2) step(-1); }
      return;
    }
    const v = Math.abs(dx) / Math.max(1, performance.now() - t0);
    settle(Math.abs(dx) > W() * 0.2 || (v > 0.5 && Math.abs(dx) > 30));
  };
  ui.addEventListener('pointerup', up); ui.addEventListener('pointercancel', up);
  $$('.wpv-dots i', ui).forEach((d, k) => { d.onclick = () => { if (anim || k === i) return; i = k; wpvPaint(WPV.cur, opts[i]); show(); warm(); }; });
  $('.wpv-x', ui).onclick = () => wpvClose(false);
  $('.wpv-ok', ui).onclick = () => { WPV.pick = opts[i]; wpvClose(true); };
  document.documentElement.classList.add('wpv-on');
  lgQueue();
}
/** Vorschau schließen; ok = gewählte Tapete übernehmen. Gibt true zurück, wenn etwas offen war. */
function wpvClose(ok) {
  if (!WPV.on) return false;
  WPV.on = false;
  const { ui, cur, side } = WPV;
  const done = () => {
    document.documentElement.classList.remove('wpv-on');
    ui.classList.add('out'); cur.classList.add('out'); side.remove();
    setTimeout(() => { ui.remove(); cur.remove(); }, 260);
  };
  if (ok && WPV.pick) {
    S.settings.bgStyle = WPV.pick; save();
    const r = $('#s-bgname'); if (r) r.textContent = bgName(WPV.pick);
    bgSync().then(done, done);
    toast(bgName(WPV.pick) + ' ist jetzt dein Hintergrund');
  } else done();
  return true;
}
