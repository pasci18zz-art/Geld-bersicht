/* Geld – lernt mit (Vorschläge, Bar/Konto, Preise), Budget-Warnungen, Rückblick im Story-Stil, App-Übersicht verdecken */
'use strict';

/* ================= Lernen aus deinen Buchungen ================= */
/** Zahlst/bekommst du in dieser Kategorie meistens bar oder aufs Konto? (null = noch unklar) */
function learnAcct(kind, cat) {
  const list = S.tx.filter((t) => t.kind === kind && t.cat === cat).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  if (list.length < 2) return null;
  const share = list.filter((t) => acctOf(t) === 'bar').length / list.length;
  return share >= 0.6 ? 'bar' : share <= 0.4 ? 'online' : null;
}
/** Was kommt in dieser Kategorie immer wieder vor? (gleiche Bezeichnung + gleicher Betrag, mind. 2×) */
function learnCombos(kind, cat) {
  const map = new Map();
  S.tx.filter((t) => t.kind === kind && t.cat === cat && t.amount > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 150).forEach((t) => {
    const title = (t.title || '').trim(); const k = title.toLowerCase() + '|' + t.amount;
    if (!map.has(k)) map.set(k, { title, payee: t.payee || '', c: t.amount, n: 0, bar: 0, last: t.date });
    const x = map.get(k); x.n++; if (acctOf(t) === 'bar') x.bar++;
  });
  return [...map.values()].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).slice(0, 3)
    .map((x) => Object.assign(x, { acct: x.bar * 2 > x.n ? 'bar' : 'online' }));
}
/** Gemerkte Posten von Kassenzetteln und Bons: Name → letzter Stückpreis */
function learnItems() {
  const map = new Map();
  S.tx.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((t) => (t.lines || []).forEach((l) => {
    const name = (l.name || '').trim(); if (!name || name.length < 2) return;
    const m = /^([\d,]+)×(\d+)$/.exec(l.expr || '');
    const unit = m ? parseEur(m[1]) : (l.c || calcExpr(l.expr));
    if (!(unit > 0)) return;
    const k = name.toLowerCase(); const ex = map.get(k);
    map.set(k, { name, c: unit, n: (ex ? ex.n : 0) + 1, cat: t.cat });
  }));
  return map;
}
function itemSuggest(val) {
  const v = (val || '').trim().toLowerCase();
  return [...learnItems().values()].filter((x) => x.name.toLowerCase() !== v && (!v || x.name.toLowerCase().includes(v)))
    .sort((a, b) => (b.name.toLowerCase().startsWith(v) ? 1 : 0) - (a.name.toLowerCase().startsWith(v) ? 1 : 0) || b.n - a.n).slice(0, 4);
}
/** Vorschläge im Formular unter den Kategorien */
function quickHTML() {
  if (!F || F.editId || F.kind === 'transfer') return '';
  const list = learnCombos(F.kind, F.cat);
  if (!list.length) return '';
  const c = catById(F.cat);
  return list.map((x, i) => `<button type="button" class="qchip" data-q="${i}" aria-label="${esc((x.title || c.name) + ' ' + eur(x.c))}">${svg(x.acct === 'bar' ? 'banknote' : 'repeat')}<span class="ell">${esc(x.title || c.name)}</span><b>${eur(x.c)}</b></button>`).join('');
}
function refreshQuick() {
  const q = $('#f-quick'); if (!q) return;
  q.innerHTML = quickHTML();
  const list = learnCombos(F.kind, F.cat);
  $$('[data-q]', q).forEach((b) => b.onclick = () => {
    const x = list[+b.dataset.q]; if (!x) return;
    vibrate(10);
    if (F.kind === 'out') {
      const l = F.lines[F.lines.length - 1];
      if (F.lines.length === 1 && !l.expr) l.expr = centsToInput(x.c); else F.lines.push({ name: x.title, expr: centsToInput(x.c) });
      F.act = { sec: 'item', i: F.lines.length };
    } else F.amt = centsToInput(x.c);
    if (!F.title && x.title) F.title = x.title;
    if (!F.payee && x.payee) F.payee = x.payee;
    if (!F.acctSet && !isGs(x.acct)) F.acct = x.acct;
    refreshArea(); refreshMeta();
    const s = $('#f-save'); if (s) s.disabled = !(fAmount() > 0);
    const a = $('#f-amount'); if (a) { a.innerHTML = `${fSign().s}${esc(F.amt || '0')}<span class="cur">€</span>`; a.classList.remove('bump'); void a.offsetWidth; a.classList.add('bump'); }
  });
}
/** Kategorie gewählt: Bar/Konto so, wie du es dort meistens machst */
function learnPickAcct() {
  if (!F || F.editId || F.acctSet || F.kind === 'transfer') return;
  const a = learnAcct(F.kind, F.cat);
  if (a && !isGs(a)) F.acct = a;
}

