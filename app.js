/* Superstar Patterns — Future Self OS V6 daily call sheet.
   Data: data/library.json (16 modes, 258 scenes, 121 tracks), data/activate.json (on-demand modes).
   State lives in localStorage under KEY; export/import from the Wrap tab. */
'use strict';

const KEY = 'ssp.v1';
const SLEEP = 1410;          // 11:30 PM
const WAKE = 450;            // 7:30 AM
const DAY_ROLLOVER = 240;    // before 4:00 AM still counts as the previous day
const MAX_PINS = 2;

let LIB, ACT, S;
const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- state ---------- */
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
  return Object.assign({ pins: {}, marks: {}, ifthen: {}, times: {}, days: {} }, s, { view: null });
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Couldn’t save on this device'); } }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- time ---------- */
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function dayKey(offset = 0) {
  const d = new Date(); if (nowMin() < DAY_ROLLOVER) d.setDate(d.getDate() - 1);
  d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const today = () => (S.days[dayKey()] ||= { blocks: {}, cues: [], credits: {} });
function fmt(min) {
  if (min == null) return 'Anytime';
  const h = Math.floor(min / 60) % 24, m = min % 60, ap = h >= 12 ? 'PM' : 'AM';
  return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + ' ' + ap;
}
const startOf = m => (S.times[m.id] ?? m.start);
const scheduled = () => LIB.modes.filter(m => !m.anytime).sort((a, b) => startOf(a) - startOf(b));
function currentMode() {
  const t = nowMin(), list = scheduled();
  if (t >= SLEEP || t < WAKE) return null; // sleep
  let cur = list[0];
  for (const m of list) if (startOf(m) <= t) cur = m;
  return cur;
}
function nextMode(m) {
  const list = scheduled(), i = list.indexOf(m);
  return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
}
const byId = id => LIB.modes.find(m => m.id === id);
const refById = id => { for (const m of LIB.modes) { const r = m.refs.find(r => r.id === id); if (r) return [r, m]; } return [null, null]; };

/* ---------- shared bits ---------- */
const ytWatch = (id, s) => 'https://www.youtube.com/watch?v=' + id + (s ? '&t=' + s + 's' : '');
function ytEmbed(id, mk) {
  const p = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1' });
  if (mk?.s) p.set('start', mk.s); if (mk?.e) p.set('end', mk.e);
  return 'https://www.youtube-nocookie.com/embed/' + id + '?' + p;
}
const toSec = v => { if (!v) return null; const p = String(v).trim().split(':').map(Number); if (p.some(isNaN)) return null; return p.reduce((a, b) => a * 60 + b, 0); };
const fromSec = s => s == null ? '' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const isDirect = st => /^direct match/i.test(st || '');

function cueCard(r, mode, opts = {}) {
  const pinned = (S.pins[mode.id] || []).includes(r.id);
  const mk = S.marks[r.id] || {};
  const len = mk.s != null && mk.e != null ? ` · ${mk.e - mk.s}s` : '';
  return `<article class="cue ${pinned ? 'pinned' : ''}" data-ref="${esc(r.id)}" data-mode="${mode.id}">
    <h3>${esc(r.title)}</h3>
    <p class="scene">${esc(r.scene)}</p>
    <div class="meta">${esc(r.id)} · <span class="${isDirect(r.status) ? 'status-direct' : ''}">${esc(r.status)}</span>${mk.s != null ? ` · from ${fromSec(mk.s)}` : ''}${mk.e != null ? ` to ${fromSec(mk.e)}` : ''}${len}</div>
    <div class="acts">
      ${r.yt ? `<button class="btn small" data-act="play">Play cue</button>` : ''}
      <button class="btn small ghost" data-act="pin" aria-pressed="${pinned}">${pinned ? 'Pinned' : 'Pin to rotation'}</button>
      <a class="mono" href="${esc(r.yt ? ytWatch(r.yt, mk.s) : r.search)}" target="_blank" rel="noopener">${r.yt ? 'Open on YouTube' : 'Search YouTube'}</a>
    </div>
    ${opts.marks || pinned ? `<div class="marks">Useful moment
      <input aria-label="Start time (m:ss)" data-mark="s" placeholder="0:00" value="${fromSec(mk.s)}"> to
      <input aria-label="End time (m:ss)" data-mark="e" placeholder="1:30" value="${fromSec(mk.e)}"></div>` : ''}
    <div class="slot"></div>
  </article>`;
}

/* ---------- NOW ---------- */
function renderNow() {
  const live = currentMode();
  const viewing = S.view ? byId(S.view) : null;
  const m = viewing || live;
  const t = nowMin();
  if (!m) return renderSleep();
  const isLive = m === live;
  const nxt = !m.anytime ? nextMode(m) : null;
  const left = isLive && nxt ? startOf(nxt) - t : null;
  const day = today();
  const status = day.blocks[m.id];
  const ifthen = S.ifthen[m.id] || m.ifthen;
  const pins = (S.pins[m.id] || []).map(id => m.refs.find(r => r.id === id)).filter(Boolean);
  const suggestions = pins.length ? [] : m.refs.filter(r => isDirect(r.status) && r.yt).slice(0, 3);
  const takes = Object.keys(day.blocks).length;
  const fm = m.fm.map(n => LIB.fm.find(f => f.num === n)).filter(Boolean);
  const seed = [...dayKey()].reduce((a, c) => a + c.charCodeAt(0), 0);
  const tracks = fm.map((f, i) => [f, f.tracks[(seed + i * 7) % f.tracks.length]]);

  return `
  ${viewing && !isLive ? `<div class="viewing"><span class="mono muted">Looking at another block</span><button class="linkbtn" data-act="back-live">Back to now</button></div>` : ''}
  <section class="slate" aria-label="Current block">
    <div class="clapper" aria-hidden="true"></div>
    <div class="slate-grid">
      <div><div class="k">Scene</div><div class="v">${String(m.num).padStart(2, '0')}</div></div>
      <div><div class="k">Call</div><div class="v">${m.anytime ? 'Any' : fmt(startOf(m)).replace(' ', '\u202f')}</div></div>
      <div><div class="k">Take</div><div class="v">${takes + (status ? 0 : 1)}</div></div>
    </div>
    <div class="slate-title">
      ${isLive ? `<span class="rec live">${left != null ? `Rolling · ${left} min left` : 'Rolling'}</span>` : ''}
      <h1>${esc(m.name)}</h1>
      <p class="state">${esc(m.state)}</p>
    </div>
  </section>

  <div class="ifthen"><div contenteditable="true" spellcheck="true" data-edit="ifthen" data-mode="${m.id}" role="textbox" aria-label="Your if-then action for this block">${esc(ifthen)}</div></div>
  <p class="hint">Your action for this block. Tap to rewrite it in your own words.</p>

  <div class="outcome" role="group" aria-label="How did this block go">
    <button class="btn" data-out="done" aria-pressed="${status === 'done'}">Done</button>
    <button class="btn" data-out="min" aria-pressed="${status === 'min'}">Minimum version</button>
    <button class="btn" data-out="rest" aria-pressed="${status === 'rest'}">Rested</button>
  </div>
  <p class="outcome-note">All three count. Rest is a real answer, not a miss.</p>

  <h2>${pins.length ? 'Your cue' + (pins.length > 1 ? 's' : '') : 'Pick a cue (optional)'}</h2>
  ${pins.length ? '' : `<p class="muted small">Pin one or two to make them your daily rotation for this block. Watch the moment, then go do the action.</p>`}
  ${(pins.length ? pins : suggestions).map(r => cueCard(r, m)).join('')}
  <p><a class="mono" href="#library" data-act="lib-mode" data-mode="${m.id}">All ${m.refs.length} cues for this block</a></p>

  ${tracks.length ? `<h2>Soundtrack</h2>${tracks.map(([f, tr]) => `<div class="track"><span>${esc(tr.title.split(' — Original')[0])}<br><span class="mono muted">${esc(f.name)}</span></span><a class="mono" href="${esc(tr.yt ? ytWatch(tr.yt) : tr.search)}" target="_blank" rel="noopener">Listen</a></div>`).join('')}` : ''}

  <div class="sheet">
    <div class="row"><div class="k">What I do</div><div>${esc(m.do)}</div></div>
    <div class="row"><div class="k">Dharma</div><div>${esc(m.dharma)}</div></div>
    ${nxt ? `<div class="row"><div class="k">Next</div><div>${esc(nxt.name)} <span class="mono muted">at ${fmt(startOf(nxt))}</span></div></div>` : ''}
    <div class="row"><div class="k">Any time</div><div><a href="#now" data-act="view" data-mode="m15">Emergency Aura</a> · <a href="#now" data-act="view" data-mode="m16">Calm &amp; Recharge</a> · <a href="#activate">On-demand modes</a></div></div>
  </div>`;
}
function renderSleep() {
  const t = nowMin(), first = scheduled()[0];
  const mins = t >= SLEEP ? (1440 - t) + startOf(first) : startOf(first) - t;
  return `<section class="slate"><div class="clapper" aria-hidden="true"></div>
    <div class="slate-grid"><div><div class="k">Scene</div><div class="v">—</div></div><div><div class="k">Call</div><div class="v">11:30\u202fPM</div></div><div><div class="k">Wrap</div><div class="v">✓</div></div></div>
    <div class="slate-title"><h1>Sleep</h1><p class="state">Recovery. Tomorrow opens with ${esc(first.name)} at ${fmt(startOf(first))}, in about ${Math.floor(mins / 60)} h ${mins % 60} min.</p></div></section>
    <p class="muted">If you’re still up, End Credits takes two minutes: <a href="#wrap">answer three questions</a>, then put the phone down.</p>
    <p class="muted small">Need something calm instead? <a href="#now" data-act="view" data-mode="m16">Calm &amp; Recharge</a>.</p>`;
}

/* ---------- DAY ---------- */
function renderDay() {
  const day = today(), live = currentMode();
  const counts = { done: 0, min: 0, rest: 0 }; Object.values(day.blocks).forEach(v => counts[v]++);
  const row = m => {
    const st = day.blocks[m.id];
    return `<li class="${m === live ? 'current' : ''} ${m.kind}"><button data-act="view" data-mode="${m.id}">
      <span class="t">${m.anytime ? 'Any' : fmt(startOf(m))}</span><span class="n">${esc(m.name)}</span>
      <span class="s ${st || ''}">${st === 'done' ? 'Done' : st === 'min' ? 'Minimum' : st === 'rest' ? 'Rested' : m === live ? 'Now' : ''}</span></button></li>`;
  };
  return `<h1 style="font-size:34px">Today</h1>
  <p class="mono muted">${new Date(dayKey() + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  <div class="tally"><span>Done ${counts.done}</span><span>Minimum ${counts.min}</span><span>Rested ${counts.rest}</span></div>
  <ul class="tl">${scheduled().map(row).join('')}
    <li><button disabled style="cursor:default"><span class="t">${fmt(SLEEP)}</span><span class="n">Sleep</span><span class="s"></span></button></li></ul>
  <h2>Any time</h2>
  <ul class="tl">${LIB.modes.filter(m => m.anytime).map(row).join('')}</ul>
  <p class="muted small" style="margin-top:16px">Italic blocks are life, not work: no output expected. Tap any block to open it.</p>`;
}

/* ---------- LIBRARY ---------- */
const L = { q: '', mode: '', pinned: false, kind: 'scenes' };
function renderLibrary() {
  const opts = LIB.modes.map(m => `<option value="${m.id}" ${L.mode === m.id ? 'selected' : ''}>${String(m.num).padStart(2, '0')} ${esc(m.name)}</option>`).join('');
  return `<h1 style="font-size:34px">Library</h1>
  <p class="muted small">${LIB.modes.reduce((a, m) => a + m.refs.length, 0)} scenes and ${LIB.fm.reduce((a, f) => a + f.tracks.length, 0)} tracks. A menu, not a checklist: pin at most ${MAX_PINS} per block and mark the useful seconds.</p>
  <div class="filters">
    <input type="search" id="q" placeholder="Search film, scene or song" value="${esc(L.q)}" aria-label="Search the library">
    <div class="seg" role="group" aria-label="Library section"><button data-kind="scenes" aria-pressed="${L.kind === 'scenes'}">Scenes</button><button data-kind="tracks" aria-pressed="${L.kind === 'tracks'}">Soundtracks</button></div>
    ${L.kind === 'scenes' ? `<select id="mf" aria-label="Filter by block"><option value="">All blocks</option>${opts}</select>
    <label class="check"><input type="checkbox" id="pf" ${L.pinned ? 'checked' : ''}> Pinned only</label>` : ''}
  </div>
  <div id="results"></div>`;
}
function renderResults() {
  const q = L.q.toLowerCase().trim(), box = $('#results'); if (!box) return;
  if (L.kind === 'tracks') {
    const groups = LIB.fm.map(f => [f, f.tracks.filter(t => !q || (t.title + f.name).toLowerCase().includes(q))]).filter(([, t]) => t.length);
    box.innerHTML = groups.map(([f, ts]) => `<h2>${esc(f.name)}</h2>${ts.map(t => `<div class="track"><span>${esc(t.title)}<br><span class="mono muted">${esc(t.id)} · ${esc(t.status)}</span></span><a class="mono" href="${esc(t.yt ? ytWatch(t.yt) : t.search)}" target="_blank" rel="noopener">Listen</a></div>`).join('')}`).join('') || `<p class="muted">No tracks match “${esc(L.q)}”. Try a composer or film.</p>`;
    return;
  }
  let n = 0, html = '';
  for (const m of LIB.modes) {
    if (L.mode && m.id !== L.mode) continue;
    const pins = S.pins[m.id] || [];
    const rs = m.refs.filter(r => (!L.pinned || pins.includes(r.id)) && (!q || (r.title + ' ' + r.scene).toLowerCase().includes(q)));
    if (!rs.length) continue;
    n += rs.length;
    html += `<h2>${String(m.num).padStart(2, '0')} ${esc(m.name)} <span class="mono muted">${m.anytime ? 'Any time' : fmt(startOf(m))}</span></h2>` + rs.map(r => cueCard(r, m)).join('');
  }
  box.innerHTML = `<p class="count">${n} result${n === 1 ? '' : 's'}</p>` + (html || `<p class="muted">Nothing matches. ${L.pinned ? 'You haven’t pinned anything here yet: turn off “Pinned only”.' : 'Try a film title or a word like “realization”.'}</p>`);
}

/* ---------- ACTIVATE ---------- */
const A = { sort: {} };
function actRefs(mode) {
  return mode.refs.map((r, i) => `<article class="cue"><h3>${esc(r.title)}</h3><p class="scene">${esc(r.scene)}</p>
    <div class="acts"><a class="mono" href="${ytWatch(r.yt)}" target="_blank" rel="noopener">Open on YouTube</a></div></article>`).join('');
}
function renderActivate() {
  const blocks = ACT.modes.map(m => {
    let body = `<blockquote>${esc(m.line)}</blockquote>`;
    if (m.sort) {
      const pick = A.sort[m.id];
      body += `<h3>${esc(m.sort.question)}</h3><div class="sorter">${m.sort.options.map((o, i) => `<button class="btn" data-sort="${m.id}" data-i="${i}" aria-pressed="${pick === i}">${esc(o.label)}</button>`).join('')}</div>`;
      if (pick != null) { const o = m.sort.options[pick]; body += `<div class="answer"><strong>${esc(o.means)}.</strong> ${esc(o.do)}</div>`; }
      body += `<p class="muted small">${esc(m.guard)}</p>`;
    }
    if (m.table) body += `<table><thead><tr>${m.tableHead.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${m.table.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    if (m.steps) body += `<ol class="steps">${m.steps.map(([k, v]) => `<li><strong>${esc(k)}.</strong> ${esc(v)}</li>`).join('')}</ol>`;
    body += `<h3 style="margin-top:18px">Cues</h3>` + actRefs(m);
    return `<details ${A.open === m.id ? 'open' : ''} data-d="${m.id}"><summary><div><h2>${esc(m.name)}</h2><div class="when">${esc(m.when)}</div></div></summary>${body}</details>`;
  }).join('');
  return `<h1 style="font-size:34px">Activate</h1>
  <p class="muted small">Modes you switch into when the moment asks for it, not on a clock. Use one, act, then return to calm.</p>
  <p style="margin:18px 0 8px"><button class="btn" data-act="view" data-mode="m15">Open Emergency Aura</button> <button class="btn" data-act="view" data-mode="m16">Open Calm &amp; Recharge</button></p>
  ${blocks}
  <details data-d="nav"><summary><div><h2>Navigation loop</h2><div class="when">For a decision, a rejection or a crossroads.</div></div></summary>
    <ol class="loop">${ACT.loop.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <h3 style="margin-top:16px">Gita anchors</h3>
    <table><tbody>${ACT.gita.map(([v, t]) => `<tr><td class="mono" style="width:70px">${esc(v)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>
    <p class="muted small">Personal paraphrases, not quotations. Read the verses in context.</p>
    <h3 style="margin-top:16px">Same person, appropriate response</h3>
    <table><thead><tr><th>Inspiration</th><th>When</th><th>Response</th></tr></thead><tbody>${ACT.avatars.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </details>`;
}

/* ---------- WRAP ---------- */
function cueStats() {
  const st = {};
  for (const d of Object.values(S.days)) for (const c of d.cues || []) { (st[c.ref] ||= { y: 0, n: 0 }); c.helped ? st[c.ref].y++ : st[c.ref].n++; }
  return Object.entries(st).sort((a, b) => (b[1].y - b[1].n) - (a[1].y - a[1].n));
}
function renderWrap() {
  const day = today(), c = day.credits || {};
  const keys = Object.keys(S.days).sort().reverse().slice(0, 14);
  const stats = cueStats();
  return `<h1 style="font-size:34px">End credits</h1>
  <p class="muted small">Two minutes, then sleep. Short answers are fine.</p>
  <label class="q" for="c1">What did I develop today?</label><textarea id="c1" data-credit="developed">${esc(c.developed)}</textarea>
  <label class="q" for="c2">What did I discover?</label><textarea id="c2" data-credit="discovered">${esc(c.discovered)}</textarea>
  <label class="q" for="c3">What should I do next?</label><textarea id="c3" data-credit="next">${esc(c.next)}</textarea>
  <p class="mono muted" style="margin-top:6px">Saves as you type.</p>

  <h2>Which cues actually help</h2>
  ${stats.length ? `<table><thead><tr><th>Cue</th><th>Helped</th><th>Didn’t</th></tr></thead><tbody>${stats.slice(0, 12).map(([id, v]) => { const [r] = refById(id); return `<tr><td>${esc(r ? r.title + ' — ' + r.scene : id)}</td><td class="mono">${v.y}</td><td class="mono">${v.n}</td></tr>`; }).join('')}</tbody></table>
  <p class="muted small">Unpin cues that keep scoring “didn’t”. Over time a cue should become optional.</p>` : `<p class="muted">After you play a cue, answer “Did it help?”. Your results show up here.</p>`}

  <h2>Last 14 days</h2>
  ${keys.length ? `<ul class="history">${keys.map(k => { const d = S.days[k], v = Object.values(d.blocks || {}); const n = s => v.filter(x => x === s).length;
    return `<li><div class="d">${new Date(k + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · done ${n('done')} · minimum ${n('min')} · rested ${n('rest')}</div>${d.credits?.next ? `<div class="small">Next: ${esc(d.credits.next)}</div>` : ''}</li>`; }).join('')}</ul>` : `<p class="muted">Nothing logged yet. Mark a block on the Now tab to start.</p>`}

  <h2>Settings</h2>
  <details data-d="times"><summary><div><h3>Block start times</h3><div class="when">Your V6 canon. Change only if your day really changed.</div></div></summary>
    <div class="timeset">${scheduled().map(m => `<label for="t-${m.id}">${esc(m.name)}${m.num === 12 ? ' <span class="mono muted">(estimate)</span>' : ''}</label><input type="time" id="t-${m.id}" data-time="${m.id}" value="${String(Math.floor(startOf(m) / 60)).padStart(2, '0')}:${String(startOf(m) % 60).padStart(2, '0')}">`).join('')}</div>
    <p class="muted small" style="margin-top:10px">“After gym” has no fixed time in V6; it starts at 8:00 PM here as an estimate.</p>
    <div class="tools"><button class="btn small ghost" data-act="reset-times">Restore V6 times</button></div>
  </details>
  <details data-d="data"><summary><div><h3>Your data</h3><div class="when">Stored on this device only, until sync arrives.</div></div></summary>
    <div class="tools"><button class="btn small" data-act="export">Download backup</button>
    <label class="btn small ghost" style="display:inline-grid;place-items:center">Restore backup<input type="file" accept="application/json" data-act="import" hidden></label>
    <button class="btn small ghost" data-act="wipe">Erase everything</button></div>
  </details>`;
}

/* ---------- router ---------- */
const VIEWS = { now: renderNow, day: renderDay, library: renderLibrary, activate: renderActivate, wrap: renderWrap };
function route() {
  const tab = (location.hash.slice(1) || 'now');
  const fn = VIEWS[tab] || renderNow;
  $('#view').innerHTML = fn();
  document.querySelectorAll('.tabs a').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (tab === 'library') renderResults();
  document.title = (tab === 'now' ? (currentMode()?.name || 'Sleep') : tab[0].toUpperCase() + tab.slice(1)) + ' · Superstar Patterns';
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  if (e.target.closest('.tabs a[data-tab="now"]')) S.view = null;
  const b = e.target.closest('[data-act],[data-out],[data-kind],[data-sort]');
  if (!b) return;
  if (b.dataset.out) {
    const m = S.view ? byId(S.view) : currentMode(); if (!m) return;
    const d = today(); d.blocks[m.id] = d.blocks[m.id] === b.dataset.out ? undefined : b.dataset.out;
    if (!d.blocks[m.id]) delete d.blocks[m.id];
    save(); route(); toast(d.blocks[m.id] ? { done: 'Marked done', min: 'Minimum version counts', rest: 'Rest logged' }[b.dataset.out] : 'Cleared');
    return;
  }
  if (b.dataset.kind) { L.kind = b.dataset.kind; route(); return; }
  if (b.dataset.sort) { A.sort[b.dataset.sort] = +b.dataset.i; A.open = b.dataset.sort; route(); return; }
  const act = b.dataset.act, card = b.closest('.cue');
  switch (act) {
    case 'view': e.preventDefault(); S.view = b.dataset.mode === currentMode()?.id ? null : b.dataset.mode; save(); location.hash = '#now'; route(); window.scrollTo(0, 0); break;
    case 'back-live': S.view = null; save(); route(); break;
    case 'lib-mode': L.mode = b.dataset.mode; L.pinned = false; L.kind = 'scenes'; break;
    case 'play': {
      const [r] = refById(card.dataset.ref); const slot = $('.slot', card);
      slot.innerHTML = `<div class="player"><iframe src="${ytEmbed(r.yt, S.marks[r.id])}" title="${esc(r.title + ': ' + r.scene)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
        <div class="helped">Did it help you start? <button class="btn small" data-act="helped" data-v="1">Yes</button><button class="btn small ghost" data-act="helped" data-v="0">Not really</button></div>`;
      break;
    }
    case 'helped': {
      today().cues.push({ ref: card.dataset.ref, helped: b.dataset.v === '1', at: Date.now() }); save();
      b.parentElement.innerHTML = b.dataset.v === '1' ? 'Logged. Now go do the action.' : 'Logged. Try another cue, or just start.';
      break;
    }
    case 'pin': {
      const mid = card.dataset.mode, list = (S.pins[mid] ||= []), id = card.dataset.ref;
      if (list.includes(id)) S.pins[mid] = list.filter(x => x !== id);
      else { if (list.length >= MAX_PINS) { toast(`Two pins per block. Unpin one first.`); return; } list.push(id); }
      save(); route(); toast(S.pins[mid].includes(id) ? 'Pinned to rotation' : 'Unpinned');
      break;
    }
    case 'reset-times': S.times = {}; save(); route(); toast('V6 times restored'); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'superstar-patterns-backup-' + dayKey() + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); break;
    }
    case 'wipe': if (confirm('Erase pins, marks, logs and notes on this device? This can’t be undone unless you downloaded a backup.')) { localStorage.removeItem(KEY); S = load(); route(); toast('Erased'); } break;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'mf') { L.mode = el.value; renderResults(); }
  if (el.id === 'pf') { L.pinned = el.checked; renderResults(); }
  if (el.dataset.time) { const [h, m] = el.value.split(':').map(Number); if (!isNaN(h)) { S.times[el.dataset.time] = h * 60 + m; save(); toast('Start time saved'); } }
  if (el.dataset.mark) {
    const card = el.closest('.cue'), id = card.dataset.ref, v = toSec(el.value);
    const mk = (S.marks[id] ||= {}); if (v == null) delete mk[el.dataset.mark]; else mk[el.dataset.mark] = v;
    if (mk.s != null && mk.e != null && mk.e <= mk.s) { toast('End must be after start'); delete mk.e; }
    save(); toast('Moment saved');
  }
  if (el.dataset.act === 'import' && el.files[0]) {
    el.files[0].text().then(t => { const d = JSON.parse(t); if (!d || typeof d !== 'object' || !d.days) throw 0; S = Object.assign(load(), d); save(); route(); toast('Backup restored'); })
      .catch(() => toast('That file isn’t a Superstar Patterns backup'));
  }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { L.q = el.value; renderResults(); }
  if (el.dataset.credit) { (today().credits ||= {})[el.dataset.credit] = el.value; save(); }
  if (el.dataset.edit === 'ifthen') { const v = el.textContent.trim(); const m = byId(el.dataset.mode); if (!v || v === m.ifthen) delete S.ifthen[m.id]; else S.ifthen[m.id] = v; save(); }
});
document.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS' && e.target.open) A.open = e.target.dataset.d; }, true);
window.addEventListener('hashchange', () => { route(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); });

/* refresh the Now tab when the block changes */
let lastMode = null;
setInterval(() => {
  const cur = currentMode()?.id || 'sleep';
  if (cur !== lastMode) { lastMode = cur; if ((location.hash || '#now') === '#now' && !document.activeElement?.isContentEditable && !S.view) route(); }
}, 30000);

/* ---------- boot ---------- */
(async function boot() {
  S = load();
  try {
    [LIB, ACT] = await Promise.all(['data/library.json', 'data/activate.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); })));
  } catch (e) {
    $('#view').innerHTML = '<h1>Couldn’t load the library</h1><p class="muted">Check your connection and reload. If you opened the file directly, serve the folder over http instead.</p>';
    return;
  }
  lastMode = currentMode()?.id || 'sleep';
  if (S.view && !byId(S.view)) S.view = null;
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
