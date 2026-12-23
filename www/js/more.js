/* Geld – Willkommen, Monatsrückblick, Export als Tabelle, Widget, Datenschutz */
'use strict';

/* ================= Willkommen (erster Start) ================= */
let wStep = 0;
const wDraft = { online: '', bar: '', lock: false, privacy: false };
VIEWS.willkommen = {
  nav: null,
  init() { wStep = 0; },
  html() {
    const dots = `<div class="wl-dots" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${i === wStep ? 'on' : ''}"></i>`).join('')}</div>`;
    let body;
    if (wStep === 0) {
      body = `<div class="wl-hero"><span class="wl-logo">${svg('wallet')}</span>
        <h1>Willkommen bei Geld</h1>
        <p>Konto, Bargeld und was andere dir schulden – an einem Ort. Alles bleibt nur auf deinem Handy.</p></div>
        <div class="wl-points">
          <div>${svg('receipt')}<span>Bons einlesen und Posten aufteilen</span></div>
          <div>${svg('chart')}<span>Sehen, wofür dein Geld draufgeht</span></div>
          <div>${svg('eyeOff')}<span>Beträge verstecken, wenn andere mitschauen</span></div>
        </div>
        <button type="button" class="btn" id="wl-next">${svg('next')}Los geht's</button>
        <button type="button" class="btn ghost" id="wl-demo">${svg('sparkle')}Erst mal die Demo ansehen</button>`;
    } else if (wStep === 1) {
      body = `<div class="wl-hero"><span class="wl-logo">${svg('bank')}</span><h1>Wie viel hast du gerade?</h1>
        <p>Danach rechnet die App selbst weiter. Du kannst das jederzeit ändern.</p></div>
        <label class="field glass amt-field">${svg('bank')}<span class="sr">Konto</span><input id="wl-online" inputmode="decimal" placeholder="Auf dem Konto" value="${esc(wDraft.online)}" autocomplete="off"><span class="unit">€</span></label>
        <label class="field glass amt-field">${svg('banknote')}<span class="sr">Bargeld</span><input id="wl-bar" inputmode="decimal" placeholder="Bargeld im Portemonnaie" value="${esc(wDraft.bar)}" autocomplete="off"><span class="unit">€</span></label>
        <button type="button" class="btn" id="wl-next">${svg('next')}Weiter</button>
        <button type="button" class="link wl-skip" id="wl-skip">Später</button>`;
    } else {
      const tog = (id, on, icon, label, sub) => `<button type="button" class="toggle-row glass" id="${id}" aria-pressed="${!!on}">${svg(icon)}<span class="grow">${label}<span class="small block">${sub}</span></span><span class="switch"></span></button>`;
      body = `<div class="wl-hero"><span class="wl-logo">${svg('lock')}</span><h1>Wer darf mitschauen?</h1>
        <p>Beides kannst du später in den Einstellungen ändern.</p></div>
        ${isNative() ? tog('wl-lock', wDraft.lock, 'finger', 'App-Sperre mit Fingerabdruck', 'Beim Öffnen nach dem Fingerabdruck fragen') : ''}
        ${tog('wl-priv', wDraft.privacy, 'eyeOff', 'In der Schule verstecken', 'Mo–Fr vormittags Beträge automatisch verstecken')}
        <button type="button" class="btn" id="wl-done">${svg('check')}Fertig</button>`;
    }
    return `<div class="page wl-page">${dots}<div class="wl-body" style="--i:0">${body}</div></div>`;
  },
  mount() {
    const keep = () => { if ($('#wl-online')) wDraft.online = $('#wl-online').value; if ($('#wl-bar')) wDraft.bar = $('#wl-bar').value; };
    const step = (n) => { keep(); wStep = n; navDir = 'fwd'; render(true); window.scrollTo(0, 0); };
    if ($('#wl-next')) $('#wl-next').onclick = () => step(wStep + 1);
    if ($('#wl-skip')) $('#wl-skip').onclick = () => { wDraft.online = ''; wDraft.bar = ''; step(2); };
    if ($('#wl-demo')) $('#wl-demo').onclick = () => startDemo();
    if ($('#wl-lock')) $('#wl-lock').onclick = async () => {
      if (!wDraft.lock && !(await bioAuth('App-Sperre einschalten'))) return;
      wDraft.lock = !wDraft.lock; render(false);
    };
    if ($('#wl-priv')) $('#wl-priv').onclick = () => { wDraft.privacy = !wDraft.privacy; render(false); };
    if ($('#wl-done')) $('#wl-done').onclick = (e) => {
      const r = e.currentTarget.getBoundingClientRect(); burst(r.left + r.width / 2, r.top);
      vibrate(20);
      const on = parseEur(wDraft.online); const bar = parseEur(wDraft.bar);
      if (wDraft.online.trim()) setBalanceAnchor(on);
      if (wDraft.bar.trim()) setCashAnchor(bar);
      S.settings.lock = wDraft.lock; S.settings.privacy = wDraft.privacy;
      S.settings.welcome = false; S.settings.seenVersion = APP_VERSION;
      save();
      stack = [homeTab()]; navDir = 'fade'; render(true);
      toast('Alles bereit – tipp unten auf ＋ für deine erste Buchung');
    };
    // Enter im Feld = weiter
    $$('.wl-page input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); step(wStep + 1); } }));
  }
};
/** Demo mit Beispieldaten (nur auf Wunsch) */
function startDemo() {
  const s = defaults(); seedDemo(s); s.settings.welcome = false; s.settings.seenVersion = APP_VERSION;
  S = s; save();
  stack = [homeTab()]; navDir = 'fade'; render(true);
}

/* ================= Datei speichern (Backup, Tabelle) ================= */
async function saveTextFile(name, text, mime, title) {
  if (isNative() && plugin('Filesystem') && plugin('Share')) {
    try {
      const res = await plugin('Filesystem').writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await plugin('Share').share({ title, files: [res.uri], dialogTitle: title + ' speichern unter …' });
      return true;
    } catch (e) { if (/cancel/i.test(String(e && e.message))) return false; }
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  } catch (e) { /* im Artefakt gesperrt */ }
  openSheet(`<h2>${esc(title)}</h2><p class="muted" style="margin:0">Falls kein Download gestartet ist: Text kopieren und in eine Datei einfügen.</p>
    <textarea id="sf-text" readonly>${esc(text)}</textarea><button type="button" class="btn" id="sf-copy">${svg('copy')}Text kopieren</button>`,
  (el) => { $('#sf-copy', el).onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Kopiert'); } catch (e) { $('#sf-text', el).select(); toast('Markiert – jetzt kopieren'); } }; });
  return true;
}
/** Alle Buchungen als Tabelle (CSV für Excel / Google Sheets, deutsches Format) */
async function exportCSV() {
  const q = (v) => { const s = String(v == null ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const num = (c) => (c / 100).toFixed(2).replace('.', ',');
  const kindName = { out: 'Ausgabe', in: 'Einnahme', refund: 'Rückzahlung', transfer: 'Umbuchung' };
  const head = ['Datum', 'Art', 'Kategorie', 'Bezeichnung', 'An / Von', 'Konto', 'Betrag (€)', 'Zählt für Monat', 'Posten'];
  const rows = S.tx.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0)).map((t) => {
    const sign = t.kind === 'out' ? -1 : t.kind === 'transfer' ? 0 : 1;
    const acct = t.kind === 'transfer' ? `${ACCT_NAME[acctOf(t)]} → ${ACCT_NAME[t.to || 'bar']}` : ACCT_NAME[acctOf(t)];
    const lines = (t.lines || []).map((l) => `${l.name || 'Posten'} ${num(l.c)}`).join(' | ');
    return [t.date.split('-').reverse().join('.'), kindName[t.kind] || t.kind, t.cat ? catById(t.cat).name : '', t.title || '', t.payee || '', acct, num(sign ? sign * t.amount : t.amount), t.month ? MONTHS[+t.month.slice(5) - 1] + ' ' + t.month.slice(0, 4) : '', lines].map(q).join(';');
  });
  const text = '﻿' + [head.join(';')].concat(rows).join('\r\n');
  if (await saveTextFile(`geld-buchungen-${todayStr()}.csv`, text, 'text/csv', 'Buchungen als Tabelle')) toast(`${rows.length} Buchungen exportiert`);
}

/* ================= Widgets auf dem Startbildschirm (Android) ================= */
const widgetPlug = () => (isNative() ? plugin('GeldWidget') || (window.Capacitor && window.Capacitor.registerPlugin ? window.Capacitor.registerPlugin('GeldWidget') : null) : null);
let widgetTimer = 0;
function syncWidget() { if (!isNative()) return; clearTimeout(widgetTimer); widgetTimer = setTimeout(pushWidget, 700); }
/** Kategorie-Symbol als kleines Bild (einmal gezeichnet, dann gemerkt) – die Widgets können kein SVG */
const wIcons = new Map();
function widgetIcon(c) {
  const key = c.photo ? c.photo : 'i:' + c.icon;
  if (wIcons.has(key)) return wIcons.get(key);
  const job = new Promise((res) => {
    const img = new Image(); const n = 72;
    img.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = n; cv.height = n; const x = cv.getContext('2d');
        const sc = c.photo ? Math.max(n / img.naturalWidth, n / img.naturalHeight) : 1; const w = c.photo ? img.naturalWidth * sc : n; const h = c.photo ? img.naturalHeight * sc : n;
        if (c.photo) { x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); }
        x.drawImage(img, (n - w) / 2, (n - h) / 2, w, h);
        res(cv.toDataURL(c.photo ? 'image/jpeg' : 'image/png', 0.86).split(',')[1]);
      } catch (e) { res(''); }
    };
    img.onerror = () => res('');
    img.src = c.photo || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[c.icon] || I.tag}</svg>`);
  });
  wIcons.set(key, job);
  return job;
}
const hexColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#1E7D4E');
/** Alles, was die Widgets zeigen. „heute fällig“, neuer Monat usw. rechnen sie selbst, auch wenn die App zu ist. */
async function widgetData() {
  const need = new Map();
  const ic = (c) => { const k = c.id || c.name; need.set(k, c); return { ic: k, c: hexColor(c.color), ph: !!c.photo }; };
  const cm = curMonth(); const months = [];
  for (let i = -5; i <= 0; i++) { const k = addMonth(cm, i); const r = rangeOf('m' + k); const st = stats(r.from, r.to); months.push({ k, i: st.income, o: st.net }); }
  const cur = rangeOf('m' + cm); const cs = stats(cur.from, cur.to);
  const recent = S.tx.filter((t) => t.kind !== 'transfer').sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0)).slice(0, 8).map((t) => {
    const c = catById(t.cat); return Object.assign({ t: t.title || t.payee || c.name, a: t.kind === 'out' ? -t.amount : t.amount }, ic(c));
  });
  const pl = S.plans.filter((p) => p.kind !== 'refund' && planLeft(p) > 0).sort(planOrder);
  const plans = pl.slice(0, 10).map((p) => { const c = catById(p.cat); return Object.assign({ t: p.title || p.payee || c.name, a: p.kind === 'out' ? -planLeft(p) : planLeft(p), d: p.date || '', auto: !!p.auto }, ic(c)); });
  const groups = openByPerson();
  const people = groups.slice(0, 10).map((g) => ({ n: g.name, ini: initialsOf(g.name), c: avatarColor(g.name), a: g.left }));
  const budgets = catsOf('out').filter((c) => c.budget > 0).map((c) => Object.assign({ t: c.name, u: Math.max(0, ((cs.outList.find((x) => x.cat.id === c.id) || {}).net) || 0), b: budgetFor(c), bn: budgetFor(c, addMonth(cm, 1)) }, ic(c))).sort((a, b) => b.u / Math.max(1, b.b) - a.u / Math.max(1, a.b));
  const goals = S.goals.map((g) => Object.assign({ t: g.name, s: g.saved || 0, g: g.target || 0 }, ic(g)));
  const bc = budgetCalc();
  const calc = bc && bc.free > 0 ? Object.assign({ left: bc.left, free: bc.free }, ic({ id: '_calc', icon: 'piggy', color: '#1E7D4E' })) : null;
  const icons = {};
  await Promise.all([...need].map(async ([k, c]) => { const v = await widgetIcon(c); if (v) icons[k] = v; }));
  const bal = balance();
  return {
    v: 2, set: bal !== null, bal: bal || 0, online: balanceOf('online') || 0, bar: balanceOf('bar') || 0, mk: cm, months, recent,
    plans, plansN: pl.length, people, peopleN: groups.length, owed: groups.reduce((s, g) => s + g.left, 0), budgets, goals, calc, icons,
    privacy: !!S.settings.privacy, limit: S.settings.privacyLimit || 0, hideWin: S.settings.hideWin || {}, theme: S.settings.theme || 'auto'
  };
}
async function pushWidget() {
  const P = widgetPlug(); if (!P || !P.update) return;
  try { await P.update({ data: JSON.stringify(await widgetData()) }); } catch (e) { /* Widget bekommt die Daten beim nächsten Speichern */ }
}
const WIDGETS = [
  ['konto', 'Kontostand', 'Konto, Bar, dein Monat und die letzten Buchungen'],
  ['monat', 'Ausgaben im Monat', 'Im Vergleich zu den letzten Monaten'],
  ['plan', 'Als Nächstes', 'Was bald bezahlt wird oder reinkommt'],
  ['offen', 'Bekomme ich noch', 'Wer dir noch wie viel gibt'],
  ['budget', 'Budget und Sparziele', 'Was noch frei ist'],
  ['neu', 'Schnell eintragen', 'Vier Knöpfe: Ausgabe, Einnahme, Lidl, Bekommen']
];
/** Alle Widgets mit den eigenen Zahlen ansehen; Antippen legt sie auf den Startbildschirm */
async function widgetSheet() {
  const P = widgetPlug();
  if (!P || !P.previews) { toast('Widgets gibt es nur in der App'); return; }
  await pushWidget();
  let pic = {}; try { pic = await P.previews(); } catch (e) { /* dann eben ohne Bild */ }
  openSheet(`<h2>Widgets</h2><p class="muted" style="margin:0">Antippen, dann fragt dein Handy, ob es auf den Startbildschirm soll.</p>
    <div class="wg-list">${WIDGETS.map(([k, n, t]) => `<button type="button" class="wg" data-wg="${k}">${pic[k] ? `<img src="${pic[k]}" alt="">` : ''}<span class="between"><span class="grow"><span class="r-title">${n}</span><span class="r-sub">${t}</span></span><span class="wg-plus">${svg('plus')}</span></span></button>`).join('')}</div>`, (el) => {
    $$('[data-wg]', el).forEach((b) => b.onclick = async () => {
      let ok = false; try { ok = (await P.pin({ kind: b.dataset.wg })).ok; } catch (e) { /* geht hier nicht */ }
      if (!ok) toast('Lange auf den Startbildschirm drücken, dann Widgets → Geld');
    });
  });
}
/** Hintergrundbild für das Glas im Widget wählen (das eigene Hintergrundbild vom Handy) */
function pickWidgetWallpaper() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const url = URL.createObjectURL(f); const img = new Image();
    img.onload = () => {
      const max = 1440; const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const P = widgetPlug();
      if (!P || !P.setGlass) { toast('Das Widget gibt es nur in der App'); return; }
      P.setGlass({ data: cv.toDataURL('image/jpeg', 0.88) }).then(() => { S.settings.widgetGlass = true; save(); render(false); toast('Glas-Hintergrund gesetzt'); }).catch(() => toast('Bild konnte nicht gespeichert werden'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Bild konnte nicht geladen werden'); };
    img.src = url;
  };
  inp.click();
}
function clearWidgetWallpaper() {
  const P = widgetPlug(); if (P && P.setGlass) P.setGlass({ data: '' }).catch(() => {});
  S.settings.widgetGlass = false; save(); render(false); toast('Glas-Hintergrund entfernt');
}

/* ================= Datenschutz ================= */
VIEWS.datenschutz = {
  nav: null,
  html() {
    return `<div class="page">
      <div class="topbar-row"><button type="button" class="icon-btn glass" id="back" aria-label="Zurück">${svg('back')}</button><h1 class="center">Datenschutz</h1><span class="spacer"></span></div>
      <section class="card glass pad legal">
        <h2>Deine Daten bleiben bei dir</h2>
        <p>Geld speichert alles nur auf diesem Gerät: Buchungen, Kategorien, Personen, Einstellungen. Es gibt kein Konto, keinen Server und keine Werbung. Die App sendet nichts ins Internet.</p>
        <h3>Bons</h3>
        <p>Bons werden mit der Texterkennung von Google direkt auf dem Handy gelesen (ML Kit, ohne Internet). Das Bild wird danach nicht gespeichert, nur die erkannten Posten.</p>
        <h3>Fingerabdruck</h3>
        <p>Die App bekommt deinen Fingerabdruck nie zu sehen. Android meldet nur „passt“ oder „passt nicht“.</p>
        <h3>Mitteilungen und Widget</h3>
        <p>Erinnerungen werden auf dem Handy geplant. Die Widgets zeigen deine Zahlen auf dem Startbildschirm und verstecken sie zu deinen eingestellten Zeiten. Ein gewähltes Hintergrundbild bleibt nur in der App.</p>
        <h3>Hintergrundbild vom Startbildschirm</h3>
        <p>Android gibt dein Hintergrundbild nur an Apps mit „Zugriff auf alle Dateien“ heraus. Geld fragt danach nur, wenn du „Vom Startbildschirm“ antippst, liest damit ausschließlich das Hintergrundbild und kopiert es in die App. Du kannst die Erlaubnis danach wieder ausschalten.</p>
        <h3>Gutscheine</h3>
        <p>Fotos von Gutscheinen bleiben im Speicher der App auf diesem Gerät. Im Backup sind sie mit drin.</p>
        <h3>Backup</h3>
        <p>Backups und Tabellen erstellst nur du selbst. Wohin sie gehen, entscheidest du beim Speichern.</p>
        <h3>Löschen</h3>
        <p>Einstellungen → Daten & Backup → „Alle Daten löschen“ entfernt alles. Beim Deinstallieren der App wird ebenfalls alles gelöscht.</p>
      </section>
    </div>`;
  },
  mount() { $('#back').onclick = () => goBack(); }
};

/* ================= Kontostand: was wird eingerechnet? ================= */
function availSheet() {
  openSheet('<div id="av-body"></div>', (el) => {
    const draw = () => {
      const st = S.settings; const info = availInfo(); const a = availCfg();
      const tog = (id, on, icon, label, sub) => `<button type="button" class="toggle-row" id="${id}" aria-pressed="${!!on}">${svg(icon)}<span class="grow">${label}${sub ? `<span class="small block">${sub}</span>` : ''}</span><span class="switch"></span></button>`;
      const row = (label, v, sign, cls, off) => `<div class="bil-row${off ? ' off' : ''}"><span>${label}</span><span class="b ${cls}">${money(v, { sign, force: true })}</span></div>`;
      $('#av-body', el).innerHTML = `<h2>Kontostand auf der Startseite</h2>
        ${tog('av-on', st.availOn, 'bank', 'Verfügbares Geld zeigen', 'Unter dem Kontostand steht, was wirklich frei ist')}
        ${st.availOn && info ? `<div class="label">Eingerechnet wird</div>
        ${tog('av-out', a.out, 'arrowOut', 'Geplante Ausgaben abziehen', info.planOut ? eur(info.planOut) + ' verplant' : 'gerade nichts geplant')}
        ${a.out || a.in ? `<div class="chips av-until">${[['month', 'Bis Monatsende'], ['30', 'Nächste 30 Tage'], ['all', 'Alles Geplante']].map(([v, l]) => `<button type="button" class="chip${a.until === v ? ' on' : ''}" data-avu="${v}">${l}</button>`).join('')}</div>` : ''}
        ${tog('av-goals', a.goals, 'flag', 'Sparziele abziehen', info.goals ? eur(info.goals) + ' gespart' : 'noch nichts gespart')}
        ${tog('av-in', a.in, 'arrowIn', 'Geplante Einnahmen dazuzählen', info.planIn ? eur(info.planIn) + ' kommen noch' : 'gerade nichts geplant')}
        ${tog('av-ref', a.ref, 'undo', 'Geld, das du zurückbekommst, dazuzählen', info.refunds ? eur(info.refunds) + ' offen' : 'gerade nichts offen')}
        <section class="card glass pad-s bil-calc av-calc">
          ${row('Kontostand', info.bal, '', '', false)}
          ${a.out && info.planOut ? row('Geplante Ausgaben', info.planOut, '-', 'neg') : ''}
          ${a.goals && info.goals ? row('Sparziele', info.goals, '-', 'neg') : ''}
          ${a.in && info.planIn ? row('Geplante Einnahmen', info.planIn, '+', 'pos') : ''}
          ${a.ref && info.refunds ? row('Bekommst du zurück', info.refunds, '+', 'pos') : ''}
          <div class="bil-row total"><span>Verfügbar</span><span class="b ${info.avail < 0 ? 'neg' : ''}">${money(info.avail, { force: true })}</span></div>
        </section>` : ''}
        <button type="button" class="btn" id="av-ok">${svg('check')}Fertig</button>`;
      const setA = (k, v) => { S.settings.avail = Object.assign(availCfg(), { [k]: v }); save(); vibrate(6); render(false); draw(); };
      $('#av-on', el).onclick = () => { S.settings.availOn = !S.settings.availOn; save(); vibrate(8); render(false); draw(); };
      [['av-out', 'out'], ['av-goals', 'goals'], ['av-in', 'in'], ['av-ref', 'ref']].forEach(([id, k]) => { if ($('#' + id, el)) $('#' + id, el).onclick = () => setA(k, !availCfg()[k]); });
      $$('[data-avu]', el).forEach((b) => b.onclick = () => setA('until', b.dataset.avu));
      $('#av-ok', el).onclick = () => { closeSheet(); render(false); };
    };
    draw();
  });
}
