/* Geld – Gutscheine: Restwert zählt zum Kontostand, mit Foto und wo er liegt */
'use strict';

/* ---------- Fotospeicher (IndexedDB – Fotos sind zu groß für den normalen Speicher) ---------- */
const PDB = { p: null, mem: {} };
function pdb() {
  if (PDB.p) return PDB.p;
  PDB.p = new Promise((res) => {
    try {
      const rq = indexedDB.open('geld-fotos', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('p');
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return PDB.p;
}
function pdbReq(mode, fn) {
  return pdb().then((db) => new Promise((res) => {
    if (!db) { res(null); return; }
    try { const tx = db.transaction('p', mode); const rq = fn(tx.objectStore('p')); tx.oncomplete = () => res(rq ? rq.result : true); tx.onerror = () => res(null); } catch (e) { res(null); }
  }));
}
async function photoGet(k) {
  if (k in PDB.mem) return PDB.mem[k];
  const v = await pdbReq('readonly', (s) => s.get(k));
  PDB.mem[k] = v || null; return PDB.mem[k];
}
function photoPut(k, v) { PDB.mem[k] = v; return pdbReq('readwrite', (s) => s.put(v, k)); }
function photoDel(k) { delete PDB.mem[k]; return pdbReq('readwrite', (s) => s.delete(k)); }
/** Fotos von gelöschten Gutscheinen wegräumen (erst beim nächsten Start – Rückgängig soll noch gehen) */
async function photoCleanup() {
  const keys = await pdbReq('readonly', (s) => s.getAllKeys()); if (!keys) return;
  const keep = new Set((S.vouchers || []).filter((v) => v.photo).map((v) => 'gs:' + v.id));
  keys.forEach((k) => { if (String(k).indexOf('gs:') === 0 && !keep.has(k)) photoDel(k); });
}
setTimeout(photoCleanup, 20000);

/** Bild wählen oder fotografieren → verkleinertes JPEG (data-URL) */
function pickImage(capture, max = 1400, q = 0.84) {
  return new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    if (capture) inp.setAttribute('capture', 'environment');
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) { resolve(null); return; }
      const url = URL.createObjectURL(f); const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', q));
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('Bild konnte nicht geladen werden'); resolve(null); };
      img.src = url;
    };
    inp.click();
  });
}
/** Foto groß ansehen */
function photoViewer(src) {
  const o = document.createElement('div'); o.className = 'pv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Foto');
  o.innerHTML = `<img src="${src}" alt="Foto vom Gutschein"><button type="button" class="icon-btn glass pv-x" aria-label="Schließen">${svg('close')}</button>`;
  o.onclick = () => { o.classList.add('out'); setTimeout(() => o.remove(), 200); };
  document.body.appendChild(o);
}
/** Fotos in <img data-gvimg> nachladen */
function gvLoadImgs(root = document) {
  $$('[data-gvimg]', root).forEach((im) => photoGet('gs:' + im.dataset.gvimg).then((d) => { if (d) { im.src = d; im.classList.add('on'); } }));
}

/* ---------- Bausteine ---------- */
function gvUntil(v) {
  if (!v.until) return '';
  const d = daysBetween(todayStr(), v.until);
  if (d < 0) return `<span class="gv-exp bad">${svg('hourglass')}abgelaufen</span>`;
  if (d <= 30) return `<span class="gv-exp warn">${svg('hourglass')}noch ${d === 0 ? 'heute' : d === 1 ? '1 Tag' : d + ' Tage'}</span>`;
  return `<span class="gv-exp">${svg('hourglass')}bis ${shortDate(v.until)}</span>`;
}
function gvThumb(v, size) {
  return `<span class="gv-th" style="--s:${size}px">${svg('gift')}${v.photo ? `<img data-gvimg="${v.id}" alt="">` : ''}</span>`;
}
function gvRowHTML(v, i) {
  const left = gsLeft(v); const p = v.value > 0 ? clamp(Math.round(left / v.value * 100), 0, 100) : 0;
  return `<button type="button" class="card glass gv-card" data-gv="${v.id}" style="--i:${i}">
    ${gvThumb(v, 64)}
    <span class="grow">
      <span class="between"><span class="r-title ell">${esc(v.shop)}</span><b class="gv-left">${money(Math.max(0, left), { force: true })}</b></span>
      ${left < v.value ? `<span class="bar"><i style="width:${p}%;background:var(--accent)"></i></span>` : ''}
      <span class="r-sub gv-sub">${v.where ? `<span class="gv-where">${svg('pin')}<span class="ell">${esc(v.where)}</span></span>` : ''}${gvUntil(v)}${left < v.value ? `<span>von ${money(v.value, { force: true })}</span>` : ''}</span>
    </span></button>`;
}

