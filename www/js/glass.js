/* Geld – Liquid Glass (echte Lichtbrechung am Rand, wie bei Apple) und Tipps als Sprechblasen */
'use strict';

/* ================= Liquid Glass =================
 * Wie Apple es macht: Die Oberfläche ist eine Linse. Am Rand wölbt sie sich (Squircle-Profil),
 * dort wird der Hintergrund nach dem Brechungsgesetz (Snellius, n = 1,5) verschoben – innen bleibt
 * er klar. Dazu ein heller Glanz an den Kanten, die zum Licht zeigen, und etwas Farbsäume (Dispersion).
 * Technik: pro Größe eine Verschiebungskarte (Canvas) → SVG-Filter feDisplacementMap → backdrop-filter. */
const LG = { defs: null, made: new Set(), mode: null, mo: null, ro: null, seen: new WeakSet(), queued: false, tipT: 0 };
const glassMode = () => { const st = S.settings; return st.glassStyle || (st.glass === false ? 'none' : 'frost'); };

function lgDefs() {
  if (LG.defs) return LG.defs;
  const ns = 'http://www.w3.org/2000/svg';
  const host = document.createElementNS(ns, 'svg');
  host.setAttribute('aria-hidden', 'true'); host.setAttribute('width', '0'); host.setAttribute('height', '0');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  LG.defs = document.createElementNS(ns, 'defs'); host.appendChild(LG.defs); document.body.appendChild(host);
  return LG.defs;
}
/** Verschiebung über die Randbreite: 0 = Außenkante, 1 = innen flach */
const LG_PROFILE = (() => {
  const n = 1.5; const h = (u) => Math.pow(1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 4), 0.25); // konvexes Squircle
  const out = []; let max = 0;
  for (let i = 0; i <= 64; i++) {
    const t = Math.min(0.995, Math.max(0.004, i / 64)); const e = 0.002;
    const slope = (h(t + e) - h(t - e)) / (2 * e) * 0.9; // Dicke ≈ 0,9 × Randbreite
    const th = Math.atan(slope); const tr = Math.asin(Math.sin(th) / n); // Einfalls- und Brechungswinkel
    const d = Math.tan(th - tr) * (h(t) * 0.9 + 0.25);
    out.push(d); max = Math.max(max, d);
  }
  return out.map((d) => d / max);
})();
function lgMaps(w, h, r, bez) {
  const s = Math.min(1, 200 / Math.max(w, h)); // die Karte ist weich – klein reicht
  const W = Math.max(2, Math.round(w * s)); const H = Math.max(2, Math.round(h * s));
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); return { c, x, d: x.createImageData(W, H) }; };
  const A = mk(); const G = mk(); const D = A.d.data; const P = G.d.data;
  const hw = w / 2; const hh = h / 2; const rr = Math.min(r, hw, hh);
  const L = [-0.6, -0.8]; // Licht von oben links
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x + 0.5) / s - hw; const py = (y + 0.5) / s - hh;
      const qx = Math.abs(px) - (hw - rr); const qy = Math.abs(py) - (hh - rr);
      let dist; let nx; let ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = rr - l; nx = qx / l; ny = qy / l; } else if (qx > qy) { dist = rr - qx; nx = 1; ny = 0; } else { dist = rr - qy; nx = 0; ny = 1; }
      nx *= px < 0 ? -1 : 1; ny *= py < 0 ? -1 : 1;
      const o = (y * W + x) * 4; let m = 0; let a = 0;
      if (dist < bez) {
        const t = Math.max(0, dist) / bez; m = LG_PROFILE[Math.round(t * 64)];
        const dot = Math.abs(nx * L[0] + ny * L[1]);
        a = Math.min(1, Math.pow(1 - t, 7) * (0.25 + 0.75 * dot * dot) + Math.pow(1 - t, 2) * 0.1 * dot);
      }
      // nach innen verschieben: der Rand zeigt, was weiter innen liegt (Linse)
      D[o] = 128 - nx * m * 127; D[o + 1] = 128 - ny * m * 127; D[o + 2] = 128; D[o + 3] = 255;
      P[o] = 255; P[o + 1] = 255; P[o + 2] = 255; P[o + 3] = Math.round(a * 255);
    }
  }
  A.x.putImageData(A.d, 0, 0); G.x.putImageData(G.d, 0, 0);
  return { disp: A.c.toDataURL(), spec: G.c.toDataURL() };
}
/** Leisten, Sprechblasen und Fenster bekommen mehr Unschärfe – Text darauf muss lesbar bleiben (wie bei Apple „regular“) */
const LG_STRONG = '#topbar, #nav, .dock, .sheet, .tip-bubble, #toast, .bottombar';
function lgFilter(w, h, r, strong) {
  const key = w + 'x' + h + 'r' + r + (strong ? 's' : '');
  if (LG.made.has(key)) return key;
  // breiter Rand, kräftige Brechung (Apple: die ganze Rundung ist Linse), Mitte klar
  const bez = Math.max(8, Math.min(Math.max(r, 16) * 1.25, 40, Math.min(w, h) / 2 - 1));
  const { disp, spec } = lgMaps(w, h, r, bez);
  const S2 = Math.min(bez * 1.05, 34) * 2; const big = w * h > 60000; const blur = strong ? 5 : big ? 1.6 : 0.5;
  const img = (href, res) => `<feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="${res}"/>`;
  const dm = (sc, res) => `<feDisplacementMap in="bl" in2="dm" scale="${sc.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="${res}"/>`;
  const keep = (inn, c, res) => { // nur einen Farbkanal behalten (für die Farbsäume)
    const rows = [0, 1, 2].map((i) => [0, 1, 2, 3, 4].map((j) => (i === c && j === c ? 1 : 0)).join(' ')).concat(['0 0 0 1 0']);
    return `<feColorMatrix in="${inn}" type="matrix" values="${rows.join(' ')}" result="${res}"/>`;
  };
  lgDefs().insertAdjacentHTML('beforeend', `<filter id="lg-${key}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="bl"/>${img(disp, 'dm')}
${big ? dm(S2, 'rgb') : `${dm(S2, 'd1')}${dm(S2 * 0.9, 'd2')}${dm(S2 * 0.8, 'd3')}
${keep('d1', 0, 'cr')}${keep('d2', 1, 'cg')}${keep('d3', 2, 'cb')}
<feComposite in="cr" in2="cg" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="cb" operator="arithmetic" k2="1" k3="1" result="rgb"/>`}
<feColorMatrix in="rgb" type="saturate" values="1.7" result="sat0"/><feComponentTransfer in="sat0" result="sat"><feFuncR type="linear" slope="1.06" intercept="0.015"/><feFuncG type="linear" slope="1.06" intercept="0.015"/><feFuncB type="linear" slope="1.06" intercept="0.015"/></feComponentTransfer>${img(spec, 'sp')}<feComposite in="sp" in2="sat" operator="over"/></filter>`);
  LG.made.add(key);
  return key;
}
function lgAttach(el) {
  const w = el.offsetWidth; const h = el.offsetHeight;
  el.dataset.lgw = w + 'x' + h;
  if (w < 10 || h < 10 || w > 1600 || h > 3000) { el.style.removeProperty('--lg'); return; }
  const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2));
  el.style.setProperty('--lg', `url(#lg-${lgFilter(w, h, r, el.matches(LG_STRONG))})`);
  if (!LG.seen.has(el)) { LG.seen.add(el); LG.ro.observe(el); }
}
function lgScan() {
  LG.queued = false;
  const mode = glassMode(); if (mode === 'none') return;
  document.querySelectorAll(mode === 'liquid' ? '.glass, .lg-always' : '.lg-always').forEach((el) => {
    if (el.dataset.lgw === el.offsetWidth + 'x' + el.offsetHeight) return;
    if (el.parentElement && el.parentElement.closest('.glass, .lg-always')) { el.classList.add('lg-nested'); el.dataset.lgw = el.offsetWidth + 'x' + el.offsetHeight; return; }
    lgAttach(el);
  });
}
function lgQueue() { if (LG.queued) return; LG.queued = true; requestAnimationFrame(() => setTimeout(lgScan, 0)); }
/** Aus applyTheme: Stil umschalten und neue Elemente mit Glas versorgen */
function lgSync() {
  if (!window.ResizeObserver || !window.MutationObserver) return;
  if (!LG.mo) {
    LG.ro = new ResizeObserver(lgQueue);
    LG.mo = new MutationObserver(lgQueue); LG.mo.observe(document.body, { childList: true, subtree: true });
  }
  const mode = glassMode();
  if (mode !== LG.mode) {
    LG.mode = mode;
    document.querySelectorAll('[data-lgw]').forEach((el) => { el.style.removeProperty('--lg'); delete el.dataset.lgw; });
  }
  lgQueue(); bgSync();
}