/* ================= Budget-Warnung ================= */
function checkBudgetWarnings() {
  if (S.settings.budgetWarn === false || S.demo) return;
  const m = curMonth(); const r = rangeOf('m' + m); const st = stats(r.from, r.to);
  const warned = S.settings.budgetWarned || {}; const msgs = [];
  catsOf('out').filter((c) => c.budget > 0).forEach((c) => {
    const b = budgetFor(c, m); if (!(b > 0)) return;
    const used = Math.max(0, ((st.outList.find((x) => x.cat.id === c.id) || {}).net) || 0);
    const pct = used / b * 100; const key = c.id + '|' + m; const had = warned[key] || 0;
    if (pct >= 100 && had < 100) { warned[key] = 100; msgs.push({ c, t: `${c.name}: Budget überschritten`, b: `${eur(used)} von ${eur(b)} – ${eur(used - b)} drüber.` }); }
    else if (pct >= 80 && pct < 100 && had < 80) { warned[key] = 80; msgs.push({ c, t: `${c.name}: ${Math.floor(pct)} % vom Budget`, b: `Noch ${eur(b - used)} frei bis Monatsende.` }); }
  });
  if (!msgs.length) return;
  S.settings.budgetWarned = warned; save();
  const L = isNative() ? plugin('LocalNotifications') : null;
  if (L) {
    const at = new Date(Date.now() + 1000);
    L.schedule({ notifications: msgs.map((x, i) => ({ id: 7100000 + 1700000 + ((Date.now() / 1000 | 0) % 900) + i, title: x.t, body: x.b, schedule: { at }, smallIcon: 'ic_stat_geld', iconColor: '#3E8E5E', extra: { budget: x.c.id } })) }).catch(() => toast(msgs[0].t));
  } else setTimeout(() => toast(msgs[0].t + ' · ' + msgs[0].b), 1600);
}

/* ================= App-Übersicht verdecken (kein Kontostand im Vorschaubild) ================= */
function applyRecentsPrivacy() {
  if (!isNative()) return;
  const C = window.Capacitor; const P = (C.Plugins && C.Plugins.AppPrivacy) || (C.registerPlugin ? C.registerPlugin('AppPrivacy') : null);
  if (P && P.setHidden) P.setHidden({ on: S.settings.hideRecents !== false }).catch(() => {});
}