/* ---------- Übersicht ---------- */
VIEWS.gutscheine = {
  nav: null,
  html() {
    const vs = S.vouchers.slice().sort((a, b) => (a.until || '9999').localeCompare(b.until || '9999') || (b.created || 0) - (a.created || 0));
    const act = vs.filter((v) => gsLeft(v) > 0); const done = vs.filter((v) => gsLeft(v) <= 0);
    return `<div class="page">
      <div class="topbar-row"><button type="button" class="icon-btn glass" id="back" aria-label="Zurück">${svg('back')}</button><h1 class="center">Gutscheine</h1><button type="button" class="icon-btn glass" id="gv-add" aria-label="Gutschein hinzufügen">${svg('plus')}</button></div>
      <section class="card glass pad gv-sum">
        <span class="small">Noch auf ${act.length === 1 ? 'einem Gutschein' : act.length + ' Gutscheinen'}</span>
        <span class="gv-total">${money(gsTotal(), { force: true })}</span>
        <button type="button" class="toggle-row" id="gv-inbal" aria-pressed="${gsOn()}">${svg('bank')}<span class="grow">Zum Kontostand dazuzählen<span class="small block">${gsOn() ? 'Steckt im großen Betrag auf der Startseite' : 'Wird nur hier gezählt'}</span></span><span class="switch"></span></button>
      </section>
      ${act.length ? `<div class="stack">${act.map(gvRowHTML).join('')}</div>`
    : `<section class="card glass">${emptyHTML('gift', 'Noch keine Gutscheine.<br>Mit Foto und wo er liegt – dann findest du ihn wieder.', '<button type="button" class="btn small-btn" id="gv-add2">Gutschein hinzufügen</button>')}</section>`}
      ${done.length ? `<details class="card glass pad-s gv-done"><summary class="h2">Aufgebraucht <span class="small">${done.length}</span></summary><div class="stack">${done.map(gvRowHTML).join('')}</div></details>` : ''}
    </div>`;
  },
  mount() {
    $('#back').onclick = () => goBack();
    $('#gv-add').onclick = () => gvSheet(); if ($('#gv-add2')) $('#gv-add2').onclick = () => gvSheet();
    $('#gv-inbal').onclick = () => { S.settings.gsInBal = !gsOn(); save(); vibrate(8); render(false); };
    $$('[data-gv]').forEach((b) => b.onclick = () => go('gutschein/' + b.dataset.gv));
    gvLoadImgs();
  }
};

