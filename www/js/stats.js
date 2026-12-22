/* Geld – Statistik: Bilanz, Kontostand-Verlauf, Einnahmen/Ausgaben als Balken, Kategorien gegenüberstellen */
'use strict';

const STP = { id: 'm0', from: null, to: null }; // gewählter Zeitraum der Statistik
let stSel = ['_in', '_out']; // Rein & Raus: was im Diagramm steht
let stCats = null; // Kategorien: welche gegenübergestellt werden (null = die zwei größten)
let stTopic = 'ueber'; // worüber die Seite gerade redet
const ST_TOPICS = [['ueber', 'Überblick'], ['stand', 'Kontostand'], ['rein', 'Rein & Raus'], ['kat', 'Kategorien']];
let stChart = 'bars'; // 'bars' | 'line'
let stPick = -1; // angetippter Balken
const ST_PRESETS = [['w0', 'Diese Woche'], ['w1', 'Letzte Woche'], ['m0', 'Dieser Monat'], ['m1', 'Letzter Monat'], ['d7', 'Letzte 7 Tage'], ['d30', 'Letzte 30 Tage'], ['l3', 'Letzte 3 Monate'], ['l6', 'Letzte 6 Monate'], ['y0', 'Dieses Jahr'], ['y1', 'Letztes Jahr'], ['l12', 'Letzte 12 Monate'], ['all', 'Alles']];
const shortDate = (ds) => { const d = parseDate(ds); return `${d.getDate()}.${d.getMonth() + 1}.${ds.slice(2, 4)}`; };
const monthsAdd = (ds, k) => { const d = parseDate(ds.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + k); return fmtDate(d); };
function stLabel(from, to) {
  if (from.slice(8) === '01' && to === lastDay(to.slice(0, 7))) {
    if (from.slice(0, 7) === to.slice(0, 7)) return monthName(from.slice(0, 7));
    if (from.slice(5) === '01-01' && to.slice(5) === '12-31' && from.slice(0, 4) === to.slice(0, 4)) return from.slice(0, 4);
    return MONTHS_S[+from.slice(5, 7) - 1] + (from.slice(0, 4) !== to.slice(0, 4) ? ' ' + from.slice(0, 4) : '') + ' – ' + MONTHS_S[+to.slice(5, 7) - 1] + ' ' + to.slice(0, 4);
  }
  if (from === to) return dateLabel(from);
  const y = (ds) => (ds.slice(0, 4) !== todayStr().slice(0, 4) ? ' ' + ds.slice(0, 4) : '');
  if (from.slice(0, 7) === to.slice(0, 7)) return `${+from.slice(8)}. – ${dayShort(to)}${y(to)}`;
  return dayShort(from) + (from.slice(0, 4) !== to.slice(0, 4) ? y(from) : '') + ' – ' + dayShort(to) + y(to);
}
/* ---------- Zeitraum: überall dieselbe Leiste ( ‹ Dezember 2026 ⌄ › ) ---------- */
/** P = { id, from, to } → Zeitraum mit Beschriftung */
function perRange(P) {
  const t = todayStr(); const m = curMonth(); const id = P.id;
  let from; let to; let label = null;
  if (id === 'custom') { from = P.from; to = P.to; }
  else if (id === 'm0') { from = m + '-01'; to = lastDay(m); }
  else if (id === 'm1') { from = monthsAdd(m, -1); to = lastDay(from.slice(0, 7)); }
  else if (id[0] === 'w') { from = weekStart(id === 'w1' ? addDays(t, -7) : t); to = addDays(from, 6); }
  else if (id[0] === 'd') { const n = +id.slice(1); from = addDays(t, 1 - n); to = t; label = 'Letzte ' + n + ' Tage'; }
  else if (id[0] === 'l') { const n = +id.slice(1); from = monthsAdd(m, 1 - n); to = lastDay(m); label = 'Letzte ' + n + ' Monate'; }
  else if (id === 'y0' || id === 'y1') { const y = +t.slice(0, 4) - (id === 'y1' ? 1 : 0); from = y + '-01-01'; to = y + '-12-31'; }
  else { const first = S.tx.reduce((a, x) => (x.date < a ? x.date : a), t); from = first.slice(0, 7) + '-01'; to = lastDay(m); label = 'Alles'; }
  return { from, to, label: label || stLabel(from, to) };
}
/** Zeitraum als Schlüssel (für Kategorie-Seiten): Monat und Jahr bleiben Monat und Jahr */
function perKey(P) {
  const { from, to } = perRange(P);
  if (from.slice(8) === '01' && to === lastDay(from.slice(0, 7))) return 'm' + from.slice(0, 7);
  if (from.slice(5) === '01-01' && to === from.slice(0, 4) + '-12-31') return 'y' + from.slice(0, 4);
  return 'c' + from + '_' + to;
}
/** Mit den Pfeilen blättern – immer um die Länge des Zeitraums */
function perShift(P, dir) {
  const r = perRange(P); let from; let to;
  if (r.from.slice(8) === '01' && r.to === lastDay(r.to.slice(0, 7))) {
    const n = (+r.to.slice(0, 4) * 12 + +r.to.slice(5, 7)) - (+r.from.slice(0, 4) * 12 + +r.from.slice(5, 7)) + 1;
    from = monthsAdd(r.from, dir * n); to = lastDay(monthsAdd(r.to, dir * n).slice(0, 7));
  } else { const n = daysBetween(r.from, r.to) + 1; from = addDays(r.from, dir * n); to = addDays(r.to, dir * n); }
  if (dir > 0 && from > todayStr()) return false;
  P.id = 'custom'; P.from = from; P.to = to; return true;
}
/** Auf einen festen Zeitraum stellen, z. B. „m2026-12“ */
function perSet(P, key) {
  if (key === keyFor('m')) { P.id = 'm0'; return; }
  const r = rangeOf(key); P.id = 'custom'; P.from = r.from; P.to = r.to;
}
function perHTML(P) {
  const r = perRange(P);
  return `<div class="st-period">
    <button type="button" class="icon-btn sm glass" id="per-prev" aria-label="Früher">${svg('back')}</button>
    <button type="button" class="st-pbtn glass" id="per-btn" aria-label="Zeitraum wählen, gerade ${esc(r.label)}"><span class="ell">${esc(r.label)}</span>${svg('down')}</button>
    <button type="button" class="icon-btn sm glass" id="per-next" aria-label="Später" ${r.to >= todayStr() ? 'disabled' : ''}>${svg('next')}</button>
  </div>`;
}
function perBind(P, onChange = () => render(false)) {
  $('#per-prev').onclick = () => { if (perShift(P, -1)) { vibrate(6); onChange(); } };
  $('#per-next').onclick = () => { if (perShift(P, 1)) { vibrate(6); onChange(); } };
  $('#per-btn').onclick = () => perSheet(P, onChange);
}
const stRange = () => perRange(STP);
/** Abschnitte fürs Diagramm: Tage, Wochen, Monate oder Jahre – je nach Länge */
function stBuckets(from, to) {
  const days = daysBetween(from, to) + 1; const out = [];
  if (days <= 31) for (let d = from; d <= to; d = addDays(d, 1)) out.push({ from: d, to: d, lbl: String(+d.slice(8)), long: dateLabel(d) });
  else if (days <= 120) {
    for (let d = weekStart(from); d <= to; d = addDays(d, 7)) {
      const f = d < from ? from : d; const e = addDays(d, 6) > to ? to : addDays(d, 6);
      out.push({ from: f, to: e, lbl: `${+f.slice(8)}.${+f.slice(5, 7)}.`, long: shortDate(f) + ' – ' + shortDate(e) });
    }
  } else if (days <= 800) {
    for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = monthsAdd(m, 1).slice(0, 7)) {
      const f = m + '-01' < from ? from : m + '-01'; const e = lastDay(m) > to ? to : lastDay(m);
      out.push({ from: f, to: e, lbl: MONTHS_S[+m.slice(5) - 1].slice(0, 3), long: monthName(m) });
    }
  } else {
    for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) out.push({ from: `${y}-01-01` < from ? from : `${y}-01-01`, to: `${y}-12-31` > to ? to : `${y}-12-31`, lbl: String(y), long: String(y) });
  }
  return out;
}
/** Was kann ins Diagramm: Einnahmen, Ausgaben, Zurückbekommen und jede Kategorie */
function stSeries(id) {
  if (id === '_in') return { id, name: 'Einnahmen', color: 'var(--pos)', isIn: true, val: (t) => (t.kind === 'in' ? t.amount : 0) };
  if (id === '_out') return { id, name: 'Ausgaben', color: 'var(--neg)', val: (t) => (t.kind === 'out' ? t.amount : t.kind === 'refund' ? -t.amount : 0) };
  if (id === '_ref') return { id, name: 'Zurückbekommen', color: '#E0A526', isIn: true, val: (t) => (t.kind === 'refund' ? t.amount : 0) };
  const c = catById(id); const isIn = c.kind === 'in';
  return { id, name: c.name, color: c.color, cat: c, isIn, val: (t) => (t.cat !== id ? 0 : t.kind === 'refund' ? -t.amount : t.kind === 'in' || t.kind === 'out' ? t.amount : 0) };
}
function stData(sel = stTopic === 'kat' ? stCatSel() : stSel) {
  const r = stRange(); const bs = stBuckets(r.from, r.to); const ser = sel.map(stSeries);
  const vals = ser.map(() => bs.map(() => 0)); const tot = ser.map(() => 0); const cnt = ser.map(() => 0);
  S.tx.forEach((t) => {
    const d = effDate(t); if (d < r.from || d > r.to) return;
    let bi = -1; for (let i = 0; i < bs.length; i++) if (d >= bs[i].from && d <= bs[i].to) { bi = i; break; }
    ser.forEach((s, j) => { const v = s.val(t); if (!v) return; tot[j] += v; cnt[j]++; if (bi >= 0) vals[j][bi] += v; });
  });
  return { r, bs, ser, vals, tot, cnt };
}