/* ================= Rückblick im Story-Stil (Woche · Monat · Jahr) ================= */
const WD_PL = ['sonntags', 'montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags'];
function wrapTitle(key) {
  const r = rangeOf(key);
  if (key[0] === 'w') return { big: key === keyFor('w') ? 'Deine Woche' : 'Deine Woche', sub: r.label, prevName: 'der Woche davor' };
  if (key[0] === 'y') return { big: 'Dein Jahr ' + key.slice(1), sub: key.slice(1) === todayStr().slice(0, 4) ? 'bis heute' : '', prevName: key.slice(1) - 1 };
  const m = key.slice(1); return { big: 'Dein ' + MONTHS[+m.slice(5) - 1], sub: m.slice(0, 4), prevName: 'im ' + MONTHS[+addMonth(m, -1).slice(5) - 1] };
}
function wrappedData(key) {
  const r = rangeOf(key); const st = stats(r.from, r.to);
  const pr = rangeOf(shiftKey(key, -1)); const ps = stats(pr.from, pr.to);
  const end = r.to > todayStr() ? todayStr() : r.to;
  const txs = S.tx.filter((t) => t.date >= r.from && t.date <= end && t.kind !== 'transfer');
  const outs = txs.filter((t) => t.kind === 'out');
  const shops = new Map();
  outs.forEach((t) => { const p = (t.payee || '').trim(); if (!p) return; const k = p.toLowerCase(); const x = shops.get(k) || { name: p, n: 0, sum: 0 }; x.n++; x.sum += t.amount; shops.set(k, x); });
  const shop = [...shops.values()].sort((a, b) => b.n - a.n || b.sum - a.sum)[0] || null;
  const byDay = {}; outs.forEach((t) => { byDay[t.date] = (byDay[t.date] || 0) + t.amount; });
  const days = Math.max(1, daysBetween(r.from, end) + 1);
  const byWd = [0, 0, 0, 0, 0, 0, 0]; Object.entries(byDay).forEach(([d, v]) => { byWd[parseDate(d).getDay()] += v; });
  const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;
  const topWd = byWd.indexOf(Math.max(...byWd));
  return {
    r, st, ps, key, days, count: txs.length,
    top: st.outList.filter((x) => x.net > 0).slice(0, 3),
    topIn: st.inList.filter((x) => x.net > 0)[0] || null,
    biggest: outs.slice().sort((a, b) => b.amount - a.amount)[0] || null,
    shop, free: Math.max(0, days - Object.keys(byDay).length), topDay, topWd: Math.max(...byWd) > 0 ? topWd : -1,
    res: st.income - st.net, goals: S.goals
  };
}
function wrappedSlides(key) {
  const d = wrappedData(key); const t = wrapTitle(key); const S_ = [];
  const amt = (v, sign) => (hiddenNow() && isMasked(Math.abs(v)) ? money(v, { sign }) : `<span data-count="${v}">${money(v, { sign })}</span>`);
  if (!d.count) {
    S_.push({ bg: 'g-dark', html: `<div class="wr-k">${t.big}</div><div class="wr-h">Hier ist noch nichts passiert.</div><p class="wr-p">Trag ein paar Ausgaben ein – dann gibt es hier deinen Rückblick.</p>` });
    return S_;
  }
  S_.push({ bg: 'g-green', html: `<span class="wr-logo">${svg('wallet')}</span><div class="wr-h big">${t.big}</div><div class="wr-k">${esc(t.sub || '')}</div><p class="wr-p">in Geld. Tippen zum Weiterblättern.</p>` });
  const diff = d.st.net - d.ps.net; const hasPrev = d.ps.net || d.ps.income;
  S_.push({ bg: 'g-orange', html: `<div class="wr-k">Ausgegeben hast du</div><div class="wr-n">${amt(d.st.net)}</div>
    ${hasPrev ? `<p class="wr-p">${diff > 0 ? `Das sind <b>${money(diff)} mehr</b> als ${t.prevName}.` : diff < 0 ? `Das sind <b>${money(-diff)} weniger</b> als ${t.prevName}. Stark!` : `Genau so viel wie ${t.prevName}.`}</p>` : ''}
    ${d.st.refund ? `<p class="wr-p">Davon hast du ${money(d.st.refund)} zurückbekommen.</p>` : ''}` });
  if (d.st.income) S_.push({ bg: 'g-teal', html: `<div class="wr-k">Reingekommen sind</div><div class="wr-n">${amt(d.st.income)}</div>${d.topIn ? `<p class="wr-p">Am meisten durch <b>${esc(d.topIn.cat.name)}</b> (${money(d.topIn.net)}).</p>` : ''}` });
  if (d.top[0]) {
    const x = d.top[0];
    S_.push({ bg: 'g-purple', html: `<div class="wr-k">Am meisten Geld ging für</div><span class="wr-cat" style="--c:${x.cat.color}">${x.cat.photo ? `<img src="${x.cat.photo}" alt="">` : svg(x.cat.icon)}</span><div class="wr-h">${esc(x.cat.name)}</div><div class="wr-n sm">${amt(x.net)}</div><p class="wr-p">${d.st.net ? Math.round(x.net / d.st.net * 100) : 0} % von allem, was du ausgegeben hast.</p>` });
  }
  if (d.top.length > 1) {
    const max = d.top[0].net;
    S_.push({ bg: 'g-blue', html: `<div class="wr-k">Deine Top ${d.top.length}</div><div class="wr-top">${d.top.map((x, i) => `<div class="wr-tr" style="--i:${i}"><span class="wr-rk">${i + 1}</span><span class="wr-ci" style="--c:${x.cat.color}">${svg(x.cat.icon)}</span><span class="grow"><span class="b">${esc(x.cat.name)}</span><span class="wr-bar"><i style="width:${Math.round(x.net / max * 100)}%"></i></span></span><span class="b">${money(x.net)}</span></div>`).join('')}</div>` });
  }
  if (d.shop) S_.push({ bg: 'g-pink', html: `<div class="wr-k">Dein Lieblingsladen</div><div class="wr-h big">${esc(d.shop.name)}</div><p class="wr-p"><b>${d.shop.n}×</b> warst du da – zusammen ${money(d.shop.sum)}.</p>` });
  if (d.biggest) {
    const b = d.biggest; const c = catById(b.cat);
    S_.push({ bg: 'g-dark', html: `<div class="wr-k">Größte Einzelausgabe</div><div class="wr-n">${amt(b.amount)}</div><p class="wr-p"><b>${esc(b.title || b.payee || c.name)}</b> · ${esc(c.name)} · ${dateLabel(b.date)}</p>` });
  }
  if (d.topWd >= 0 && d.days > 2) {
    S_.push({ bg: 'g-orange2', html: key[0] === 'w' && d.topDay ? `<div class="wr-k">Dein teuerster Tag</div><div class="wr-h big">${WD_L[parseDate(d.topDay[0]).getDay()]}</div><p class="wr-p">${money(d.topDay[1])} an einem Tag.</p>${d.free ? `<p class="wr-p">Und <b>${d.free} ${d.free === 1 ? 'Tag' : 'Tage'}</b> hast du gar nichts ausgegeben.</p>` : ''}`
      : `<div class="wr-k">Am meisten gibst du</div><div class="wr-h big">${WD_PL[d.topWd]}</div><p class="wr-p">aus.</p>${d.free ? `<p class="wr-p"><b>${d.free} ${d.free === 1 ? 'Tag' : 'Tage'}</b> ganz ohne Ausgaben – von ${d.days}.</p>` : ''}` });
  }
  S_.push({ bg: d.res >= 0 ? 'g-green' : 'g-red', html: `<div class="wr-k">Unterm Strich</div><div class="wr-n">${amt(d.res, d.res >= 0 ? '+' : '-')}</div><p class="wr-p">${d.res >= 0 ? 'Mehr rein als raus. Weiter so!' : 'Mehr raus als rein. Schau mal, wo du sparen kannst.'}</p>
    ${d.goals.length ? `<div class="wr-goals">${d.goals.slice(0, 2).map((g) => { const p = g.target ? Math.min(100, Math.round(g.saved / g.target * 100)) : 0; return `<div class="wr-goal"><span>${esc(g.name)}</span><span class="wr-bar"><i style="width:${p}%"></i></span><b>${p} %</b></div>`; }).join('')}</div>` : ''}` });
  S_.push({ bg: 'g-summary', html: `<div class="wr-k">${esc(t.big)}${t.sub ? ' · ' + esc(t.sub) : ''}</div>
    <div class="wr-card">
      <div><span>Ausgegeben</span><b>${money(d.st.net)}</b></div>
      <div><span>Eingenommen</span><b>${money(d.st.income)}</b></div>
      <div><span>Unterm Strich</span><b class="${d.res >= 0 ? 'pos' : 'neg'}">${money(d.res, { sign: d.res >= 0 ? '+' : '-' })}</b></div>
      <div><span>Buchungen</span><b>${d.count}</b></div>
      ${d.top[0] ? `<div><span>Top-Kategorie</span><b>${esc(d.top[0].cat.name)}</b></div>` : ''}
      ${d.shop ? `<div><span>Lieblingsladen</span><b>${esc(d.shop.name)}</b></div>` : ''}
    </div>
    <div class="wr-btns"><button type="button" class="wr-btn ghost" id="wr-det">Details</button><button type="button" class="wr-btn" id="wr-done">Fertig</button></div>` });
  return S_;
}
let wrIdx = 0; let wrTimer = 0; let wrSlides = null;
VIEWS.wrapped = {
  nav: null,
  init(arg) { wrIdx = 0; wrSlides = null; },
  html(arg) {
    wrSlides = wrappedSlides(arg); const s = wrSlides[Math.min(wrIdx, wrSlides.length - 1)];
    return `<div class="wr" role="dialog" aria-label="Rückblick">
      <div class="wr-bars">${wrSlides.map((_, i) => `<i class="${i < wrIdx ? 'done' : i === wrIdx ? 'on' : ''}"><b></b></i>`).join('')}</div>
      <button type="button" class="wr-x" id="wr-x" aria-label="Schließen">${svg('close')}</button>
      <div class="wr-slide ${s.bg}" id="wr-slide"><i class="wr-blob a"></i><i class="wr-blob b"></i><div class="wr-in">${s.html}</div></div>
      <button type="button" class="wr-tap prev" id="wr-prev" aria-label="Zurück"></button><button type="button" class="wr-tap next" id="wr-next" aria-label="Weiter"></button>
    </div>`;
  },
  mount(arg) {
    clearTimeout(wrTimer);
    const last = wrSlides.length - 1;
    const goTo = (i) => { clearTimeout(wrTimer); wrIdx = Math.max(0, Math.min(last, i)); vibrate(5); render(false); };
    $('#wr-x').onclick = () => { clearTimeout(wrTimer); goBack(); };
    // Gedrückt halten = anhalten (wie bei Storys); kurz tippen = weiter/zurück
    const wr = $('.wr'); let held = 0;
    wr.addEventListener('pointerdown', () => { held = Date.now(); clearTimeout(wrTimer); wr.classList.add('paused'); });
    ['pointerup', 'pointercancel'].forEach((ev) => wr.addEventListener(ev, () => wr.classList.remove('paused')));
    const isHold = () => Date.now() - held > 350;
    $('#wr-prev').onclick = () => { if (isHold()) { arm(); return; } goTo(wrIdx - 1); };
    $('#wr-next').onclick = () => { if (isHold()) { arm(); return; } if (wrIdx < last) goTo(wrIdx + 1); };
    if ($('#wr-done')) $('#wr-done').onclick = (e) => { e.stopPropagation(); clearTimeout(wrTimer); goBack(); };
    if ($('#wr-det')) $('#wr-det').onclick = (e) => { e.stopPropagation(); clearTimeout(wrTimer); replaceTo('details/' + arg); };
    if (wrIdx === last) { $('#wr-prev').style.height = '40%'; $('#wr-next').style.display = 'none'; }
    const arm = () => { clearTimeout(wrTimer); if (wrIdx < last && motionOn()) wrTimer = setTimeout(() => { if (route().name === 'wrapped') goTo(wrIdx + 1); }, 6500); };
    arm();
    $$('#wr-slide [data-count]').forEach((el) => countUp(el, +el.dataset.count, 1100));
  }
};
/** Abschnitt in der Auswertung: Rückblicke für Woche, Monat, Jahr */
function wrapEntryHTML(year) {
  const lw = keyFor('w', addDays(todayStr(), -7)); const lm = addMonth(curMonth(), -1);
  const months = [];
  for (let i = 1; i <= 12; i++) {
    const m = `${year}-${pad(i)}`; if (m > curMonth()) break;
    const r = rangeOf('m' + m); if (!S.tx.some((t) => t.date >= r.from && t.date <= r.to)) continue;
    const st = stats(r.from, r.to); months.push({ m, res: st.income - st.net });
  }
  return `<section class="card glass pad-s"><h2 class="h2">Dein Rückblick</h2>
    <div class="wr-tiles">
      <button type="button" class="wr-tile g-orange" data-wrap="${lw}"><span>Letzte Woche</span><b>${esc(rangeOf(lw).label)}</b></button>
      <button type="button" class="wr-tile g-purple" data-wrap="m${lm}"><span>Letzter Monat</span><b>${MONTHS[+lm.slice(5) - 1]}</b></button>
      <button type="button" class="wr-tile g-green" data-wrap="y${year}"><span>Das Jahr</span><b>${year}</b></button>
    </div>
    ${months.length ? `<div class="hscroll no-swipe rc-strip">${months.reverse().map((x) => `<button type="button" class="rc-chip" data-wrap="m${x.m}"><span class="b">${MONTHS_S[+x.m.slice(5) - 1]}</span><span class="small ${x.res >= 0 ? 'pos' : 'neg'}">${money(x.res, { sign: x.res >= 0 ? '+' : '-' })}</span></button>`).join('')}</div>` : ''}
  </section>`;
}