/* ---------- Ein Gutschein ---------- */
VIEWS.gutschein = {
  nav: null,
  html(id) {
    const v = gsById(id);
    if (!v) return `<div class="page"><div class="topbar-row"><button type="button" class="icon-btn glass" id="back" aria-label="Zurück">${svg('back')}</button></div>${emptyHTML('gift', 'Den Gutschein gibt es nicht mehr.')}</div>`;
    const left = gsLeft(v); const used = v.value - left; const p = v.value > 0 ? clamp(Math.round(left / v.value * 100), 0, 100) : 0;
    const hist = S.tx.filter((t) => t.acct === 'gs:' + v.id).sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="page">
      <div class="topbar-row"><button type="button" class="icon-btn glass" id="back" aria-label="Zurück">${svg('back')}</button><h1 class="center ell">${esc(v.shop)}</h1><button type="button" class="icon-btn glass" id="gv-edit" aria-label="Bearbeiten">${svg('edit')}</button></div>
      ${v.photo ? `<button type="button" class="card glass gv-photo" id="gv-photo" aria-label="Foto groß ansehen"><img data-gvimg="${v.id}" alt="Foto vom Gutschein"></button>`
    : `<button type="button" class="card glass gv-photo none" id="gv-addphoto">${svg('camera')}<span>Foto hinzufügen</span></button>`}
      <section class="card glass pad gv-hero">
        <span class="small">${left > 0 ? 'Noch drauf' : 'Aufgebraucht'}</span>
        <span class="gv-total">${money(Math.max(0, left), { force: true })}</span>
        <div class="bar big"><i style="width:${p}%;background:var(--accent)"></i></div>
        <span class="small">${money(v.value, { force: true })} Wert${used > 0 ? ' · ' + money(used, { force: true }) + ' eingelöst' : ''}</span>
      </section>
      <section class="card glass pad-s">
        <button type="button" class="row" id="gv-where">${catIcon({ color: '#E0A526', icon: 'pin' }, 40)}<span class="grow"><span class="r-sub">Liegt hier</span><span class="r-title">${v.where ? esc(v.where) : 'Noch nicht eingetragen'}</span></span>${svg('edit')}</button>
        ${v.code ? `<button type="button" class="row" id="gv-code">${catIcon({ color: '#2F6FD6', icon: 'tag' }, 40)}<span class="grow"><span class="r-sub">Code</span><span class="r-title gv-code">${esc(v.code)}</span></span>${svg('copy')}</button>` : ''}
        ${v.until ? `<div class="row">${catIcon({ color: '#D6478A', icon: 'hourglass' }, 40)}<span class="grow"><span class="r-sub">Gültig bis</span><span class="r-title">${dateLabel(v.until)}</span></span>${gvUntil(v)}</div>` : ''}
      </section>
      ${left > 0 ? `<button type="button" class="btn" id="gv-use">${svg('cart')}Einlösen – Einkauf eintragen</button>` : ''}
      <section class="card glass pad-s"><h2 class="h2">Eingelöst <span class="small">${hist.length}</span></h2>
        ${hist.length ? hist.map((t, i) => txRow(t, i)).join('') : emptyHTML('cart', 'Noch nichts damit bezahlt.')}
      </section>
      <button type="button" class="btn danger" id="gv-del">${svg('trash')}Gutschein löschen</button>
    </div>`;
  },
  mount(id) {
    $('#back').onclick = () => goBack();
    const v = gsById(id); if (!v) return;
    $('#gv-edit').onclick = () => gvSheet(v.id);
    $('#gv-where').onclick = () => gvSheet(v.id, 'gv-where-in');
    if ($('#gv-photo')) $('#gv-photo').onclick = () => photoGet('gs:' + v.id).then((d) => d && photoViewer(d));
    if ($('#gv-addphoto')) $('#gv-addphoto').onclick = () => gvSheet(v.id);
    if ($('#gv-code')) $('#gv-code').onclick = async () => { try { await navigator.clipboard.writeText(v.code); toast('Code kopiert'); } catch (e) { toast(v.code); } };
    if ($('#gv-use')) $('#gv-use').onclick = () => go('neu/gs-' + v.id);
    $('#gv-del').onclick = () => {
      const n = S.tx.filter((t) => t.acct === 'gs:' + v.id).length;
      confirmSheet(v.shop + ' löschen?', n ? `Die ${n} Einkäufe damit bleiben und zählen dann fürs Konto.` : 'Der Gutschein und sein Foto werden gelöscht.', 'Löschen', () => {
        commit('Gutschein gelöscht', () => { S.tx.forEach((t) => { if (t.acct === 'gs:' + v.id) t.acct = 'online'; }); S.vouchers = S.vouchers.filter((x) => x.id !== v.id); }, { after: () => goBack() });
      });
    };
    gvLoadImgs(); bindTxRows($('#view'));
  }
};

/* ---------- Anlegen / Bearbeiten ---------- */
const GV_WHERE = ['Portemonnaie', 'Schreibtisch', 'Handyhülle', 'Als Code in der App', 'In den E-Mails'];
function gvSheet(id, focus) {
  const v = id ? gsById(id) : null;
  const used = v ? gsUsed(v) : 0;
  const d = { shop: v ? v.shop : '', value: v ? centsToInput(v.value) : '', left: v ? centsToInput(Math.max(0, v.value - used)) : '', where: v ? v.where || '' : '', code: v ? v.code || '' : '', until: v ? v.until || '' : '', photo: undefined };
  const known = [...new Set(S.vouchers.map((x) => x.where).filter(Boolean).concat(GV_WHERE))].slice(0, 8);
  openSheet('<div id="gv-body"></div>', (el) => {
    const keep = () => { ['shop', 'value', 'left', 'where', 'code', 'until'].forEach((k) => { const i = $('#gv-' + k + '-in', el); if (i) d[k] = i.value; }); };
    const draw = async () => {
      const ph = d.photo !== undefined ? d.photo : (v && v.photo ? await photoGet('gs:' + v.id) : null);
      $('#gv-body', el).innerHTML = `
        <div class="cs-head">${catIcon({ color: '#E0A526', icon: 'gift' }, 52)}<div class="grow"><h2>${v ? 'Gutschein bearbeiten' : 'Neuer Gutschein'}</h2><span class="small">Zählt zum Kontostand${gsOn() ? '' : ' (gerade aus)'} – nicht als Einnahme</span></div></div>
        <div class="gv-ph${ph ? ' has' : ''}">${ph ? `<img src="${ph}" alt="Foto vom Gutschein"><button type="button" class="icon-btn glass gv-ph-x" id="gv-ph-x" aria-label="Foto entfernen">${svg('trash')}</button>` : `<span class="small">Foto vom Gutschein (z. B. mit Code oder Barcode)</span>`}
          <div class="two-btns"><button type="button" class="btn ghost" id="gv-cam">${svg('camera')}${ph ? 'Neu' : 'Foto machen'}</button><button type="button" class="btn ghost" id="gv-gal">${svg('image')}Galerie</button></div></div>
        <label class="field glass"><span class="sr">Wofür</span>${svg('gift')}<input id="gv-shop-in" placeholder="Wofür? z. B. Amazon, Kino, Lidl" value="${esc(d.shop)}" maxlength="40" autocomplete="off"></label>
        <label class="field glass"><span class="sr">Wert</span>${svg('coins')}<input id="gv-value-in" inputmode="decimal" placeholder="Wert" value="${esc(d.value)}" autocomplete="off"><span class="unit">€</span></label>
        ${v && used ? `<label class="field glass"><span class="sr">Noch drauf</span>${svg('wallet')}<input id="gv-left-in" inputmode="decimal" placeholder="Noch drauf" value="${esc(d.left)}" autocomplete="off"><span class="unit">€ übrig</span></label>` : ''}
        <label class="field glass"><span class="sr">Wo liegt er?</span>${svg('pin')}<input id="gv-where-in" placeholder="Wo liegt er? z. B. Schreibtisch, oben links" value="${esc(d.where)}" maxlength="60" autocomplete="off"></label>
        <div class="chips gv-wchips">${known.map((w) => `<button type="button" class="chip${d.where === w ? ' on' : ''}" data-gvw="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        <label class="field glass"><span class="sr">Code</span>${svg('tag')}<input id="gv-code-in" placeholder="Code (wenn es einen gibt)" value="${esc(d.code)}" maxlength="60" autocomplete="off" autocapitalize="characters"></label>
        <label class="field glass"><span class="grow small">Gültig bis (optional)</span><input type="date" id="gv-until-in" value="${esc(d.until)}" style="flex:0 0 auto"></label>
        <button type="button" class="btn" id="gv-save">${svg('check')}${v ? 'Speichern' : 'Gutschein anlegen'}</button>`;
      const take = (cap) => { keep(); pickImage(cap).then((img) => { if (img) { d.photo = img; draw(); } }); };
      $('#gv-cam', el).onclick = () => take(true);
      $('#gv-gal', el).onclick = () => take(false);
      if ($('#gv-ph-x', el)) $('#gv-ph-x', el).onclick = () => { keep(); d.photo = null; draw(); };
      $$('[data-gvw]', el).forEach((b) => b.onclick = () => { keep(); d.where = d.where === b.dataset.gvw ? '' : b.dataset.gvw; vibrate(6); draw(); });
      $('#gv-save', el).onclick = () => {
        keep();
        const shop = d.shop.trim(); const value = parseEur(d.value);
        if (!shop) { $('#gv-shop-in', el).focus(); return; }
        if (!(value > 0)) { $('#gv-value-in', el).focus(); return; }
        let val = value;
        if (v && used && $('#gv-left-in', el) && d.left.trim()) { const l = parseEur(d.left); if (l != null && !isNaN(l) && l !== Math.max(0, v.value - used)) val = l + used; }
        const nid = v ? v.id : uid();
        const photo = d.photo !== undefined ? d.photo : undefined;
        closeSheet();
        const apply = () => commit(v ? 'Gutschein gespeichert' : `Gutschein ${shop} angelegt`, () => {
          const data = { shop, value: val, where: d.where.trim(), code: d.code.trim(), until: d.until || '' };
          if (photo !== undefined) data.photo = !!photo;
          if (v) Object.assign(v, data); else S.vouchers.push(Object.assign({ id: nid, created: Date.now(), date: todayStr(), photo: !!photo }, data));
        }, { after: () => { if (!v) go('gutschein/' + nid); else render(false); } });
        if (photo) photoPut('gs:' + nid, photo).then((ok) => { if (!ok) toast('Foto konnte nicht gespeichert werden'); apply(); });
        else apply();
      };
      if (focus) { const f = $('#' + focus, el); if (f) setTimeout(() => f.focus(), 250); focus = null; }
    };
    draw();
  });
}