/* ---------- Bausteine ---------- */
function stBilanzHTML(r) {
  const st = stats(r.from, r.to); const res = st.income - st.net; const pos = res >= 0; const mx = Math.max(1, st.income, st.net);
  return `<section class="card glass bil2 st-bil">
    <span class="small">${pos ? 'Plus gemacht' : 'Minus gemacht'}</span>
    <span class="bil-res ${pos ? 'pos' : 'neg'}">${money(res, { sign: pos ? '+' : '-' })}</span>
    <div class="bil-vs">
      <div class="bv"><span class="small">Rein</span><span class="bar"><i style="width:${Math.round(st.income / mx * 100)}%;background:var(--pos)"></i></span><b class="pos">${money(st.income, { sign: '+' })}</b></div>
      <div class="bv"><span class="small">Raus</span><span class="bar"><i style="width:${Math.round(st.net / mx * 100)}%;background:var(--neg)"></i></span><b>${money(st.net, { sign: '-' })}</b></div>
      ${st.refund ? `<div class="bv"><span class="small">Zurück</span><span class="bar"><i style="width:${Math.round(st.refund / mx * 100)}%;background:#E0A526"></i></span><b>${money(st.refund, { sign: '+' })}</b></div>` : ''}
    </div></section>`;
}
/** Diagramm zum Wischen (Ausgaben ⇄ Einnahmen) und darunter die Kategorien der gezeigten Seite */
let stSide = 'out';
function stDonutHTML() {
  const key = perKey(STP); const r = stRange(); const st = stats(r.from, r.to); const isIn = stSide === 'in'; const other = isIn ? 'out' : 'in';
  const list = isIn ? st.inList : st.outList.filter((x) => x.gross > 0 || x.refund > 0);
  const total = isIn ? st.income : st.net; const mx = Math.max(1, ...list.map((x) => Math.max(0, x.net)));
  return `<div class="stack" id="st-donut"><section class="card glass chart-card">
    <div class="hc-view no-swipe" id="sd-view" aria-roledescription="Karussell"><div class="hc-track" id="sd-track">${chartPaneHTML(other, key, 0)}${chartPaneHTML(stSide, key, 0)}${chartPaneHTML(other, key, 0)}</div></div>
    <div class="hc-dots" aria-hidden="true"><i class="${isIn ? '' : 'on'}"></i><i class="${isIn ? 'on' : ''}"></i></div>
  </section>
  ${list.length ? `<section class="card glass pad-s">${list.map((x, i) => {
    const c = x.cat; const share = total > 0 ? Math.round(Math.max(0, x.net) / total * 100) : 0;
    return `<button type="button" class="row cat-row" data-cat="${c.id}" style="--i:${i}">${catIcon(c, 40)}
      <span class="grow"><span class="between"><span class="r-title ell">${esc(c.name)}</span><b class="r-amt">${money(x.net)}</b></span>
      <span class="bar"><i style="width:${Math.round(Math.max(0, x.net) / mx * 100)}%;background:${c.color}"></i></span>
      <span class="r-sub">${share} %${x.refund ? ` · ${money(x.refund)} zurückbekommen` : ''}</span></span></button>`;
  }).join('')}</section>` : ''}</div>`;
}
function bindStDonut() {
  const box = $('#st-donut'); if (!box) return; const key = perKey(STP);
  $$('.hc-donut', box).forEach((el) => { el.onclick = (e) => { const s = e.target.closest('[data-dcat]'); if (s) { vibrate(8); go('kat/' + s.getAttribute('data-dcat') + '/' + key); } }; });
  $$('.cat-row[data-cat]', box).forEach((b) => b.onclick = () => go('kat/' + b.dataset.cat + '/' + key));
  bindSwipeCarousel($('#sd-view'), $('#sd-track'), () => {
    stSide = stSide === 'out' ? 'in' : 'out';
    const b = $('#st-donut'); if (!b) return;
    b.outerHTML = stDonutHTML(); bindStDonut(); animateDonuts($('#st-donut'), true);
  });
}
/** Von überall in die Statistik: Zeitraum und Seite (Ausgaben/Einnahmen) mitnehmen */
function openStat(key, side) {
  perSet(STP, key); stTopic = 'ueber'; stPick = -1; if (side) stSide = side;
  tabTo('statistik');
}
/** Kontostand Tag für Tag: rückwärts von heute gerechnet (alles nach dem Tag wieder abziehen) */
function stEffects() {
  const eff = {};
  const add = (d, e) => { if (e) eff[d] = (eff[d] || 0) + e; };
  S.tx.forEach((x) => add(x.date, x.kind === 'out' ? -x.amount : x.kind === 'in' || x.kind === 'refund' ? x.amount : 0));
  if (gsOn()) S.vouchers.forEach((v) => add(v.date || todayStr(), v.value)); // Gutschein bekommen = Sprung nach oben
  return eff;
}
function stBalPoints(r) {
  const now = balance(); const t = todayStr();
  if (now === null || r.from > t) return null;
  const end = r.to < t ? r.to : t;
  const eff = stEffects();
  let b = now; Object.keys(eff).forEach((d) => { if (d > end) b -= eff[d]; });
  const pts = [];
  for (let d = end; d >= r.from; d = addDays(d, -1)) { pts.push({ d, v: b, e: eff[d] || 0 }); b -= eff[d] || 0; }
  pts.reverse();
  return { start: b, pts, days: daysBetween(r.from, r.to) + 1 }; // b = Stand am Anfang (vor dem ersten Tag)
}
/** Treppe: waagerecht, bis Geld dazukommt oder weggeht – dann ein Sprung. Ganz links ein Stück Anfangsstand. */
const ST_BW = 320; const ST_BH = 140; const ST_PAD = 14;
function stBalGeo(p) {
  const vs = p.pts.map((x) => x.v).concat([p.start]); const lo = Math.min(...vs); const hi = Math.max(...vs); const span = Math.max(1, hi - lo);
  const X = (i) => ST_PAD + i / p.days * (ST_BW - ST_PAD);
  const Y = (v) => 10 + (hi - v) / span * (ST_BH - 20);
  return { X, Y };
}
function stBalHTML(r) {
  const p = stBalPoints(r);
  if (!p || p.pts.length < 1) return `<section class="card glass">${emptyHTML('bank', 'Für diesen Zeitraum gibt es noch keinen Kontostand.')}</section>`;
  const { X, Y } = stBalGeo(p); const n = p.pts.length; const f = (v) => v.toFixed(1);
  let d = `M0 ${f(Y(p.start))} H${f(X(0))}`; let prev = p.start;
  p.pts.forEach((x, i) => { if (x.v !== prev) d += ` V${f(Y(x.v))}`; d += ` H${f(X(i + 1))}`; prev = x.v; });
  const last = p.pts[n - 1].v; const up = last >= p.start; const W = ST_BW; const H = ST_BH;
  const moves = p.pts.filter((x) => x.e).reverse();
  return `<section class="card glass pad st-bal">
    <h2 class="h2">Kontostand <span class="small b ${up ? 'pos' : 'neg'}">${money(last - p.start, { sign: up ? '+' : '-' })}</span></h2>
    <div class="st-bal-top"><div><span class="small">Am Anfang</span><b>${money(p.start)}</b></div><div class="st-scrub-out" id="st-scrub" aria-live="polite"></div><div class="r"><span class="small">${p.pts[n - 1].d === todayStr() ? 'Jetzt' : 'Am Ende'}</span><b>${money(last)}</b></div></div>
    <div class="st-bal-chart no-swipe" id="st-bal-chart">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${up ? 'var(--pos)' : 'var(--neg)'};stop-opacity:.26"/><stop offset="1" style="stop-color:${up ? 'var(--pos)' : 'var(--neg)'};stop-opacity:0"/></linearGradient></defs>
        <line x1="0" x2="${W}" y1="${f(Y(p.start))}" y2="${f(Y(p.start))}" class="st-start"/>
        <path d="${d} V${H} H0 Z" fill="url(#stg)" stroke="none"/>
        <path d="${d}" class="st-bl st-step ${up ? 'pos' : 'neg'}"/>
      </svg>
      <span class="st-start-lbl" style="top:${(Y(p.start) / H * 100).toFixed(1)}%">Start</span>
      <i class="st-cursor" hidden></i><i class="st-dot" hidden></i>
    </div>
    <div class="between small"><span>${dateLabel(r.from)}</span><span>${dateLabel(r.to)}</span></div>
  </section>
  <section class="card glass pad-s"><h2 class="h2">Wann sich was bewegt hat <span class="small">${moves.length}</span></h2>
    ${moves.length ? moves.slice(0, 60).map((x, i) => `<div class="row st-move" style="--i:${i}"><span class="st-mv-ic ${x.e > 0 ? 'pos' : 'neg'}">${svg(x.e > 0 ? 'arrowIn' : 'arrowOut')}</span>
      <span class="grow"><span class="r-title">${dateLabel(x.d)}</span><span class="r-sub">danach ${money(x.v)}</span></span><b class="${x.e > 0 ? 'pos' : 'neg'}">${money(x.e, { sign: x.e > 0 ? '+' : '-' })}</b></div>`).join('') : emptyHTML('clock', 'In diesem Zeitraum hat sich nichts bewegt.')}
  </section>`;
}
function stChartHTML(D) {
  const { bs, ser, vals } = D; const n = bs.length;
  let body;
  if (stChart === 'line') {
    const W = 320; const H = 150;
    const cum = vals.map((a) => { let s = 0; return a.map((v) => (s += v)); });
    const all = cum.flat().concat([0]); const lo = Math.min(...all); const hi = Math.max(...all); const span = Math.max(1, hi - lo);
    const X = (i) => (n > 1 ? i / (n - 1) * W : W / 2).toFixed(1); const Y = (v) => (8 + (hi - v) / span * (H - 16)).toFixed(1);
    body = `<div class="st-line"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="st-start"/>
      ${cum.map((a, j) => `<path d="${a.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v)).join(' ')}" style="stroke:${ser[j].color}" class="st-sl"/>`).join('')}</svg></div>`;
  } else {
    const mx = Math.max(1, ...vals.flat());
    const every = Math.ceil(n / 8);
    body = `<div class="st-bars" style="--n:${n};--k:${ser.length}">${bs.map((b, i) => `<button type="button" class="st-col${stPick === i ? ' on' : ''}" data-sti="${i}" aria-label="${esc(b.long)}">
      <span class="st-pair">${ser.map((s, j) => `<i style="height:${vals[j][i] > 0 ? Math.max(2, Math.round(vals[j][i] / mx * 100)) : 0}%;background:${s.color}"></i>`).join('')}</span>
      <span class="st-lbl">${i % every === 0 || stPick === i ? esc(b.lbl) : ''}</span></button>`).join('')}</div>
      <div class="st-max small">bis ${money(mx)}</div>`;
  }
  const pick = stPick >= 0 && stPick < n && stChart === 'bars' ? stPick : -1;
  return `${body}
    <div class="st-leg">${pick >= 0 ? `<div class="st-leg-h small b">${esc(bs[pick].long)}</div>` : ''}${ser.map((s, j) => {
    const v = pick >= 0 ? vals[j][pick] : D.tot[j];
    return `<div class="st-li"><i style="background:${s.color}"></i><span class="grow ell">${esc(s.name)}</span><span class="small">${pick >= 0 ? '' : D.cnt[j] + '×'}</span><b class="${s.isIn ? 'pos' : ''}">${money(v, { sign: s.isIn ? '+' : '-' })}</b></div>`;
  }).join('')}</div>`;
}
/** Kategorien: ohne Auswahl die zwei größten Ausgaben im Zeitraum */
function stCatSel() {
  if (stCats && stCats.length) return stCats.filter((id) => id === '_ref' || catById(id).id === id);
  const r = stRange(); const st = stats(r.from, r.to);
  const top = st.outList.filter((x) => x.net > 0).sort((a, b) => b.net - a.net).slice(0, 2).map((x) => x.cat.id);
  return top.length ? top : [catsOf('out')[0].id];
}
function stChipsHTML(kat) {
  const sel = kat ? stCatSel() : stSel; const on = (id) => sel.includes(id);
  const chip = (id, label, color, icon) => `<button type="button" class="chip st-chip${on(id) ? ' on' : ''}" data-sts="${id}" style="--c:${color}" aria-pressed="${on(id)}">${icon || '<i class="st-cdot"></i>'}${esc(label)}</button>`;
  if (!kat) return `<div class="chips st-chips st-io">${chip('_in', 'Einnahmen', 'var(--pos)')}${chip('_out', 'Ausgaben', 'var(--neg)')}${chip('_ref', 'Zurückbekommen', '#E0A526')}</div>`;
  return `<div class="hscroll no-swipe st-chips">${chip('_ref', 'Zurück', '#E0A526')}
    ${catsOf('out').concat(catsOf('in')).map((c) => chip(c.id, c.name, c.color, catIcon(c, 22))).join('')}</div>`;
}
/** Vergleich der gewählten Kategorien + wann was war */
function stCompareHTML(D) {
  const cats = D.ser.filter((s) => s.cat); if (!cats.length) return '';
  const months = Math.max(1, Math.round((daysBetween(D.r.from, D.r.to) + 1) / 30.4));
  const mx = Math.max(1, ...cats.map((s) => Math.abs(D.tot[D.ser.indexOf(s)])));
  const ids = cats.map((s) => s.id);
  const list = S.tx.filter((t) => ids.includes(t.cat) && t.kind !== 'transfer' && effDate(t) >= D.r.from && effDate(t) <= D.r.to)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
  return `<section class="card glass pad-s"><h2 class="h2">Gegenübergestellt</h2>
    ${cats.map((s, i) => { const j = D.ser.indexOf(s); const v = D.tot[j]; return `<button type="button" class="row cat-row" data-cat="${s.id}" style="--i:${i}">${catIcon(s.cat, 40)}
      <span class="grow"><span class="between"><span class="r-title ell">${esc(s.name)}</span><b class="${s.isIn ? 'pos' : ''}">${money(v, { sign: s.isIn ? '+' : '-' })}</b></span>
      <span class="bar"><i style="width:${Math.round(Math.abs(v) / mx * 100)}%;background:${s.color}"></i></span>
      <span class="r-sub">${D.cnt[j]}× · Ø ${money(Math.round(v / months))} im Monat${D.cnt[j] ? ' · Ø ' + money(Math.round(v / D.cnt[j])) + ' pro Mal' : ''}</span></span></button>`; }).join('')}
  </section>
  <section class="card glass pad-s"><h2 class="h2">Wann war was? <span class="small">${list.length}</span></h2>
    ${list.length ? list.slice(0, 60).map((t, i) => txRow(t, i)).join('') : emptyHTML('search', 'In diesem Zeitraum nichts.')}
  </section>`;
}