/* ================= „Für wen?“: Profilbild antippen, dann die Artikel ================= */
/** Wie viele Stück? „0,89×3“ oder „3×0,89“ → 3 */
function lineQty(l) {
  const m = String(l.expr || '').replace(/\s/g, '').match(/^(?:(\d+)×[\d,.]+|[\d,.]+×(\d+))$/);
  const n = m ? +(m[1] || m[2]) : 1;
  return n >= 2 && n <= 99 ? n : 1;
}
/** Ein Tippen = ein Stück für diese Person, der Rest bleibt bei mir */
function paintLine(i, who) {
  const l = F.lines[i]; if (!l || !who || calcExpr(l.expr) <= 0) return;
  const q = lineQty(l); const k = who.toLowerCase();
  let sh = (l.shares || []).filter((x) => x.w > 0 && x.who).map((x) => ({ who: x.who, w: x.w }));
  let used = sh.reduce((s, x) => s + x.w, 0);
  if (used > q) { sh = []; used = 0; } // vorher geteilt (z. B. halbe-halbe) → neu verteilen
  const me = sh.find((x) => x.who.toLowerCase() === k);
  if (q === 1) sh = me && sh.length === 1 ? [] : [{ who, w: 1 }];
  else if (used < q) { if (me) me.w++; else sh.push({ who, w: 1 }); }
  else if (me) sh = sh.filter((x) => x !== me); // alles verteilt → nochmal tippen nimmt es wieder weg
  else { const big = sh.slice().sort((x, y) => y.w - x.w)[0]; big.w--; sh = sh.filter((x) => x.w > 0); sh.push({ who, w: 1 }); }
  used = sh.reduce((s, x) => s + x.w, 0);
  if (!sh.length) delete l.shares; else l.shares = used < q ? sh.concat([{ who: '', w: q - used }]) : sh;
  rebuildAutoBacks(); vibrate(8);
}
/** Lange drücken: der ganze Zettel für diese Person */
function paintAll(who) {
  const k = who.toLowerCase();
  const all = F.lines.every((l) => calcExpr(l.expr) <= 0 || ((l.shares || []).length === 1 && l.shares[0].who.toLowerCase() === k));
  F.lines.forEach((l) => { if (calcExpr(l.expr) > 0) { if (all) delete l.shares; else l.shares = [{ who, w: lineQty(l) }]; } });
  rebuildAutoBacks();
}
const unitsOf = (who) => { const k = who.toLowerCase(); return F.lines.reduce((s, l) => s + (l.shares || []).filter((x) => x.who && x.who.toLowerCase() === k).reduce((a, x) => a + x.w, 0), 0); };
function whoBadgesHTML(l) {
  const q = lineQty(l); const sh = (l.shares || []).filter((x) => x.w > 0);
  if (!sh.length || (sh.length === 1 && !sh[0].who)) return `${svg('people')}Ich`;
  return sh.map((x) => (x.who ? `<span class="wb">${avatarOf(x.who, 20)}${q > 1 ? '×' + x.w : esc(x.who)}</span>` : `<span class="wb me">Ich${q > 1 ? ' ×' + x.w : ''}</span>`)).join('');
}
function paintLineHTML(l, i) {
  const k = F.paint.toLowerCase(); const mine = (l.shares || []).some((x) => x.who && x.who.toLowerCase() === k);
  const has = (l.shares || []).some((x) => x.who);
  return `<button type="button" class="ln item paint${mine ? ' got' : ''}" data-paint="${i}" aria-label="${esc(l.name || 'Posten ' + (i + 1))} für ${esc(F.paint)}"><span class="nm">${esc(l.name || 'Posten ' + (i + 1))}</span><span class="dots"></span><span class="ln-amt">${hasOp(l.expr) ? `<small>${exprShow(l.expr)} =</small>` : ''}${eur(calcExpr(l.expr))}</span></button>${has ? `<div class="ln-who"><span class="who-chip on">${whoBadgesHTML(l)}</span></div>` : ''}`;
}
function forPool() {
  const names = S.people.map((p) => p.name);
  const add = (n) => { if (n && !names.some((m) => m.toLowerCase() === n.toLowerCase())) names.push(n); };
  F.lines.forEach((l) => (l.shares || []).forEach((x) => add(x.who)));
  if (F.paint) add(F.paint);
  nameSuggest(personPool(), '', []).forEach((n) => { if (names.length < 10) add(n); });
  return names;
}
function forRowHTML() {
  const act = F.paint ? F.paint.toLowerCase() : '';
  return `<div class="hscroll no-swipe for-avs${act ? ' painting' : ''}">${forPool().map((n) => {
    const u = unitsOf(n); const on = act === n.toLowerCase();
    return `<button type="button" class="for-av${on ? ' on' : ''}" data-for="${esc(n)}" aria-pressed="${on}" aria-label="${esc(n)}${u ? ', ' + u + ' zugeordnet' : ''}">${avatarOf(n, 42)}${u ? `<i class="for-n">${u}</i>` : ''}${on ? `<span class="for-name">${esc(n)}</span>` : ''}</button>`;
  }).join('')}<button type="button" class="for-av add" data-for-new aria-label="Andere Person"><span class="avatar">${svg('plus')}</span></button></div>`;
}
function refreshFor() {
  const r = $('#f-for'); if (!r) return;
  const old = $('.for-avs', r); const sl = old ? old.scrollLeft : 0;
  r.innerHTML = forRowHTML(); const nw = $('.for-avs', r); if (nw) nw.scrollLeft = sl;
  bindForRow();
}
function forTap(n) {
  if (F.lines.length === 1) { paintLine(0, n); F.paint = null; } // nur ein Posten → gleich zuordnen
  else F.paint = F.paint && F.paint.toLowerCase() === n.toLowerCase() ? null : n;
  vibrate(8); refreshArea();
}
function bindForRow() {
  const r = $('#f-for'); if (!r) return;
  $$('[data-for]', r).forEach((b) => {
    let tm = null; let long = false;
    b.onpointerdown = () => { long = false; clearTimeout(tm); tm = setTimeout(() => { long = true; paintAll(b.dataset.for); F.paint = null; vibrate(25); refreshArea(); }, 480); };
    const stop = () => clearTimeout(tm);
    b.onpointerup = stop; b.onpointerleave = stop; b.onpointercancel = stop;
    b.oncontextmenu = (e) => e.preventDefault();
    b.onclick = () => { if (long) { long = false; return; } forTap(b.dataset.for); };
  });
  const nb = $('[data-for-new]', r);
  if (nb) nb.onclick = () => openSheet(`<h2>Für wen?</h2><label class="field glass">${svg('people')}<span class="sr">Name</span><input id="fn-name" placeholder="Name" maxlength="30" autocomplete="off" enterkeyhint="done"></label><button type="button" class="btn" id="fn-ok">${svg('check')}Übernehmen</button>`, (el) => {
    const i = $('#fn-name', el); setTimeout(() => i.focus(), 80);
    const ok = () => { const n = i.value.trim(); if (!n) { i.focus(); return; } closeSheet(); ensurePeople([n]); save(); forTap(personByName(n) ? personByName(n).name : n); };
    $('#fn-ok', el).onclick = ok; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
  });
}

