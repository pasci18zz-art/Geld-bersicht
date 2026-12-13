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
/* Verschiebungskarte: Abstand zum Rand über eine abgerundete-Rechteck-Distanzfunktion (sauber auch in den Ecken).
 * Im Randstreifen wird von weiter innen gelesen – stark an der Kante, weich auslaufend. Ganz außen kippt das Bild
 * sogar leicht (gespiegelt), wie an der Kante einer dicken Glasscheibe. Innen bleibt alles klar. */
const LG_K = { push: 1.05, pow: 2.4 }; // Stärke (× Randbreite) und wie schnell es nach innen ausläuft
function lgSdf(px, py, hw, hh, rr) {
  const qx = Math.abs(px) - (hw - rr); const qy = Math.abs(py) - (hh - rr);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr;
}
function lgMaps(w, h, r, bez) {
  const s = Math.min(1, 240 / Math.max(w, h));
  const W = Math.max(2, Math.round(w * s)); const H = Math.max(2, Math.round(h * s));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const img = x.createImageData(W, H); const D = img.data;
  const hw = w / 2; const hh = h / 2; const rr = Math.min(r, hw, hh); const e = 0.75;
  for (let y = 0; y < H; y++) {
    for (let xx = 0; xx < W; xx++) {
      const px = (xx + 0.5) * w / W - hw; const py = (y + 0.5) * h / H - hh;
      const d = lgSdf(px, py, hw, hh, rr); // < 0 innen
      const o = (y * W + xx) * 4; let dx = 0; let dy = 0;
      if (-d < bez) {
        let nx = lgSdf(px + e, py, hw, hh, rr) - lgSdf(px - e, py, hw, hh, rr); let ny = lgSdf(px, py + e, hw, hh, rr) - lgSdf(px, py - e, hw, hh, rr);
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; // zeigt nach außen
        const t = clamp(-d / bez, 0, 1); const m = Math.pow(1 - t, LG_K.pow);
        dx = -nx * m; dy = -ny * m; // nach innen lesen
      }
      // Chromium liest in Gegenrichtung (empirisch geprüft): Minus heißt hier „von innen holen“
      D[o] = 128 - dx * 127; D[o + 1] = 128 - dy * 127; D[o + 2] = 128; D[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return { disp: c.toDataURL() };
}
/** Leisten, Sprechblasen und Fenster bekommen mehr Unschärfe – Text darauf muss lesbar bleiben (wie bei Apple „regular“) */
const LG_STRONG = '#topbar, #nav, .dock, .sheet, .tip-bubble, #toast, .bottombar';
/** Sättigung 1,45 – in einem Schritt (eine Farbmatrix statt zwei Filtern); das Dimmen macht die Tönung */
const LG_COLOR = (() => {
  const s = 1.45; const k = 1; const o = 0; const lr = 0.2126; const lg = 0.7152; const lb = 0.0722;
  const m = [[lr + (1 - lr) * s, lg - lg * s, lb - lb * s], [lr - lr * s, lg + (1 - lg) * s, lb - lb * s], [lr - lr * s, lg - lg * s, lb + (1 - lb) * s]];
  return m.map((row) => row.map((v) => (v * k).toFixed(4)).join(' ') + ' 0 ' + o).join(' ') + ' 0 0 0 1 0';
})();
function lgFilter(w, h, r, strong) {
  const key = w + 'x' + h + 'r' + r + (strong ? 's' : '');
  if (LG.made.has(key)) return key;
  // breiter Randstreifen (wie bei Apple: die ganze Rundung ist Linse), Mitte klar
  const bez = Math.max(10, Math.min(Math.max(r, 14) * 1.15, Math.min(w, h) * 0.32, 46));
  const { disp } = lgMaps(w, h, r, bez);
  const S2 = bez * LG_K.push * 2; const area = w * h;
  // Sparsam rechnen: Farbsäume nur bei kleinen Knöpfen; Unschärfe überall ganz leicht, bei Leisten/Fenstern mehr (Text muss lesbar bleiben)
  const disperse = !strong && area < 14000;
  const src = 'bl'; // immer ein kleines bisschen weich (wie bei Apple), Leisten/Fenster etwas mehr
  const img = `<feImage href="${disp}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="dm"/>`;
  const dm = (sc, res) => `<feDisplacementMap in="${src}" in2="dm" scale="${sc.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="${res}"/>`;
  const keep = (inn, c, res) => { // nur einen Farbkanal behalten (für die Farbsäume)
    const rows = [0, 1, 2].map((i) => [0, 1, 2, 3, 4].map((j) => (i === c && j === c ? 1 : 0)).join(' ')).concat(['0 0 0 1 0']);
    return `<feColorMatrix in="${inn}" type="matrix" values="${rows.join(' ')}" result="${res}"/>`;
  };
  lgDefs().insertAdjacentHTML('beforeend', `<filter id="lg-${key}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="${strong ? 3 : 1.4}" result="bl"/>${img}
${disperse ? `${dm(S2, 'd1')}${dm(S2 * 0.92, 'd2')}${dm(S2 * 0.84, 'd3')}
${keep('d1', 0, 'cr')}${keep('d2', 1, 'cg')}${keep('d3', 2, 'cb')}
<feComposite in="cr" in2="cg" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="cb" operator="arithmetic" k2="1" k3="1" result="rgb"/>` : dm(S2, 'rgb')}
<feColorMatrix in="rgb" type="matrix" values="${LG_COLOR}"/></filter>`);
  LG.made.add(key);
  return key;
}
function lgAttach(el) {
  const w = el.offsetWidth; const h = el.offsetHeight;
  el.dataset.lgw = w + 'x' + h;
  // Sehr lange Karten (ganze Listen) bekommen nur Milchglas – die Linse am Rand sähe man kaum, kostet aber bei jedem Scrollschritt
  if (w < 10 || h < 10 || w > 1600 || h > Math.max(900, innerHeight * 1.15)) { el.style.removeProperty('--lg'); el.classList.add('lg-long'); return; }
  el.classList.remove('lg-long');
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

/* ================= Tipps: Neues direkt an der Stelle erklären ================= */
const TIPS = [
  { id: 'for', view: 'neu', sel: '#f-for', title: 'Für wen?', text: 'Profilbild antippen, dann die Artikel auf dem Zettel. Jedes Tippen ist ein Stück: 3 Brezeln, einmal tippen – eine für die Person, zwei für dich. Lange drücken: alles für diese Person.' },
  { id: 'sum', view: 'details', sel: '.seg-top', title: 'Bilanz', text: 'Hier oben wechselst du zwischen Ausgaben, Bilanz und Einnahmen. Die Bilanz zeigt, ob du Plus oder Minus gemacht hast – und wodurch.' },
  { id: 'baltap', view: 'start', sel: '#bal .bal-amount', title: 'Alle Buchungen', text: 'Tipp auf deinen Kontostand: Da sind jetzt alle Buchungen. Verstecken geht nur noch über das Auge oben.' },
  { id: 'sttopic', view: 'statistik', sel: '.st-topics', title: 'Worum geht es?', text: 'Oben wählst du das Thema: Überblick, Kontostand, Rein & Raus oder Kategorien. Darunter den Zeitraum.' },
  { id: 'gs', view: 'buchungen', sel: '#b-gs', title: 'Gutscheine', text: 'Hier trägst du Gutscheine ein – mit Foto und wo er liegt. Was drauf ist, zählt zum Kontostand. Beim Eintragen kannst du dann „mit Gutschein“ bezahlen.' },
  { id: 'stper', view: 'statistik', sel: '#st-period', title: 'Zeitraum', text: 'Antippen: Monat, Jahr, letzte Monate oder ein eigener Zeitraum. Mit den Pfeilen blätterst du weiter.' },
  { id: 'stchips', view: 'statistik', sel: '.st-chips', title: 'Gegenüberstellen', text: 'Tippe Kategorien an, z. B. Nachhilfe und Lidl – dann siehst du sie nebeneinander, wann und wie viel.' },
  { id: 'stbal2', view: 'statistik', sel: '#st-bal-chart', title: 'Kontostand als Treppe', text: 'Jede Stufe ist ein Tag, an dem Geld dazukam oder wegging. Fahr mit dem Finger drüber – gestrichelt ist der Stand am Anfang.' },
  { id: 'yswipe', view: 'auswertung', sel: '#ychart-card', title: 'Wischen', text: 'Wisch das Diagramm zur Seite: Ausgaben ⇄ Einnahmen, wie auf der Startseite.' },
  { id: 'chip', view: 'start', sel: '.mini.strong', title: 'Plus oder Minus?', text: 'Antippen: Bilanz mit allem, was reinkam und rausging, und dem Verlauf über den Monat.' },
  { id: 'avail', view: 'start', sel: '.bal-real', title: 'Verfügbar', text: 'Groß steht dein Kontostand, darunter, was nach Geplantem und Zielen frei ist. Lange drücken zum Einstellen.' },
  { id: 'pers', view: 'offen', sel: '[data-pers]', title: 'Verlauf pro Person', text: 'Person antippen: was du ausgelegt hast, was zurückkam und der Stand nach jedem Schritt.' },
  { id: 'glass3', view: 'einstellungen', sel: '[data-sec="look"] > summary', title: 'Hintergründe', text: 'Unter Aussehen: 8 neue Hintergrundbilder, dein eigenes Foto oder das Bild von deinem Startbildschirm.' },
  { id: 'badges', view: 'buchungen', sel: '.ic-badge', title: 'Kleine Symbole', text: 'Unten am Bild siehst du, was die Buchung ist – z. B. Personen: für andere mitbezahlt, Geschenk: mit Gutschein. Ganz unten in der Liste steht die Erklärung.' },
  { id: 'gp2', view: 'offen', sel: '.seg[aria-label^="Personen"]', title: 'Personen und Alle', text: 'Hier siehst du, wer dir wie viel schuldet. Bei „Alle“ steht alles Geplante in der Übersicht.' },
  { id: 'split', view: 'neu', sel: '.who-chip', title: 'Artikel teilen', text: 'Antippen und „Teilen“ wählen – dann die Leute antippen, mit denen du ihn teilst. Mit + und − änderst du die Anteile.' },
  { id: 'budcalc', view: 'auswertung', sel: '#bc-card', title: 'Budget aus Einnahmen', text: 'Stell ein, wie viel Prozent deiner Einnahmen du ausgeben willst. Minus deine Budgets ergibt, was für alles andere frei ist.' }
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