/* ================= Hintergrund: sanft, bunt oder eigenes Foto ================= */
const bgStyle = () => S.settings.bgStyle || (glassMode() === 'liquid' ? 'vivid' : 'soft');
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); };
/** Bunte Wellen mit klaren Kanten – daran sieht man die Lichtbrechung (über glatten Flächen sieht Glas nur milchig aus) */
function vividSVG(dark) {
  const c = dark ? ['#020906', '#06190f', '#0a3d29', '#126245', '#7a5c1c', '#1b3f73', '#6e3224', '#2f7a5a']
    : ['#e7f6ec', '#bfe8cf', '#2fb57a', '#0d8a5c', '#ffcf5c', '#4f9fe8', '#ff8a5c', '#a6e35a'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 860" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[7]}"/><stop offset=".55" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[4]}"/><stop offset="1" stop-color="${c[6]}"/></linearGradient>
<linearGradient id="d" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[5]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient></defs>
<rect width="400" height="860" fill="url(#a)"/>
<circle cx="330" cy="70" r="74" fill="${c[4]}"/>
<path d="M-40 150 C 90 60 210 290 440 140 L 440 360 C 290 470 120 260 -40 400 Z" fill="url(#b)"/>
<path d="M-40 300 C 100 220 240 420 440 290" fill="none" stroke="${c[0]}" stroke-width="7" opacity=".7"/>
<circle cx="70" cy="470" r="46" fill="${c[5]}"/>
<path d="M-40 500 C 120 410 260 620 440 480 L 440 610 C 280 730 140 540 -40 670 Z" fill="url(#c)"/>
<path d="M-40 580 C 110 520 270 690 440 560" fill="none" stroke="${c[0]}" stroke-width="5" opacity=".55"/>
<circle cx="300" cy="690" r="30" fill="${c[7]}"/>
<path d="M-40 730 C 90 660 250 850 440 720 L 440 900 L -40 900 Z" fill="url(#d)"/>
</svg>`;
}
const BG_KEY = 'geldapp.bg';
function bgSync() {
  const bg = $('.bg'); if (!bg) return;
  const s = bgStyle(); let img = '';
  if (s === 'vivid') img = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(vividSVG(isDark()))}")`;
  if (s === 'photo') { let d = null; try { d = localStorage.getItem(BG_KEY); } catch (e) { /* kein Speicher */ } if (d) img = `url("${d}")`; }
  const key = s + (s === 'vivid' ? (isDark() ? 'd' : 'l') : s === 'photo' ? img.length : '');
  if (bg.dataset.wall === key) return;
  bg.dataset.wall = key;
  bg.classList.toggle('wall', !!img); bg.classList.toggle('photo', s === 'photo' && !!img);
  bg.style.backgroundImage = img;
}
function pickBgPhoto() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const url = URL.createObjectURL(f); const img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      try { localStorage.setItem(BG_KEY, cv.toDataURL('image/jpeg', 0.84)); } catch (e) { toast('Bild ist zu groß'); return; }
      S.settings.bgStyle = 'photo'; save(); bgSync(); render(false); toast('Hintergrund gesetzt');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Bild konnte nicht geladen werden'); };
    img.src = url;
  };
  inp.click();
}