/* ---------- Beim Eintragen: womit bezahlt? ---------- */
const gvUsable = () => S.vouchers.filter((v) => gsLeft(v) > 0 || 'gs:' + v.id === F.acct);
function acctPickSheet() {
  const opts = [['online', 'bank', 'Konto', 'Online / Karte'], ['bar', 'banknote', 'Bar', 'Bargeld']]
    .concat(gvUsable().map((v) => ['gs:' + v.id, 'gift', v.shop, 'Gutschein · noch ' + eur(Math.max(0, gsLeft(v, F.editId)))]));
  openSheet(`<h2>Womit bezahlt?</h2><div class="stack" style="gap:6px">${opts.map(([k, ic, t, sub]) => `<button type="button" class="row acct-opt${F.acct === k ? ' on' : ''}" data-ap="${esc(k)}">${catIcon({ color: isGs(k) ? '#E0A526' : 'var(--accent)', icon: ic }, 40)}<span class="grow"><span class="r-title">${esc(t)}</span><span class="r-sub">${esc(sub)}</span></span>${F.acct === k ? svg('check') : ''}</button>`).join('')}</div>`, (el) => {
    $$('[data-ap]', el).forEach((b) => b.onclick = () => {
      const k = b.dataset.ap; F.acct = k; F.acctSet = true; vibrate(8);
      if (isGs(k)) { const v = gsById(k.slice(3)); if (v && !F.payee) F.payee = v.shop; }
      closeSheet(); refreshMeta();
    });
  });
}
