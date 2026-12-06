/* Geld – Statistik: Bilanz, Kontostand-Verlauf, Einnahmen/Ausgaben als Balken, Kategorien gegenüberstellen */
'use strict';

const STP = { id: 'm0', from: null, to: null }; // gewählter Zeitraum
let stSel = ['_in', '_out']; // was im Diagramm steht
let stChart = 'bars'; // 'bars' | 'line'
let stPick = -1; // angetippter Balken
const ST_PRESETS = [['m0', 'Dieser Monat'], ['m1', 'Letzter Monat'], ['l3', 'Letzte 3 Monate'], ['l6', 'Letzte 6 Monate'], ['l12', 'Letzte 12 Monate'], ['y0', 'Dieses Jahr'], ['y1', 'Letztes Jahr'], ['all', 'Alles']];
const shortDate = (ds) => { const d = parseDate(ds); return `${d.getDate()}.${d.getMonth() + 1}.${ds.slice(2, 4)}`; };
const monthsAdd = (ds, k) => { const d = parseDate(ds.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + k); return fmtDate(d); };
function stLabel(from, to) {
  if (from.slice(8) === '01' && to === lastDay(to.slice(0, 7))) {
    if (from.slice(0, 7) === to.slice(0, 7)) return monthName(from.slice(0, 7));
    if (from.slice(5) === '01-01' && to.slice(5) === '12-31' && from.slice(0, 4) === to.slice(0, 4)) return from.slice(0, 4);
    return MONTHS_S[+from.slice(5, 7) - 1] + (from.slice(0, 4) !== to.slice(0, 4) ? ' ' + from.slice(0, 4) : '') + ' – ' + MONTHS_S[+to.slice(5, 7) - 1] + ' ' + to.slice(0, 4);
  }
  return shortDate(from) + ' – ' + shortDate(to);
}
function stRange() {
  const t = todayStr(); const m = curMonth(); const id = STP.id;
  let from; let to; let label = null;
  if (id === 'custom') { from = STP.from; to = STP.to; } else if (id === 'm0') { from = m + '-01'; to = lastDay(m); } else if (id === 'm1') { from = monthsAdd(m, -1); to = lastDay(from.slice(0, 7)); } else if (id[0] === 'l') { const n = +id.slice(1); from = monthsAdd(m, 1 - n); to = lastDay(m); label = 'Letzte ' + n + ' Monate'; } else if (id === 'y0') { from = t.slice(0, 4) + '-01-01'; to = t.slice(0, 4) + '-12-31'; } else if (id === 'y1') { const y = +t.slice(0, 4) - 1; from = y + '-01-01'; to = y + '-12-31'; } else {
    const first = S.tx.reduce((a, x) => (x.date < a ? x.date : a), t);
    from = first.slice(0, 7) + '-01'; to = lastDay(m); label = 'Alles';
  }
  return { from, to, label: label || stLabel(from, to) };
}
/** Mit den Pfeilen blättern – immer um die Länge des Zeitraums */
function stShift(dir) {
  const r = stRange(); let from; let to;
  if (r.from.slice(8) === '01' && r.to === lastDay(r.to.slice(0, 7))) {
    const n = (+r.to.slice(0, 4) * 12 + +r.to.slice(5, 7)) - (+r.from.slice(0, 4) * 12 + +r.from.slice(5, 7)) + 1;
    from = monthsAdd(r.from, dir * n); to = lastDay(monthsAdd(r.to, dir * n).slice(0, 7));
  } else { const n = daysBetween(r.from, r.to) + 1; from = addDays(r.from, dir * n); to = addDays(r.to, dir * n); }
  if (dir > 0 && from > todayStr()) return false;
  STP.id = 'custom'; STP.from = from; STP.to = to; return true;
}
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
function stData() {
  const r = stRange(); const bs = stBuckets(r.from, r.to); const ser = stSel.map(stSeries);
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
      <div class="bv"><span class="small">Raus</span><span class="bar"><i style="width:${Math.round(st.net / mx * 100)}%;background:var(--neg)"></i></span><b class="neg">${money(st.net, { sign: '-' })}</b></div>
      ${st.refund ? `<div class="bv"><span class="small">Zurück</span><span class="bar"><i style="width:${Math.round(st.refund / mx * 100)}%;background:#E0A526"></i></span><b>${money(st.refund, { sign: '+' })}</b></div>` : ''}
    </div></section>`;
}
/** Kontostand Tag für Tag: rückwärts von heute gerechnet (alles nach dem Tag wieder abziehen) */
function stBalPoints(r) {
  const now = balance(); const t = todayStr();
  if (now === null || r.from > t) return null;
  const end = r.to < t ? r.to : t;
  const eff = {}; S.tx.forEach((x) => { const e = x.kind === 'out' ? -x.amount : x.kind === 'in' || x.kind === 'refund' ? x.amount : 0; if (e) eff[x.date] = (eff[x.date] || 0) + e; });
  let b = now; Object.keys(eff).forEach((d) => { if (d > end) b -= eff[d]; });
  const pts = [];
  for (let d = end; d >= r.from; d = addDays(d, -1)) { pts.push({ d, v: b }); b -= eff[d] || 0; }
  pts.reverse();
  return { start: b, pts }; // b = Stand am Anfang (vor dem ersten Tag)
}
function stBalHTML(r) {
  const p = stBalPoints(r);
  if (!p || p.pts.length < 1) return '';
  const vs = p.pts.map((x) => x.v).concat([p.start]); const lo = Math.min(...vs); const hi = Math.max(...vs); const span = Math.max(1, hi - lo);
  const W = 320; const H = 130; const n = p.pts.length;
  const X = (i) => (n > 1 ? i / (n - 1) * W : W / 2).toFixed(1); const Y = (v) => (10 + (hi - v) / span * (H - 20)).toFixed(1);
  const line = p.pts.map((x, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(x.v)).join(' ');
  const last = p.pts[n - 1].v; const up = last >= p.start;
  return `<section class="card glass pad st-bal">
    <h2 class="h2">Kontostand <span class="small b ${up ? 'pos' : 'neg'}">${money(last - p.start, { sign: up ? '+' : '-' })}</span></h2>
    <div class="st-bal-top"><div><span class="small">Am Anfang</span><b>${money(p.start, { force: false })}</b></div><div class="st-scrub-out" id="st-scrub" aria-live="polite"></div><div class="r"><span class="small">${p.pts[n - 1].d === todayStr() ? 'Jetzt' : 'Am Ende'}</span><b>${money(last)}</b></div></div>
    <div class="st-bal-chart no-swipe" id="st-bal-chart" data-n="${n}">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${up ? 'var(--pos)' : 'var(--neg)'};stop-opacity:.28"/><stop offset="1" style="stop-color:${up ? 'var(--pos)' : 'var(--neg)'};stop-opacity:0"/></linearGradient></defs>
        <line x1="0" x2="${W}" y1="${Y(p.start)}" y2="${Y(p.start)}" class="st-start"/>
        <path d="${line} L${X(n - 1)} ${H} L0 ${H} Z" fill="url(#stg)" stroke="none"/>
        <path d="${line}" class="st-bl ${up ? 'pos' : 'neg'}"/>
      </svg>
      <span class="st-start-lbl" style="top:${(Y(p.start) / H * 100).toFixed(1)}%">Start</span>
      <i class="st-cursor" hidden></i><i class="st-dot" hidden></i>
    </div>
    <div class="between small"><span>${dateLabel(p.pts[0].d)}</span><span>${dateLabel(p.pts[n - 1].d)}</span></div>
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
    return `<div class="st-li"><i style="background:${s.color}"></i><span class="grow ell">${esc(s.name)}</span><span class="small">${pick >= 0 ? '' : D.cnt[j] + '×'}</span><b class="${s.isIn ? 'pos' : 'neg'}">${money(v, { sign: s.isIn ? '+' : '-' })}</b></div>`;
  }).join('')}</div>`;
}
function stChipsHTML() {
  const on = (id) => stSel.includes(id);
  const chip = (id, label, color, icon) => `<button type="button" class="chip st-chip${on(id) ? ' on' : ''}" data-sts="${id}" style="--c:${color}" aria-pressed="${on(id)}">${icon || '<i class="st-cdot"></i>'}${esc(label)}</button>`;
  return `<div class="hscroll no-swipe st-chips">${chip('_in', 'Einnahmen', 'var(--pos)')}${chip('_out', 'Ausgaben', 'var(--neg)')}${chip('_ref', 'Zurück', '#E0A526')}
    ${catsOf('in').concat(catsOf('out')).map((c) => chip(c.id, c.name, c.color, catIcon(c, 22))).join('')}</div>`;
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
      <span class="grow"><span class="between"><span class="r-title ell">${esc(s.name)}</span><b class="${s.isIn ? 'pos' : 'neg'}">${money(v, { sign: s.isIn ? '+' : '-' })}</b></span>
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
    const D = stData(); const r = D.r;
    const st = stats(r.from, r.to);
    const rows = st.inList.map((x) => ({ cat: x.cat, v: x.net, isIn: true })).concat(st.outList.filter((x) => x.net > 0).map((x) => ({ cat: x.cat, v: x.net, refund: x.refund }))).sort((a, b) => b.v - a.v);
    const mr = Math.max(1, ...rows.map((x) => x.v));
    return `<div class="page">
      <header class="hero"><div class="grow"><div class="sub">Rein, raus und wie es dazu kam</div><h1>Statistik</h1></div><div class="hero-actions">${eyeBtnHTML()}</div></header>
      <div class="st-period">
        <button type="button" class="icon-btn sm" id="st-prev" aria-label="Früher">${svg('back')}</button>
        <button type="button" class="st-pbtn glass" id="st-period">${svg('calendar')}<span class="ell">${esc(r.label)}</span>${svg('down')}</button>
        <button type="button" class="icon-btn sm" id="st-next" aria-label="Später" ${r.to >= todayStr() ? 'disabled' : ''}>${svg('next')}</button>
      </div>
      ${stBilanzHTML(r)}
      ${stBalHTML(r)}
      <section class="card glass pad st-main">
        <div class="between"><h2 class="h2">Einnahmen & Ausgaben</h2>${segHTML([['bars', 'Balken'], ['line', 'Summe']], stChart, 'data-stc', 'aria-label="Diagramm-Art"')}</div>
        ${stChipsHTML()}
        <div id="st-chart">${stChartHTML(D)}</div>
      </section>
      ${stCompareHTML(D)}
      <section class="card glass pad-s"><h2 class="h2">So kam es zustande</h2>
        ${rows.length ? rows.map((x, i) => `<button type="button" class="row cat-row" data-cat="${x.cat.id}" style="--i:${i}">${catIcon(x.cat, 40)}
          <span class="grow"><span class="between"><span class="r-title ell">${esc(x.cat.name)}</span><b class="${x.isIn ? 'pos' : 'neg'}">${money(x.v, { sign: x.isIn ? '+' : '-' })}</b></span>
          <span class="bar"><i style="width:${Math.round(x.v / mr * 100)}%;background:${x.isIn ? 'var(--pos)' : 'var(--neg)'}"></i></span>
          <span class="r-sub">${x.isIn ? 'Einnahme' : 'Ausgabe'}${x.refund ? ' · ' + money(x.refund) + ' zurück' : ''}</span></span></button>`).join('') : emptyHTML('chart', 'In diesem Zeitraum gibt es nichts.')}
      </section>
    </div>`;
  },
  mount() {
    const rr = () => { stPick = -1; render(false); };
    $('#st-prev').onclick = () => { if (stShift(-1)) { vibrate(6); rr(); } };
    $('#st-next').onclick = () => { if (stShift(1)) { vibrate(6); rr(); } };
    $('#st-period').onclick = () => stPeriodSheet();
    $$('[data-stc]').forEach((b) => b.onclick = () => { segMove(b); stChart = b.dataset.stc; stPick = -1; setTimeout(() => { $('#st-chart').innerHTML = stChartHTML(stData()); bindStChart(); }, 140); });
    $$('[data-sts]').forEach((b) => b.onclick = () => {
      const id = b.dataset.sts;
      if (stSel.includes(id)) { if (stSel.length > 1) stSel = stSel.filter((x) => x !== id); } else stSel = stSel.concat([id]);
      vibrate(6); stPick = -1;
      const sc = $('.st-chips').scrollLeft; render(false); const c = $('.st-chips'); if (c) c.scrollLeft = sc;
    });
    const r = stRange(); const kk = r.from.slice(0, 7) === r.to.slice(0, 7) ? 'm' + r.from.slice(0, 7) : 'y' + r.to.slice(0, 4);
    $$('.cat-row[data-cat]').forEach((b) => b.onclick = () => go('kat/' + b.dataset.cat + '/' + kk));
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
  const vs = p.pts.map((x) => x.v).concat([p.start]); const lo = Math.min(...vs); const hi = Math.max(...vs); const span = Math.max(1, hi - lo);
  const show = (e) => {
    const rc = c.getBoundingClientRect(); const f = clamp((e.clientX - rc.left) / rc.width, 0, 1);
    const i = Math.round(f * (p.pts.length - 1)); const x = p.pts.length > 1 ? i / (p.pts.length - 1) : 0.5; const pt = p.pts[i];
    cur.hidden = false; dot.hidden = false; cur.style.left = (x * 100) + '%'; dot.style.left = (x * 100) + '%';
    dot.style.top = ((10 + (hi - pt.v) / span * 110) / 130 * 100) + '%';
    const diff = pt.v - p.start;
    out.innerHTML = `<span class="small">${dateLabel(pt.d)}</span><b>${money(pt.v)}</b><span class="small ${diff >= 0 ? 'pos' : 'neg'}">${money(diff, { sign: diff >= 0 ? '+' : '-' })}</span>`;
  };
  let on = false;
  c.addEventListener('pointerdown', (e) => { on = true; show(e); });
  c.addEventListener('pointermove', (e) => { if (on || e.pointerType === 'mouse') show(e); });
  const end = () => { on = false; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
function stPeriodSheet() {
  const r = stRange();
  openSheet(`<h2>Zeitraum</h2>
    <div class="st-pres">${ST_PRESETS.map(([id, l]) => `<button type="button" class="chip${STP.id === id ? ' on' : ''}" data-pre="${id}">${STP.id === id ? svg('check') : ''}${l}</button>`).join('')}</div>
    <div class="label">Eigener Zeitraum</div>
    <div class="st-custom"><label class="field glass"><span class="small">Von</span><input type="date" id="st-from" value="${r.from}"></label><label class="field glass"><span class="small">Bis</span><input type="date" id="st-to" value="${r.to}"></label></div>
    <button type="button" class="btn" id="st-ok">${svg('check')}Übernehmen</button>`, (el) => {
    $$('[data-pre]', el).forEach((b) => b.onclick = () => { STP.id = b.dataset.pre; stPick = -1; vibrate(8); closeSheet(); setTimeout(() => render(false), 120); });
    $('#st-ok', el).onclick = () => {
      let f = $('#st-from', el).value; let t = $('#st-to', el).value;
      if (!f || !t) { toast('Bitte beide Tage wählen'); return; }
      if (f > t) [f, t] = [t, f];
      STP.id = 'custom'; STP.from = f; STP.to = t; stPick = -1; closeSheet(); setTimeout(() => render(false), 120);
    };
  });
}