/* ================= Tipps: Neues direkt an der Stelle erklären ================= */
const TIPS = [
  { id: 'for', view: 'neu', sel: '#f-for', title: 'Für wen?', text: 'Profilbild antippen, dann die Artikel auf dem Zettel. Jedes Tippen ist ein Stück: 3 Brezeln, einmal tippen – eine für die Person, zwei für dich. Lange drücken: alles für diese Person.' },
  { id: 'sum', view: 'details', sel: '.seg-top', title: 'Bilanz', text: 'Hier oben wechselst du zwischen Ausgaben, Bilanz und Einnahmen. Die Bilanz zeigt, ob du Plus oder Minus gemacht hast – und wodurch.' },
  { id: 'baltap', view: 'start', sel: '#bal .bal-amount', title: 'Alle Buchungen', text: 'Tipp auf deinen Kontostand: Da sind jetzt alle Buchungen. Verstecken geht nur noch über das Auge oben.' },
  { id: 'stper', view: 'statistik', sel: '#st-period', title: 'Zeitraum', text: 'Antippen: Monat, Jahr, letzte Monate oder ein eigener Zeitraum. Mit den Pfeilen blätterst du weiter.' },
  { id: 'stchips', view: 'statistik', sel: '.st-chips', title: 'Gegenüberstellen', text: 'Tippe Kategorien an, z. B. Nachhilfe und Lidl – dann siehst du sie nebeneinander, wann und wie viel.' },
  { id: 'stbal', view: 'statistik', sel: '#st-bal-chart', title: 'Kontostand', text: 'Fahr mit dem Finger über die Linie: So viel hattest du an jedem Tag. Gestrichelt: der Stand am Anfang.' },
  { id: 'yswipe', view: 'auswertung', sel: '#ychart-card', title: 'Wischen', text: 'Wisch das Diagramm zur Seite: Ausgaben ⇄ Einnahmen, wie auf der Startseite.' },
  { id: 'chip', view: 'start', sel: '.mini.strong', title: 'Plus oder Minus?', text: 'Antippen: Bilanz mit allem, was reinkam und rausging, und dem Verlauf über den Monat.' },
  { id: 'avail', view: 'start', sel: '.bal-real', title: 'Verfügbar', text: 'Groß steht dein Kontostand, darunter, was nach Geplantem und Zielen frei ist. Lange drücken zum Einstellen.' },
  { id: 'pers', view: 'offen', sel: '[data-pers]', title: 'Verlauf pro Person', text: 'Person antippen: was du ausgelegt hast, was zurückkam und der Stand nach jedem Schritt.' },
  { id: 'glass2', view: 'einstellungen', sel: '[data-sec="look"] > summary', title: 'Liquid Glass', text: 'Unter Aussehen wählst du: kein Glas, Frosted oder Liquid Glass – und einen bunten Hintergrund oder dein eigenes Foto.' }
];
let tipEl = null;
function tipsClear() { if (tipEl) { tipEl.forEach((e) => e.remove()); tipEl = null; } }
function tipsAfterRender() { tipsClear(); clearTimeout(LG.tipT); LG.tipT = setTimeout(showTips, 750); }
function showTips() {
  if (tipEl || document.body.classList.contains('sheet-open') || $('.sheet.open')) return;
  const st = S.settings; if (st.tipsOff || st.welcome) return;
  const seen = st.tipsSeen || [];
  const name = route().name;
  for (const t of TIPS) {
    if (t.view !== name || seen.includes(t.id)) continue;
    const el = $(t.sel); if (!el) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || r.top < 40 || r.bottom > innerHeight - 160) continue;
    tipOpen(t, el); return;
  }
}
function tipOpen(t, el) {
  const st = S.settings; const r = el.getBoundingClientRect(); const sy = window.scrollY;
  const below = r.top + r.height / 2 < innerHeight * 0.5;
  const dot = document.createElement('span'); dot.className = 'tip-dot'; dot.setAttribute('aria-hidden', 'true');
  dot.style.left = (r.width > 120 ? r.left + 2 : Math.min(innerWidth - 18, r.right - 8)) + 'px'; dot.style.top = (r.top + sy - 6) + 'px';
  const b = document.createElement('div'); b.className = 'tip-bubble glass lg-always ' + (below ? 'below' : 'above');
  b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', t.title);
  b.innerHTML = `<span class="tip-tail" aria-hidden="true"></span><b class="tip-t">${svg('sparkle')}${esc(t.title)}</b><p>${esc(t.text)}</p>
    <div class="tip-btns"><button type="button" class="tip-off">Keine Tipps mehr</button><button type="button" class="tip-ok">Verstanden</button></div>`;
  document.body.append(dot, b);
  const W = Math.min(310, innerWidth - 32); b.style.width = W + 'px';
  const cx = r.left + r.width / 2; const left = clamp(cx - W / 2, 16, innerWidth - 16 - W);
  b.style.left = left + 'px';
  $('.tip-tail', b).style.left = clamp(cx - left - 9, 18, W - 36) + 'px';
  b.style.top = (below ? r.bottom + sy + 14 : r.top + sy - b.offsetHeight - 14) + 'px';
  tipEl = [dot, b];
  let closed = false;
  const done = (off) => {
    if (closed) return; closed = true;
    st.tipsSeen = (st.tipsSeen || []).concat([t.id]); if (off) st.tipsOff = true; save();
    document.removeEventListener('pointerdown', outside, true);
    b.classList.add('out'); dot.remove();
    setTimeout(() => { b.remove(); if (tipEl && tipEl[1] === b) tipEl = null; if (!off) setTimeout(showTips, 250); }, 220);
  };
  const outside = (e) => { if (!b.contains(e.target)) done(false); };
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 50);
  $('.tip-ok', b).onclick = () => { vibrate(6); done(false); };
  $('.tip-off', b).onclick = () => done(true);
}