VIEWS.statistik = {
  nav: 'statistik',
  html() {
    const r = stRange(); const T = stTopic;
    let body = '';
    if (T === 'ueber') {
      body = `${stBilanzHTML(r)}${stDonutHTML()}${wrapEntryHTML(r.to.slice(0, 4) > todayStr().slice(0, 4) ? todayStr().slice(0, 4) : r.to.slice(0, 4))}`;
    } else if (T === 'stand') {
      body = stBalHTML(r);
    } else {
      const kat = T === 'kat'; const D = stData();
      body = `<section class="card glass pad st-main">
        <div class="between"><h2 class="h2">${kat ? 'Gegenüberstellen' : 'Einnahmen & Ausgaben'}</h2>${segHTML([['bars', 'Balken'], ['line', 'Summe']], stChart, 'data-stc', 'aria-label="Diagramm-Art"')}</div>
        ${kat ? '<p class="small st-hint">Tippe an, was nebeneinander stehen soll:</p>' : ''}
        ${stChipsHTML(kat)}
        <div id="st-chart">${stChartHTML(D)}</div>
      </section>
      ${kat ? stCompareHTML(D) : ''}`;
    }
    return `<div class="page">
      <header class="hero"><h1 class="grow">Statistik</h1><div class="hero-actions">${eyeBtnHTML()}</div></header>
      <div class="st-topics">${segHTML(ST_TOPICS, T, 'data-stt', 'aria-label="Worum geht es?"')}</div>
      ${perHTML(STP)}
      <div class="st-body stack" id="st-body">${body}</div>
    </div>`;
  },
  mount() {
    perBind(STP, () => { stPick = -1; render(false); });
    $$('[data-stt]').forEach((b) => b.onclick = () => {
      if (b.dataset.stt === stTopic) return;
      segMove(b); vibrate(6); stTopic = b.dataset.stt; stPick = -1;
      setTimeout(() => { render(false); const bd = $('#st-body'); if (bd) { bd.classList.remove('swap'); void bd.offsetWidth; bd.classList.add('swap'); } }, 150);
    });
    $$('[data-stc]').forEach((b) => b.onclick = () => { segMove(b); stChart = b.dataset.stc; stPick = -1; setTimeout(() => { $('#st-chart').innerHTML = stChartHTML(stData()); bindStChart(); }, 140); });
    $$('[data-sts]').forEach((b) => b.onclick = () => {
      const id = b.dataset.sts; const kat = stTopic === 'kat';
      let sel = kat ? stCatSel() : stSel;
      if (sel.includes(id)) { if (sel.length > 1) sel = sel.filter((x) => x !== id); } else sel = sel.concat([id]);
      if (kat) stCats = sel; else stSel = sel;
      vibrate(6); stPick = -1;
      const c0 = $('.st-chips'); const sc = c0 ? c0.scrollLeft : 0; render(false); const c = $('.st-chips'); if (c) c.scrollLeft = sc;
    });
    $$('.cat-row[data-cat]').forEach((b) => b.onclick = () => go('kat/' + b.dataset.cat + '/' + perKey(STP)));
    $$('[data-wrap]').forEach((b) => b.onclick = () => go('wrapped/' + b.dataset.wrap));
    bindStDonut();
    bindStChart(); bindStBal(); bindTxRows($('#view'));
  }
};
function bindStChart() {
  $$('[data-sti]').forEach((b) => b.onclick = () => { const i = +b.dataset.sti; stPick = stPick === i ? -1 : i; vibrate(6); $('#st-chart').innerHTML = stChartHTML(stData()); bindStChart(); });
}
/** Mit dem Finger über den Kontostand fahren: Stand an jedem Tag */
function bindStBal() {
  const c = $('#st-bal-chart'); if (!c) return;
  const p = stBalPoints(stRange()); if (!p) return;
  const out = $('#st-scrub'); const cur = $('.st-cursor', c); const dot = $('.st-dot', c);
  const { X, Y } = stBalGeo(p);
  const show = (e) => {
    const rc = c.getBoundingClientRect(); const fx = clamp((e.clientX - rc.left) / rc.width, 0, 1) * ST_BW;
    let i = Math.floor((fx - ST_PAD) / (ST_BW - ST_PAD) * p.days);
    const before = i < 0; i = clamp(i, 0, p.pts.length - 1);
    const pt = before ? { d: p.pts[0].d, v: p.start } : p.pts[i];
    const x = before ? ST_PAD / 2 : (X(i) + X(i + 1)) / 2;
    cur.hidden = false; dot.hidden = false; cur.style.left = (x / ST_BW * 100) + '%'; dot.style.left = (x / ST_BW * 100) + '%';
    dot.style.top = (Y(pt.v) / ST_BH * 100) + '%';
    const diff = pt.v - p.start;
    out.innerHTML = before ? `<span class="small">Vor dem ${dateLabel(pt.d)}</span><b>${money(pt.v)}</b>` : `<span class="small">${dateLabel(pt.d)}${pt.e ? ` · <span class="${pt.e > 0 ? 'pos' : 'neg'}">${money(pt.e, { sign: pt.e > 0 ? '+' : '-' })}</span>` : ''}</span><b>${money(pt.v)}</b><span class="small ${diff >= 0 ? 'pos' : 'neg'}">${money(diff, { sign: diff >= 0 ? '+' : '-' })} seit Anfang</span>`;
  };
  let on = false;
  c.addEventListener('pointerdown', (e) => { on = true; show(e); });
  c.addEventListener('pointermove', (e) => { if (on || e.pointerType === 'mouse') show(e); });
  const end = () => { on = false; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
function perSheet(P, onChange) {
  const r = perRange(P); let custom = P.id === 'custom';
  openSheet(`<h2>Zeitraum</h2>
    <div class="st-pres">${ST_PRESETS.map(([id, l]) => `<button type="button" class="chip${P.id === id ? ' on' : ''}" data-pre="${id}">${l}</button>`).join('')}</div>
    <div class="label">Eigener Zeitraum</div>
    <div class="st-custom"><label class="field glass"><span class="small">Von</span><input type="date" id="st-from" value="${r.from}"></label><label class="field glass"><span class="small">Bis</span><input type="date" id="st-to" value="${r.to}"></label></div>
    <button type="button" class="btn" id="st-ok"${custom ? '' : ' hidden'}>${svg('check')}Übernehmen</button>`, (el) => {
    $$('[data-pre]', el).forEach((b) => b.onclick = () => { P.id = b.dataset.pre; vibrate(8); closeSheet(); setTimeout(onChange, 120); });
    // „Übernehmen“ erst zeigen, wenn man selbst Tage wählt – die Vorschläge gelten sofort
    ['#st-from', '#st-to'].forEach((q) => $(q, el).addEventListener('input', () => { if (!custom) { custom = true; $('#st-ok', el).hidden = false; } }));
    $('#st-ok', el).onclick = () => {
      let f = $('#st-from', el).value; let t = $('#st-to', el).value;
      if (!f || !t) { toast('Bitte beide Tage wählen'); return; }
      if (f > t) [f, t] = [t, f];
      P.id = 'custom'; P.from = f; P.to = t; closeSheet(); setTimeout(onChange, 120);
    };
  });
}