/* ================= Personen: was schuldet wer, was kam schon zurück ================= */
function personHistory(name) {
  const k = String(name || '').trim().toLowerCase(); const is = (n) => String(n || '').trim().toLowerCase() === k;
  const owed = [];
  // Bons und Kassenzettel
  S.tx.forEach((t) => (t.backs || []).forEach((b) => {
    if (!is(b.who)) return;
    const items = (t.lines || []).filter((l) => (l.shares || []).some((x) => is(x.who))).map((l) => l.name).filter(Boolean);
    owed.push({ date: t.date, ts: t.ts || 0, amount: b.c, what: items.length ? items.join(', ') : (t.title || t.payee || catById(t.cat).name), planId: b.planId, txId: t.id, cat: t.cat });
  }));
  // Von Hand eingetragen („Wer schuldet dir was?“)
  S.plans.filter((p) => p.kind === 'refund' && is(p.payee) && !p.fromId && !String(p.id).startsWith('mo'))
    .forEach((p) => owed.push({ date: p.created || (p.month || curMonth()) + '-01', ts: 0, amount: p.amount, what: p.title || 'Mitgebracht', planId: p.id, cat: p.cat }));
  // Aus dem alten Schulden-Tab
  const pp = S.people.find((x) => is(x.name));
  if (pp) S.debts.filter((d) => d.personId === pp.id && d.type !== 'pay').forEach((d) => owed.push({ date: d.date, ts: d.ts || 0, amount: d.amount, what: d.text || 'Mitgebracht', cat: 'c_lidl' }));
  const paid = S.tx.filter((t) => t.kind === 'refund' && is(t.payee)).map((t) => ({ date: t.date, ts: t.ts || 0, amount: t.amount, acct: acctOf(t), planId: t.planId, snap: t.planSnap, txId: t.id }));
  // Schon ganz bezahlte Einträge, die es sonst nirgends mehr gibt
  const known = new Set(owed.map((o) => o.planId).filter(Boolean));
  paid.forEach((t) => { if (t.planId && !known.has(t.planId) && !String(t.planId).startsWith('mo') && t.snap) { known.add(t.planId); owed.push({ date: t.date, ts: (t.ts || 1) - 1, amount: t.snap.amount, what: t.snap.title || 'Mitgebracht', cat: t.snap.cat }); } });
  const rows = owed.map((o) => Object.assign({ type: 'owe' }, o)).concat(paid.map((p) => Object.assign({ type: 'pay' }, p)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.ts - b.ts || (a.type === 'owe' ? -1 : 1));
  let run = 0; rows.forEach((r) => { run += r.type === 'owe' ? r.amount : -r.amount; r.run = run; });
  const open = S.plans.filter((p) => p.kind === 'refund' && is(p.payee)).reduce((s, p) => s + refundLeft(p), 0);
  return { rows: rows.reverse(), open, owed: owed.reduce((s, o) => s + o.amount, 0), paid: paid.reduce((s, p) => s + p.amount, 0), plans: S.plans.filter((p) => p.kind === 'refund' && is(p.payee) && refundLeft(p) > 0) };
}
VIEWS.pers = {
  nav: null,
  html(arg) {
    const name = decodeURIComponent(arg || ''); const h = personHistory(name); const p = personByName(name);
    return `<div class="page">
      <div class="topbar-row"><button type="button" class="icon-btn glass" id="back" aria-label="Zurück">${svg('back')}</button><span class="grow"></span>${eyeBtnHTML()}${p ? `<button type="button" class="icon-btn glass" id="pe-edit" aria-label="Person bearbeiten">${svg('edit')}</button>` : ''}</div>
      <section class="card glass pers-hero">
        ${avatarOf(name, 72)}
        <h1>${esc(name)}</h1>
        <span class="small">${h.open > 0 ? 'schuldet dir noch' : 'alles beglichen'}</span>
        <span class="pers-open${h.open > 0 ? ' pos' : ''}">${money(h.open, { force: true })}</span>
        <div class="stat3 inner two"><div><span class="small">Für ${esc(name)} ausgelegt</span><span class="b">${money(h.owed)}</span></div><div><span class="small">Zurückbekommen</span><span class="b pos">${money(h.paid)}</span></div></div>
      </section>
      <div class="two-btns">
        ${h.open > 0 ? `<button type="button" class="btn" id="pe-get">${svg('check')}Geld bekommen</button>` : ''}
        <button type="button" class="btn ghost" id="pe-add">${svg('plus')}Mitgebracht</button>
      </div>
      <section class="card glass pad-s"><h2 class="h2">Verlauf</h2>
        ${h.rows.length ? h.rows.map((r, i) => r.type === 'owe'
    ? `<button type="button" class="row pers-row2" ${r.txId ? `data-ptx="${r.txId}"` : ''} style="--i:${i}">${catIcon(catById(r.cat || 'c_lidl'), 38)}<span class="grow"><span class="r-title ell">${esc(r.what)}</span><span class="r-sub">${dateLabel(r.date)} · ausgelegt</span></span><span class="pers-amt"><b>${money(r.amount, { sign: '+' })}</b><span class="small">Stand ${money(r.run, { force: true })}</span></span></button>`
    : `<button type="button" class="row pers-row2" ${r.txId ? `data-ptx="${r.txId}"` : ''} style="--i:${i}"><span class="cat-ic" style="--c:var(--pos);width:38px;height:38px">${svg('coins')}</span><span class="grow"><span class="r-title">Bekommen</span><span class="r-sub">${dateLabel(r.date)} · ${r.acct === 'bar' ? 'bar' : 'aufs Konto'}</span></span><span class="pers-amt"><b class="pos">${money(r.amount, { sign: '-' })}</b><span class="small">Stand ${money(r.run, { force: true })}</span></span></button>`).join('')
    : emptyHTML('people', 'Noch nichts mit ' + esc(name) + '.')}
      </section>
    </div>`;
  },
  mount(arg) {
    const name = decodeURIComponent(arg || ''); const p = personByName(name);
    $('#back').onclick = () => goBack();
    if ($('#pe-edit')) $('#pe-edit').onclick = () => personEditSheet(p.id);
    if ($('#pe-get')) $('#pe-get').onclick = () => receiveSheet(name, personHistory(name).plans);
    $('#pe-add').onclick = () => debtSheet(name);
    $$('[data-ptx]').forEach((b) => b.onclick = () => go('neu/e' + b.dataset.ptx));
  }
};

/* ================= Budget aus Einnahmen: x % der Einnahmen minus die festen Budgets = frei für den Rest ================= */
function budgetCalc(cfg = S.settings.budgetCalc) {
  if (!cfg) return null;
  const m = curMonth(); const bm = cfg.base === 'prev' ? addMonth(m, -1) : m;
  const br = rangeOf('m' + bm); const inc = stats(br.from, br.to).income;
  const allowed = Math.round(inc * cfg.pct / 100);
  const bcats = catsOf('out').filter((c) => c.budget > 0);
  const budgets = bcats.reduce((s, c) => s + budgetFor(c), 0);
  const free = allowed - budgets;
  const cr = rangeOf('m' + m); const cs = stats(cr.from, cr.to);
  const ids = new Set(bcats.map((c) => c.id));
  const spent = cs.outList.filter((x) => !ids.has(x.cat.id)).reduce((s, x) => s + Math.max(0, x.net), 0);
  return { inc, allowed, budgets, free, spent, left: free - spent, bm, pct: cfg.pct, base: cfg.base, n: bcats.length };
}
function budgetCalcHTML() {
  const b = budgetCalc();
  if (!b) return `<button type="button" class="row bc-card bc-cta" id="bc-card">${catIcon({ color: '#1E7D4E', icon: 'piggy' }, 40)}<span class="grow"><span class="r-title">Budget aus Einnahmen berechnen</span><span class="r-sub">Ein Teil deiner Einnahmen minus deine Budgets = frei für alles andere</span></span>${svg('next')}</button>`;
  const p = b.free > 0 ? clamp(Math.round(b.spent / b.free * 100), 0, 100) : 100; const over = b.left < 0;
  return `<button type="button" class="bc-card" id="bc-card" aria-label="Budget aus Einnahmen ändern">
    <span class="between"><span class="r-title">Frei für alles andere</span><b class="bc-free ${b.free < 0 ? 'neg' : ''}">${money(b.free, { force: true })}</b></span>
    <span class="bc-calc small">${b.pct} % von ${money(b.inc)} (${b.base === 'prev' ? 'Einnahmen ' + MONTHS[+b.bm.slice(5) - 1] : 'Einnahmen diesen Monat'}) = ${money(b.allowed)}${b.n ? ` − ${money(b.budgets)} Budgets` : ''}</span>
    <span class="bar"><i style="width:${p}%;background:${over ? 'var(--neg)' : 'var(--accent)'}"></i></span>
    <span class="r-sub ${over ? 'neg' : ''}">${money(b.spent)} ohne Budget ausgegeben · ${over ? money(-b.left) + ' drüber' : 'noch ' + money(b.left) + ' frei'}</span>
  </button>`;
}
function budgetCalcSheet() {
  const cur = S.settings.budgetCalc; const d = { pct: cur ? cur.pct : 70, base: cur ? cur.base : 'cur' };
  openSheet('<div id="bc-body"></div>', (el) => {
    const draw = () => {
      const b = budgetCalc(d);
      $('#bc-body', el).innerHTML = `
        <div class="cs-head">${catIcon({ color: '#1E7D4E', icon: 'piggy' }, 52)}<div class="grow"><h2>Budget aus Einnahmen</h2><span class="small">Wie viel von dem, was reinkommt, darf raus?</span></div></div>
        <div class="label">Einnahmen von</div>
        ${segHTML([['cur', 'Diesem Monat'], ['prev', 'Letztem Monat']], d.base, 'data-bcb', 'aria-label="Welche Einnahmen"')}
        <div class="label">Davon ausgeben</div>
        <div class="bc-pct"><input type="range" id="bc-pct" min="0" max="100" step="5" value="${d.pct}" aria-label="Prozent der Einnahmen"><b id="bc-pv">${d.pct} %</b></div>
        <div class="bc-sum card glass pad-s" id="bc-sum">${bcSumHTML(b)}</div>
        <button type="button" class="btn" id="bc-save">${svg('check')}Übernehmen</button>
        ${cur ? `<button type="button" class="btn ghost" id="bc-off">${svg('close')}Nicht mehr berechnen</button>` : ''}`;
      $$('[data-bcb]', el).forEach((x) => x.onclick = () => { segMove(x); d.base = x.dataset.bcb; setTimeout(draw, 140); });
      const r = $('#bc-pct', el);
      r.oninput = () => { d.pct = +r.value; $('#bc-pv', el).textContent = d.pct + ' %'; $('#bc-sum', el).innerHTML = bcSumHTML(budgetCalc(d)); };
      $('#bc-save', el).onclick = () => { closeSheet(); commit('Budget aus Einnahmen gespeichert', () => { S.settings.budgetCalc = { pct: d.pct, base: d.base }; }); };
      if ($('#bc-off', el)) $('#bc-off', el).onclick = () => { closeSheet(); commit('Ausgeschaltet', () => { delete S.settings.budgetCalc; }); };
    };
    draw();
  });
}
function bcSumHTML(b) {
  return `<div class="bc-line"><span>Einnahmen</span><b>${money(b.inc, { force: true })}</b></div>
    <div class="bc-line"><span>× ${b.pct} %</span><b>${money(b.allowed, { force: true })}</b></div>
    <div class="bc-line"><span>− deine Budgets${b.n ? ' (' + b.n + ')' : ''}</span><b>${money(b.budgets, { force: true })}</b></div>
    <div class="bc-line bc-res"><span>= frei für alles andere</span><b class="${b.free < 0 ? 'neg' : 'pos'}">${money(b.free, { force: true })}</b></div>`;
}
