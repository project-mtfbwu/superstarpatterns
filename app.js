/* Superstar Patterns — Future Self OS V6, laid out like a music player.
   Left: today's timetable. Middle: the open block (action, outcome, cue playlist).
   Right: now playing (video preview, plays, streaks). Bottom: player bar.
   Data: data/library.json (16 modes, 258 scenes, 121 tracks), data/activate.json (on-demand modes).
   State: localStorage KEY on this device. Share: picture card + read-only link (?s=…). */
'use strict';

const KEY = 'ssp.v1';
const SLEEP = 1410, WAKE = 450, ROLLOVER = 240, MAX_PINS = 2;
const TINT = { work: '#E6E6E6', life: '#FFF3A6', rest: '#DDEEFA', anytime: '#FAD4D2' };

let LIB, ACT, S;
const UI = { open: null, view: 'block', right: true, q: '', cur: null, queue: [], shuffle: false, repeat: false, sort: {}, openAct: null };
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5v14M19 5 9 12l10 7z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M18 5v14M5 5l10 7-10 7z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M4 11V9a3 3 0 0 1 3-3h13l-3-3M20 13v2a3 3 0 0 1-3 3H4l3 3"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  panel: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  spotify: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c3-1 6.5-.7 9 .8M8 12.5c2.5-.7 5.3-.4 7.4.8M8.6 15.3c2-.5 4-.3 5.6.6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'
};

/* ---------- state ---------- */
function load() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  return Object.assign({ pins: {}, marks: {}, ifthen: {}, times: {}, days: {}, lists: {} }, s);
}
function save(stamp = true) { if (stamp) S.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Couldn’t save on this device'); } if (stamp) { scheduleSync(); if (PUSH.status === 'on') schedulePush(); } }

/* ---------- profile and sync (Cloudflare Access guards /api/*, pattern from seouk26) ----------
   Signed out: everything stays on this device, as before. Signed in: the whole state syncs to your
   profile; the copy changed last wins, and an older copy never replaces a newer one. */
const ACC = { me: null, syncedAt: 0, busy: false };
async function apiCall(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', redirect: 'manual', ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
  if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 0) { ACC.me = null; renderAvatar(); throw new Error('signed out'); }
  if (!r.ok && r.status !== 409) throw new Error('HTTP ' + r.status);
  return { status: r.status, body: await r.json() };
}
function adopt(data, at) { S = Object.assign(load(), data, { at }); save(false); renderLeft(); if (UI.open) renderMid(); renderRight(); renderPlayer(); }
async function pullState() {
  const { body } = await apiCall('/api/state');
  if (body.data && body.at > (S.at || 0)) { adopt(body.data, body.at); toast('Synced from your profile'); }
  else if ((S.at || 0) > body.at) await pushState();
  ACC.syncedAt = Date.now();
}
async function pushState() {
  if (!ACC.me || ACC.busy) return; ACC.busy = true;
  try { const { status, body } = await apiCall('/api/state', { method: 'PUT', body: JSON.stringify({ data: S, at: S.at || Date.now() }) });
    if (status === 409 && body.at > (S.at || 0)) { adopt(body.data, body.at); toast('A newer copy from another device was loaded'); }
    ACC.syncedAt = Date.now();
  } catch (e) {} finally { ACC.busy = false; }
}
function scheduleSync() { if (!ACC.me) return; clearTimeout(scheduleSync.h); scheduleSync.h = setTimeout(pushState, 1500); }
async function checkAccount() {
  try { ACC.me = (await apiCall('/api/me')).body; renderAvatar(); await pullState(); if (await pushStatus().catch(() => 'off') === 'on') schedulePush(); } catch (e) { ACC.me = null; renderAvatar(); }
}
function renderAvatar() {
  const b = $('#avatar'); if (!b) return; const me = ACC.me;
  b.innerHTML = me ? `<b>${esc(((me.name || me.email || '?').trim()[0] || '?').toUpperCase())}</b>` : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
  b.setAttribute('aria-label', me ? 'Profile: ' + (me.name || me.email) : 'Sign in'); b.title = me ? (me.name || me.email) : 'Sign in';
  b.classList.toggle('in', !!me);
}
/* ---------- block-start notifications (Web Push, pattern from seouk26) ---------- */
const NOTIFY_DEFAULT = () => scheduled().filter(m => m.kind === 'work' || m.id === 'm14').map(m => m.id);
const notifyBlocks = () => S.notify?.blocks ?? NOTIFY_DEFAULT();
const PUSH = { status: 'off' };
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const u8 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const k64 = buf => buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';
async function pushStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return PUSH.status = isIos() && !standalone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return PUSH.status = 'denied';
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  return PUSH.status = sub && Notification.permission === 'granted' ? 'on' : 'off';
}
function pushItems() {
  const on = new Set(notifyBlocks());
  return scheduled().filter(m => on.has(m.id)).map(m => ({ rid: m.id, minute: startOf(m), url: '/#' + m.id, title: `${m.name} starts now`, body: S.ifthen[m.id] || m.ifthen || '' }));
}
async function pushSchedule() {
  if (!ACC.me || PUSH.status !== 'on') return;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const body = JSON.stringify({ tz, items: pushItems() });
  if (body === PUSH.last) return; // only send when the schedule actually changed
  try { await apiCall('/api/push/times', { method: 'PUT', body }); PUSH.last = body; } catch (e) {}
}
function schedulePush() { clearTimeout(schedulePush.h); schedulePush.h = setTimeout(pushSchedule, 1200); }
async function enablePush() {
  if (await pushStatus() === 'install' || PUSH.status === 'unsupported') return;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { PUSH.status = perm === 'denied' ? 'denied' : 'off'; return; }
  const { body } = await apiCall('/api/push/key');
  if (!body.key) throw new Error('Notifications aren’t set up on the server yet');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(body.key) });
  await apiCall('/api/push/sub', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint, p256dh: k64(sub.getKey('p256dh')), auth: k64(sub.getKey('auth')) }) });
  PUSH.status = 'on'; PUSH.last = null; await pushSchedule();
}
async function disablePush() {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub) { await apiCall('/api/push/unsub', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); }
  PUSH.status = 'off';
}
function notifyHTML() {
  const on = new Set(notifyBlocks()), st = PUSH.status;
  const head = !ACC.me ? '<p class="muted" style="margin:0 0 8px">Sign in first: the reminder is sent from your profile, so it reaches your phone even when the app is closed.</p>'
    : st === 'install' ? '<p class="muted" style="margin:0 0 8px">On iPhone, add this app to your Home Screen first (Share → Add to Home Screen), open it from there, then turn notifications on here.</p>'
    : st === 'unsupported' ? '<p class="muted" style="margin:0 0 8px">This browser can’t receive notifications.</p>'
    : st === 'denied' ? '<p class="muted" style="margin:0 0 8px">Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.</p>'
    : `<div class="row2" style="margin-bottom:10px">${st === 'on' ? '<span class="mono">On for this device</span><button class="btn" data-act="push-test">Send a test</button><button class="btn" data-act="push-off">Turn off</button>' : '<button class="btn solid" data-act="push-on">Turn on for this device</button>'}</div>`;
  return head + `<p class="muted" style="margin:0 0 8px">A quiet nudge when a block starts, with its if-then action. Pick the blocks:</p>
    <div class="notify">${scheduled().map(m => `<label><input type="checkbox" data-notify="${m.id}" ${on.has(m.id) ? 'checked' : ''}> <span class="mono">${fmt(startOf(m))}</span> ${esc(m.name)}</label>`).join('')}</div>`;
}
function profileHTML() {
  const me = ACC.me;
  if (!me) return `<p class="muted" style="margin:0 0 8px;font-size:14px">Sign in with your email to keep your plays, pins, playlists and outcomes on every device. Signed out, they stay in this browser.</p>
    <div class="row2"><a class="btn solid" href="/api/login">Sign in</a></div>`;
  return `<div class="profile"><span class="avatar-big">${esc(((me.name || me.email)[0] || '?').toUpperCase())}</span><div>
      <input data-profile-name value="${esc(me.name || '')}" placeholder="Your name" aria-label="Your name">
      <div class="mono muted">${esc(me.email)} · joined ${new Date(me.joined).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
      <div class="mono muted">${ACC.syncedAt ? 'Synced at ' + new Date(ACC.syncedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Not synced yet'}</div></div></div>
    <div class="row2" style="margin-top:8px"><button class="btn" data-act="sync">Sync now</button><a class="btn" href="/cdn-cgi/access/logout" data-act="signout">Sign out</a></div>`;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }

/* ---------- time ---------- */
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function logicalToday() { const d = new Date(); if (nowMin() < ROLLOVER) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d; }
const dayKey = (off = 0) => { const d = logicalToday(); d.setDate(d.getDate() + off); return ymd(d); };
const day = (k = dayKey()) => { const d = (S.days[k] ||= {}); d.blocks ||= {}; d.cues ||= []; d.plays ||= {}; return d; };
const fmt = m => m == null ? 'Any time' : (((Math.floor(m / 60) % 24) % 12) || 12) + ':' + String(m % 60).padStart(2, '0') + ' ' + (Math.floor(m / 60) % 24 >= 12 ? 'PM' : 'AM');
const startOf = m => S.times[m.id] ?? m.start;
const scheduled = () => LIB.modes.filter(m => !m.anytime).sort((a, b) => startOf(a) - startOf(b));
function currentMode() {
  const t = nowMin(); if (t >= SLEEP || t < WAKE) return null;
  let cur = null; for (const m of scheduled()) if (startOf(m) <= t) cur = m; return cur || scheduled()[0];
}
const nextMode = m => { const l = scheduled(), i = l.indexOf(m); return i >= 0 && i < l.length - 1 ? l[i + 1] : null; };
const byId = id => LIB.modes.find(m => m.id === id) || ACTMODES.find(m => m.id === id);

/* ---------- refs (scenes, tracks, on-demand cues) ---------- */
const REF = {};          // id -> { r, mode, kind }
let ACTMODES = [];
function indexRefs() {
  for (const m of LIB.modes) for (const r of m.refs) REF[r.id] = { r, mode: m, kind: 'scene' };
  for (const f of LIB.fm) for (const t of f.tracks) REF[t.id] = { r: { ...t, scene: f.name }, mode: null, fm: f, kind: 'track' };
  ACTMODES = ACT.modes.map(a => ({ id: 'act-' + a.id, num: '★', name: a.name, kind: 'anytime', anytime: true, state: a.when, ifthen: a.line, refs: a.refs.map((r, i) => ({ ...r, id: 'A.' + a.id + '.' + (i + 1), status: 'Add-on cue' })), act: a }));
  for (const m of ACTMODES) for (const r of m.refs) REF[r.id] = { r, mode: m, kind: 'scene' };
}
const isDirect = st => /^direct match/i.test(st || '');
/* Spotify: a search for the song (no sign-in, no API); "Title — Artist" becomes "Title Artist". */
const spotifyURL = r => 'https://open.spotify.com/search/' + encodeURIComponent(r.title.replace(/\s+—\s+/g, ' '));
const ytWatch = (id, s) => 'https://www.youtube.com/watch?v=' + id + (s ? '&t=' + s + 's' : '');
const thumb = id => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
const toSec = v => { if (!v) return null; const p = String(v).trim().split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0); };
const fromSec = s => s == null || isNaN(s) ? '' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const coverHTML = (m, size = '') => m ? `<span class="cover ${m.kind}" ${size ? `style="width:${size}"` : ''} aria-hidden="true"><b>${esc(typeof m.num === 'number' ? String(m.num).padStart(2, '0') : m.num)}</b></span>` : `<span class="cover" ${size ? `style="width:${size}"` : ''} aria-hidden="true"><b>FM</b></span>`;
const thumbHTML = (r, m) => r.yt ? `<img class="thumb" src="${thumb(r.yt)}" alt="" loading="lazy" data-fallback="${m ? m.id : ''}">` : coverHTML(m, '38px');
/* Genre add-ons (data/genres.json): extra soundtrack groups, added after V6's own or leading where V6 asks (End Credits → Enigma). */
function mergeGenres(g) {
  LIB.fm.push(...g.fm);
  for (const m of LIB.modes) { m.fm = [...(g.lead?.[m.id] || []), ...(m.fm || []), ...(g.add?.[m.id] || [])]; }
}
/* A temporary YouTube playlist from up to 50 video ids; no sign-in needed. */
const ytPlaylist = ids => 'https://www.youtube.com/watch_videos?video_ids=' + [...new Set(ids.map(id => REF[id]?.r.yt).filter(Boolean))].slice(0, 50).join(',');
const playlistLink = (ids, label) => ids.length ? `<a class="btn pl" href="${ytPlaylist(ids)}" target="_blank" rel="noopener">${ICON.ext} ${esc(label)}</a>` : '';
/* ---------- playlist versions ----------
   Every cue list ('cues:m08') and soundtrack group ('fm:11') can have saved versions v1, v2, … in S.lists.
   New version = a fresh order of the same songs, saved alongside; nothing is overwritten. No versions = the default order. */
const listPool = key => { const [k, id] = key.split(':');
  if (k === 'cues' && id === 'anytime') return [...LIB.modes.filter(m => m.anytime), ...ACTMODES].flatMap(m => m.refs.filter(r => r.yt).map(r => r.id));
  if (k === 'cues') { const m = byId(id); return m ? m.refs.filter(r => r.yt).map(r => r.id) : []; }
  const f = LIB.fm.find(f => String(f.num) === id); return f ? f.tracks.filter(t => t.yt).map(t => t.id) : []; };
const listName = key => { const [k, id] = key.split(':'); return k === 'cues' ? (id === 'anytime' ? 'Any time' : byId(id)?.name || id) + ' cues' : (LIB.fm.find(f => String(f.num) === id)?.name || id); };
const verLabel = v => 'v' + v.n + (v.name ? ' · ' + v.name : '');
function curVersion(key) { const L = S.lists[key]; return L && L.versions.length ? (L.versions.find(v => v.n === L.cur) || L.versions[L.versions.length - 1]) : null; }
function listIds(key) { const pool = listPool(key), v = curVersion(key); if (!v) return pool;
  const ids = v.ids.filter(id => pool.includes(id)); return [...ids, ...pool.filter(id => !ids.includes(id))]; }
function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function newVersion(key) {
  const L = (S.lists[key] ||= { cur: 0, versions: [] }), pool = listPool(key);
  if (!L.versions.length) L.versions.push({ n: 1, name: 'Original', ids: pool, at: Date.now() });
  const prev = listIds(key); let ids = shuffled(pool); for (let i = 0; i < 5 && pool.length > 1 && ids.join() === prev.join(); i++) ids = shuffled(pool);
  const n = Math.max(...L.versions.map(v => v.n)) + 1; L.versions.push({ n, name: '', ids, at: Date.now() }); L.cur = n; save(); return n;
}
function versionBar(key) { const L = S.lists[key], vs = L?.versions || [];
  return `<div class="vbar"><label class="mono">Playlist <select data-ver="${key}" aria-label="Playlist version for ${esc(listName(key))}">${vs.length ? vs.map(v => `<option value="${v.n}" ${v.n === curVersion(key).n ? 'selected' : ''}>${esc(verLabel(v))}</option>`).join('') : '<option>v1 · Original</option>'}</select></label>
    <button class="btn" data-newver="${key}" title="Make a new order and save it as the next version">↻ New version</button></div>`; }
function queueFor(m) { const pins = S.pins[m.id] || []; const ids = listIds('cues:' + m.id); return [...ids.filter(id => pins.includes(id)), ...ids.filter(id => !pins.includes(id))]; }

/* ---------- plays and streaks ---------- */
function plays(id, from, to = dayKey()) { let n = 0; for (const [k, d] of Object.entries(S.days)) if (k >= from && k <= to) n += (id ? d.plays?.[id] : Object.values(d.plays || {}).reduce((a, b) => a + b, 0)) || 0; return n; }
function weekStart() { const d = logicalToday(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); }
const monthStart = () => dayKey().slice(0, 8) + '01';
function playStats(id) { return { day: plays(id, dayKey()), week: plays(id, weekStart()), month: plays(id, monthStart()), all: plays(id, '0000') }; }
function activeOn(k, id) { const d = S.days[k]; if (!d) return false; if (id) return (d.plays?.[id] || 0) > 0; return Object.keys(d.blocks || {}).length > 0 || Object.values(d.plays || {}).some(n => n > 0); }
function streak(id) { let n = 0, off = activeOn(dayKey(), id) ? 0 : -1; while (activeOn(dayKey(off), id)) { n++; off--; } return n; }
function blockWeekPlays(m) { return m.refs.reduce((a, r) => a + plays(r.id, weekStart()), 0); }
function addPlay(id) { const d = day(); d.plays ||= {}; d.plays[id] = (d.plays[id] || 0) + 1; save(); renderLeft(); renderRight(); renderPlayer(); if (UI.open) refreshRows(); }

/* ---------- LEFT: timetable ---------- */
function tally() { const v = Object.values(day().blocks); return { done: v.filter(x => x === 'done').length, min: v.filter(x => x === 'min').length, rest: v.filter(x => x === 'rest').length }; }
function renderLeft() {
  const live = currentMode(), t = tally(), st = streak(), pd = plays(null, dayKey());
  const row = m => {
    const s = day().blocks[m.id];
    return `<li class="${m === live ? 'now' : ''} ${UI.open === m.id && UI.view === 'block' ? 'sel' : ''}"><button data-go="${m.id}">${coverHTML(m)}
      <span><span class="n">${esc(m.name)}</span><span class="sub">${m.anytime ? 'Any time' : fmt(startOf(m))} · ${m.refs.length} cues${m === live ? ' · now' : ''}</span></span>
      <span class="st ${s || ''}">${s === 'done' ? 'Done' : s === 'min' ? 'Minimum' : s === 'rest' ? 'Rested' : ''}</span></button></li>`;
  };
  let now = '';
  if (live) { const n = nextMode(live), left = n ? startOf(n) - nowMin() : null;
    now = `<button class="nowcard" data-go="${live.id}">${coverHTML(live)}<span><span class="rec live">Now${left != null ? ` · ${left} min left` : ''}</span><span class="n">${esc(live.name)}</span><span class="mono muted">${esc(S.ifthen[live.id] || live.ifthen)}</span></span></button>`;
  } else { const f = scheduled()[0]; now = `<div class="nowcard">${coverHTML({ kind: 'rest', num: 'Zz' })}<span><span class="rec">Sleep</span><span class="n">Recovery</span><span class="mono muted">Tomorrow opens with ${esc(f.name)} at ${fmt(startOf(f))}.</span></span></div>`; }
  $('#left').innerHTML = `<div class="tt-head"><h1>Today</h1>
    <div class="mono muted">${logicalToday().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <div class="chips"><span class="chip streak">${st}-day streak</span><span class="chip">Done ${t.done}</span><span class="chip">Minimum ${t.min}</span><span class="chip">Rested ${t.rest}</span><span class="chip">${pd} play${pd === 1 ? '' : 's'} today</span></div></div>
    ${now}
    <div class="tt-sec">Timetable</div><ul class="tt">${scheduled().map(row).join('')}<li><button disabled style="cursor:default">${coverHTML({ kind: 'rest', num: 'Zz' })}<span><span class="n">Sleep</span><span class="sub">${fmt(SLEEP)}</span></span></button></li></ul>
    <div class="tt-sec">Any time</div><ul class="tt">${LIB.modes.filter(m => m.anytime).map(row).join('')}${ACTMODES.map(row).join('')}</ul>`;
}

/* ---------- MIDDLE ---------- */
function trackRows(ids, opts = {}) {
  return `<table class="tracks"><thead><tr><th class="num">#</th><th>Title</th>${opts.block ? '<th class="hide-s">Block</th>' : ''}<th class="hide-s">Match</th><th class="hide-s">This week</th><th class="hide-s">Moment</th><th><span class="sr" style="position:absolute;left:-999px">Pin</span></th></tr></thead><tbody>
  ${ids.map((id, i) => { const { r, mode } = REF[id]; const mk = S.marks[id] || {}; const pinned = mode && (S.pins[mode.id] || []).includes(id);
    return `<tr class="row ${UI.cur === id ? 'playing' : ''}" data-row="${id}"><td class="num">${i + 1}</td>
      <td><button class="ttl" data-play="${id}" ${r.yt ? '' : 'disabled'} aria-label="Play ${esc(r.title)}: ${esc(r.scene)}">${thumbHTML(r, mode)}<span><span class="t1">${esc(r.title)}</span><span class="t2">${esc(r.scene)}</span></span></button></td>
      ${opts.block ? `<td class="c hide-s">${mode ? esc(mode.name) : esc(REF[id].fm?.name || '')}</td>` : ''}
      <td class="c hide-s ${isDirect(r.status) ? 'ok' : ''}">${esc((r.status || '').split(/[;/]/)[0])}</td>
      <td class="c hide-s" data-wk="${id}">${plays(id, weekStart()) || '—'}</td>
      <td class="c hide-s">${mk.s != null ? fromSec(mk.s) + (mk.e != null ? '–' + fromSec(mk.e) : '') : '—'}</td>
      <td>${REF[id].kind === 'track' ? `<a class="pinbtn sp" href="${spotifyURL(r)}" target="_blank" rel="noopener" aria-label="Open ${esc(r.title)} in Spotify" title="Open in Spotify">${ICON.spotify}</a>` : ''}${mode && REF[id].kind === 'scene' && !mode.act ? `<button class="pinbtn" data-pin="${id}" aria-pressed="${!!pinned}" aria-label="${pinned ? 'Unpin' : 'Pin to rotation'}" title="${pinned ? 'Pinned' : 'Pin to rotation'}">${ICON.pin}</button>` : ''}</td></tr>`; }).join('')}
  </tbody></table>`;
}
function refreshRows() { document.querySelectorAll('.tracks tr.row').forEach(tr => { tr.classList.toggle('playing', tr.dataset.row === UI.cur); const w = $('[data-wk]', tr); if (w) w.textContent = plays(w.dataset.wk, weekStart()) || '—'; }); }

function renderMid() {
  const mid = $('#mid');
  if (UI.view === 'library') return mid.innerHTML = renderLibrary();
  if (UI.view === 'activate') return mid.innerHTML = renderActivate();
  const m = byId(UI.open); if (!m) return mid.innerHTML = '';
  const live = currentMode(), isLive = m === live, n = !m.anytime ? nextMode(m) : null;
  const end = n ? startOf(n) : (m.anytime ? null : SLEEP), left = isLive && end ? end - nowMin() : null;
  const st = day().blocks[m.id], q = queueFor(m);
  const fm = (m.fm || []).map(k => LIB.fm.find(f => f.num === k)).filter(Boolean);
  mid.style.setProperty('--tint', TINT[m.kind] || TINT.work);
  mid.innerHTML = `<button class="btn back" data-act="home">${ICON.back} Today</button>
  <section class="hero">${coverHTML(m)}<div>
    <div class="kick">${isLive ? `<span class="rec live">Now${left != null ? ` · ${left} min left` : ''}</span> · ` : ''}Scene ${esc(String(m.num).padStart(2, '0'))} · ${m.anytime ? 'Any time' : fmt(startOf(m)) + (end ? '–' + fmt(end) : '')}</div>
    <h1>${esc(m.name)}</h1><p class="state">${esc(m.state)}</p>
    <div class="meta">${m.refs.length} cues · ${(S.pins[m.id] || []).length} pinned · ${blockWeekPlays(m)} plays this week</div></div></section>
  <div class="actions">
    <button class="bigplay" data-act="play-block" aria-label="Play ${esc(m.name)} cues">${ICON.play}</button>
    <button class="ghosticon" data-act="shuffle-block" aria-label="Play a random cue" title="Random cue">${ICON.shuffle}</button>
    ${m.act ? '' : `<div class="seg" role="group" aria-label="How did this block go">
      <button data-out="done" aria-pressed="${st === 'done'}">Done</button><button data-out="min" aria-pressed="${st === 'min'}">Minimum</button><button data-out="rest" aria-pressed="${st === 'rest'}">Rested</button></div>`}
    <button class="ghosticon" data-act="share-block" aria-label="Share this block" title="Share this block">${ICON.share}</button>
  </div>
  <div class="ifthen"><div contenteditable="true" data-edit="ifthen" data-mode="${m.id}" role="textbox" aria-label="Your action for this block">${esc(S.ifthen[m.id] || m.ifthen)}</div></div>
  <p class="hint">Your action for this block. Tap to rewrite it. Watch a cue if it helps, then do this.</p>
  ${m.act ? actBody(m.act) : ''}
  ${q.length ? versionBar('cues:' + m.id) : ''}
  <div class="tbl">${q.length ? trackRows(q) : '<p class="empty">No playable cues here.</p>'}</div>
  ${q.length ? `<div class="row2 plrow">${playlistLink(q, 'Open cues as YouTube playlist')}</div>` : ''}
  ${fm.length ? `<h2 class="sect">Soundtrack</h2>${fm.map(f => { const ids = listIds('fm:' + f.num);
    return `<h3 class="genre">${esc(f.name)} <span class="mono muted">${ids.length} songs</span></h3>${versionBar('fm:' + f.num)}<div class="tbl">${trackRows(UI.all?.[f.num] ? ids : ids.slice(0, 6))}</div>${ids.length > 6 ? `<button class="linkbtn" data-allfm="${f.num}">${UI.all?.[f.num] ? 'Show fewer' : 'Show all ' + ids.length}</button>` : ''}<div class="row2 plrow">${playlistLink(ids, 'Open ' + f.name + ' as YouTube playlist')}</div>`; }).join('')}` : ''}
  ${m.do ? `<div class="about"><div><span class="k">What I do</span><span>${esc(m.do)}</span></div><div><span class="k">Dharma</span><span>${esc(m.dharma)}</span></div>${n ? `<div><span class="k">Next</span><span>${esc(n.name)} <span class="mono muted">at ${fmt(startOf(n))}</span></span></div>` : ''}</div>` : ''}`;
}
function renderLibrary() {
  const q = UI.q.toLowerCase().trim();
  if (!q) return `<section class="hero"><div><div class="kick">Library</div><h1>Search</h1><p class="state">${Object.values(REF).filter(x => x.kind === 'scene').length} scenes and ${LIB.fm.reduce((a, f) => a + f.tracks.length, 0)} songs. Type a film, a scene or a word like “realization”.</p></div></section>`;
  const words = q.split(/\s+/);
  const hit = x => { const s = (x.r.title + ' ' + x.r.scene + ' ' + (x.mode?.name || '')).toLowerCase(); return words.every(w => s.includes(w)); };
  const sc = Object.keys(REF).filter(id => REF[id].kind === 'scene' && REF[id].r.yt && hit(REF[id]));
  const tr = Object.keys(REF).filter(id => REF[id].kind === 'track' && REF[id].r.yt && hit(REF[id]));
  return `<section class="hero"><div><div class="kick">Library</div><h1>“${esc(UI.q)}”</h1><p class="meta">${sc.length} scene${sc.length === 1 ? '' : 's'} · ${tr.length} song${tr.length === 1 ? '' : 's'}</p></div></section>
    ${sc.length ? `<h2 class="sect">Scenes</h2><div class="tbl">${trackRows(sc.slice(0, 80), { block: true })}</div>` : ''}
    ${tr.length ? `<h2 class="sect">Songs</h2><div class="tbl">${trackRows(tr.slice(0, 60), { block: true })}</div>` : ''}
    ${!sc.length && !tr.length ? `<p class="note muted">Nothing matches. Try a film title, a composer, or fewer words.</p>` : ''}`;
}
function actBody(a) {
  let b = '<div class="note">';
  if (a.sort) { const pick = UI.sort[a.id]; b += `<h3 class="sect" style="margin:16px 0 8px">${esc(a.sort.question)}</h3><div class="sorter">${a.sort.options.map((o, i) => `<button class="btn" data-sort="${a.id}" data-i="${i}" aria-pressed="${pick === i}">${esc(o.label)}</button>`).join('')}</div>`;
    if (pick != null) { const o = a.sort.options[pick]; b += `<div class="answer"><strong>${esc(o.means)}.</strong> ${esc(o.do)}</div>`; }
    b += `<p class="mono muted">${esc(a.guard)}</p>`; }
  if (a.table) b += `<table class="plain"><thead><tr>${a.tableHead.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${a.table.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  if (a.steps) b += `<ol>${a.steps.map(([k, v]) => `<li><strong>${esc(k)}.</strong> ${esc(v)}</li>`).join('')}</ol>`;
  return b + '</div>';
}
function renderActivate() {
  return `<section class="hero" style="--tint:${TINT.anytime}"><div><div class="kick">Any time</div><h1>Activate</h1><p class="state">Switch in when the moment asks for it, act, then return to calm.</p></div></section>
  <h2 class="sect" style="margin:16px 0 6px">Any-time playlist</h2>${versionBar('cues:anytime')}<div class="row2 plrow">${playlistLink(listIds('cues:anytime'), 'Open any-time cues as YouTube playlist')}</div>
  <div class="tbl"><ul class="tt">${[...LIB.modes.filter(m => m.anytime), ...ACTMODES].map(m => `<li><button data-go="${m.id}">${coverHTML(m)}<span><span class="n">${esc(m.name)}</span><span class="sub">${esc(m.state)}</span></span></button></li>`).join('')}</ul></div>
  <details class="ad" open><summary><div><h2>Navigation loop</h2><div class="when">For a decision, a rejection or a crossroads.</div></div></summary>
    <ol class="loop">${ACT.loop.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <table class="plain"><thead><tr><th>Gita</th><th>Practical navigation</th></tr></thead><tbody>${ACT.gita.map(([v, t]) => `<tr><td class="mono">${esc(v)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>
    <p class="mono muted">Personal paraphrases, not quotations.</p></details>
  <details class="ad"><summary><div><h2>Same person, appropriate response</h2><div class="when">Avatar-inspired ways to respond.</div></div></summary>
    <table class="plain"><thead><tr><th>Inspiration</th><th>When</th><th>Response</th></tr></thead><tbody>${ACT.avatars.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}

/* ---------- RIGHT: now playing ---------- */
function renderRightShell() {
  $('#right').innerHTML = `<div class="rp"><div class="rp-top"><h2 id="rp-title">Now playing</h2><button class="ghosticon" data-act="panel" aria-label="Close panel">${ICON.x}</button></div>
    <div class="video" id="video"><div class="ph" id="ph">Pick a cue to preview it here.</div><div id="yt" hidden></div></div><div id="rp-info"></div></div>`;
}
function renderRight() {
  const info = $('#rp-info'); if (!info) return;
  const m = UI.cur ? REF[UI.cur].mode : byId(UI.open);
  $('#rp-title').textContent = m ? m.name : (REF[UI.cur]?.fm?.name || 'Now playing');
  if (!UI.cur) {
    const st = streak();
    info.innerHTML = `<div class="card"><h4>Your week</h4>${weekGrid()}<div class="streakline">${st}-day streak · ${plays(null, weekStart())} plays this week</div></div>
      ${m && m.do ? `<div class="card"><h4>About this block</h4><p style="margin:0 0 8px">${esc(m.do)}</p><p class="muted" style="margin:0">${esc(m.dharma)}</p></div>` : ''}`;
    return;
  }
  const { r, mode } = REF[UI.cur], ps = playStats(UI.cur), mk = S.marks[UI.cur] || {}, rs = streak(UI.cur);
  const helped = Object.values(S.days).flatMap(d => d.cues || []).filter(c => c.ref === UI.cur);
  const pinned = mode && (S.pins[mode.id] || []).includes(UI.cur);
  info.innerHTML = `<h3>${esc(r.title)}</h3><p class="scene">${esc(r.scene)}</p>
    <div class="row2">${mode && !mode.act && REF[UI.cur].kind === 'scene' ? `<button class="btn" data-pin="${UI.cur}" aria-pressed="${!!pinned}">${pinned ? 'Pinned' : 'Pin to rotation'}</button>` : ''}
      <a class="btn" href="${ytWatch(r.yt, mk.s)}" target="_blank" rel="noopener" data-ytlink="${UI.cur}">Open on YouTube</a>
      ${REF[UI.cur].kind === 'track' ? `<a class="btn" href="${spotifyURL(r)}" target="_blank" rel="noopener">Open in Spotify</a>` : ''}</div>
    <div class="card"><h4>Plays</h4><div class="stats"><div><b>${ps.day}</b><span>Today</span></div><div><b>${ps.week}</b><span>Week</span></div><div><b>${ps.month}</b><span>Month</span></div><div><b>${ps.all}</b><span>All time</span></div></div>
      ${weekGrid(UI.cur)}<div class="streakline">${rs ? `${rs}-day streak on this cue` : 'No streak on this cue yet'}</div></div>
    <div class="card"><h4>Useful moment</h4><div class="marks">From <input aria-label="Start (m:ss)" data-mark="s" placeholder="0:00" value="${fromSec(mk.s)}"> to <input aria-label="End (m:ss)" data-mark="e" placeholder="1:30" value="${fromSec(mk.e)}">
      <button class="btn" data-act="mark-now">Set start here</button></div><p class="mono muted" style="margin:8px 0 0">Plays start and stop at these marks. Aim for 5–90 seconds.</p></div>
    <div class="card"><h4>Did it help you start?</h4><div class="row2"><button class="btn" data-helped="1">Yes</button><button class="btn" data-helped="0">Not really</button>
      <span class="mono muted">${helped.filter(c => c.helped).length} yes · ${helped.filter(c => !c.helped).length} no</span></div></div>
    ${mode && (mode.do || mode.ifthen) ? `<div class="card"><h4>Then do this</h4><p style="margin:0">${esc(S.ifthen[mode.id] || mode.ifthen)}</p></div>` : ''}`;
}
function weekGrid(id) {
  const ws = weekStart(), d0 = new Date(ws + 'T12:00'); let h = '<div class="week">';
  for (let i = 0; i < 7; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); const k = ymd(d); h += `<i class="${activeOn(k, id) ? 'on' : ''}" title="${k}">${'MTWTFSS'[i]}</i>`; }
  return h + '</div>';
}

/* ---------- PLAYER ---------- */
function renderPlayer() {
  const cur = UI.cur && REF[UI.cur], m = cur?.mode || byId(UI.open) || currentMode();
  const pinned = cur && cur.mode && (S.pins[cur.mode.id] || []).includes(UI.cur);
  $('#player').innerHTML = `<div class="np">${cur ? thumbHTML(cur.r, cur.mode) : coverHTML(m || { kind: 'rest', num: 'Zz' }, '38px')}
      <button class="open" data-act="panel-open" data-cue="${cur ? UI.cur : ''}"><span class="t1">${cur ? esc(cur.r.title) : m ? esc(m.name) : 'Sleep'}</span><span class="t2">${cur ? esc(cur.r.scene) : m ? 'Press play for a cue' : 'Recovery'}</span></button>
      ${cur && cur.mode && cur.kind === 'scene' && !cur.mode.act ? `<button class="pinbtn" data-pin="${UI.cur}" aria-pressed="${!!pinned}" aria-label="${pinned ? 'Unpin' : 'Pin'}">${ICON.pin}</button>` : ''}</div>
    <div class="ctrl"><div class="btns">
      <button class="ghosticon side" data-act="shuffle" aria-pressed="${UI.shuffle}" aria-label="Shuffle">${ICON.shuffle}</button>
      <button class="ghosticon" data-act="prev" aria-label="Previous cue">${ICON.prev}</button>
      <button class="pp" data-act="toggle" aria-label="${YTP.playing ? 'Pause' : 'Play'}">${YTP.playing ? ICON.pause : ICON.play}</button>
      <button class="ghosticon" data-act="next" aria-label="Next cue">${ICON.next}</button>
      <button class="ghosticon side" data-act="repeat" aria-pressed="${UI.repeat}" aria-label="Repeat the moment">${ICON.repeat}</button></div>
      <div class="bar"><span id="t0">0:00</span><span class="track"><span class="fill" id="fill"></span></span><span id="t1">${cur && S.marks[UI.cur]?.e != null ? fromSec(S.marks[UI.cur].e - (S.marks[UI.cur].s || 0)) : '0:00'}</span></div></div>
    <div class="pr"><span class="mono muted">${cur ? playStats(UI.cur).week + ' this week' : ''}</span>
      ${cur ? `<a class="ghosticon" href="${ytWatch(cur.r.yt, S.marks[UI.cur]?.s)}" target="_blank" rel="noopener" data-ytlink="${UI.cur}" aria-label="Open on YouTube">${ICON.ext}</a>` : ''}
      <button class="ghosticon" data-act="panel" aria-pressed="${UI.right}" aria-label="Now playing panel">${ICON.panel}</button></div>`;
}

/* ---------- YouTube ---------- */
const YTP = { api: null, player: null, ready: false, playing: false, counted: false, failed: false, loading: false };
function loadYT() {
  if (YTP.api || YTP.loading) return; YTP.loading = true;
  window.onYouTubeIframeAPIReady = () => { YTP.api = window.YT; YTP.loading = false; YTP.failed = false; if (UI.cur) startCue(UI.cur, true); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { YTP.failed = true; YTP.loading = false; showFallback(); };
  document.head.appendChild(s);
  // Slow network: offer the YouTube link after 6 s. If the API still arrives, onYouTubeIframeAPIReady clears this.
  setTimeout(() => { if (!YTP.api) { YTP.failed = true; showFallback(); } }, 6000);
}
function showFallback() {
  if (!UI.cur || YTP.api) return; const { r } = REF[UI.cur];
  $('#yt').hidden = true; const ph = $('#ph'); ph.hidden = false;
  ph.innerHTML = `<span>The preview can’t load here.<br><a href="${ytWatch(r.yt, S.marks[UI.cur]?.s)}" target="_blank" rel="noopener" data-ytlink="${UI.cur}">Open this cue on YouTube</a></span>`;
}
function startCue(id, autoplay = true) {
  UI.cur = id; YTP.counted = false; const { r, mode } = REF[id];
  if (mode && !UI.open) openBlock(mode.id, false);
  if (window.matchMedia('(max-width: 1099px)').matches) setRight(true);
  renderRight(); renderPlayer(); refreshRows();
  const mk = S.marks[id] || {};
  if (!YTP.api) { $('#ph').hidden = false; $('#ph').textContent = 'Loading preview…'; loadYT(); if (YTP.failed) showFallback(); return; }
  $('#ph').hidden = true; $('#yt').hidden = false;
  const opts = { videoId: r.yt, startSeconds: mk.s || 0, ...(mk.e ? { endSeconds: mk.e } : {}) };
  if (YTP.player && YTP.ready) { autoplay ? YTP.player.loadVideoById(opts) : YTP.player.cueVideoById(opts); return; }
  YTP.player = new YTP.api.Player('yt', { videoId: r.yt, playerVars: { autoplay: autoplay ? 1 : 0, rel: 0, playsinline: 1, modestbranding: 1, start: mk.s || 0, ...(mk.e ? { end: mk.e } : {}) },
    events: { onReady: () => { YTP.ready = true; }, onStateChange: onState, onError: () => toast('This video can’t play here. Try Open on YouTube.') } });
}
function onState(e) {
  const S_ = YTP.api.PlayerState;
  YTP.playing = e.data === S_.PLAYING; renderPlayerButton();
  if (e.data === S_.PLAYING && !YTP.counted) { YTP.counted = true; addPlay(UI.cur); }
  if (e.data === S_.ENDED) {
    YTP.counted = false; // pressing play again after the end is a new play
    const mk = S.marks[UI.cur] || {};
    if (UI.repeat) { YTP.counted = false; YTP.player.seekTo(mk.s || 0, true); YTP.player.playVideo(); return; }
    const m = REF[UI.cur].mode; if (m) toast('Now: ' + (S.ifthen[m.id] || m.ifthen));
  }
}
function renderPlayerButton() { const b = $('.pp'); if (b) { b.innerHTML = YTP.playing ? ICON.pause : ICON.play; b.setAttribute('aria-label', YTP.playing ? 'Pause' : 'Play'); } }
setInterval(() => {
  if (!YTP.player || !YTP.ready || !UI.cur || typeof YTP.player.getCurrentTime !== 'function') return;
  const mk = S.marks[UI.cur] || {}, t = YTP.player.getCurrentTime() || 0, dur = YTP.player.getDuration() || 0;
  const s = mk.s || 0, e = mk.e || dur, len = Math.max(1, e - s);
  const f = $('#fill'); if (f) f.style.width = Math.min(100, Math.max(0, (t - s) / len * 100)) + '%';
  const a = $('#t0'), b = $('#t1'); if (a) a.textContent = fromSec(Math.max(0, t - s)); if (b && e) b.textContent = fromSec(len);
}, 500);
function step(dir) {
  const m = (UI.cur && REF[UI.cur].mode) || byId(UI.open) || currentMode(); if (!m) return;
  const q = UI.cur && REF[UI.cur].kind === 'track' ? listIds('fm:' + REF[UI.cur].fm.num) : queueFor(m); if (!q.length) return;
  let i = q.indexOf(UI.cur);
  i = UI.shuffle ? Math.floor(Math.random() * q.length) : (i + dir + q.length) % q.length;
  startCue(q[i]);
}

/* ---------- resizable panes (device setting, not synced) ---------- */
const UIKEY = 'ssp.ui', PANE = { lw: [180, 420, 240], rw: [240, 720, 304] }; // min, max, default
let UIP = {}; try { UIP = JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) {}
function setPane(k, px, store = true) {
  const [lo, hi] = PANE[k], other = k === 'lw' ? (UI.right ? UIP.rw || PANE.rw[2] : 0) : UIP.lw || PANE.lw[2];
  const room = innerWidth - other - 360; // keep at least ~340 px for the block in the middle
  px = Math.round(Math.max(lo, Math.min(hi, room, px)));
  UIP[k] = px; $('#app').style.setProperty('--' + k, px + 'px');
  const el = $(k === 'lw' ? '#rz-left' : '#rz-right'); el.setAttribute('aria-valuenow', px); el.setAttribute('aria-valuemin', lo); el.setAttribute('aria-valuemax', hi);
  if (store) try { localStorage.setItem(UIKEY, JSON.stringify(UIP)); } catch (e) {}
}
function initResizers() {
  for (const k of ['lw', 'rw']) if (UIP[k]) setPane(k, UIP[k], false);
  for (const [id, k] of [['#rz-left', 'lw'], ['#rz-right', 'rw']]) {
    const h = $(id);
    h.addEventListener('pointerdown', e => { e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('resizing');
      const box = $('#app').getBoundingClientRect();
      const move = ev => setPane(k, k === 'lw' ? ev.clientX - box.left - 6.5 : box.right - 6.5 - ev.clientX);
      const up = () => { h.removeEventListener('pointermove', move); h.classList.remove('drag'); document.body.classList.remove('resizing'); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up, { once: true }); h.addEventListener('pointercancel', up, { once: true }); });
    h.addEventListener('keydown', e => { const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (!d) return; e.preventDefault(); setPane(k, (UIP[k] || PANE[k][2]) + (k === 'lw' ? d : -d)); });
    h.addEventListener('dblclick', () => { delete UIP[k]; $('#app').style.removeProperty('--' + k); try { localStorage.setItem(UIKEY, JSON.stringify(UIP)); } catch (e) {} toast('Size reset'); });
  }
}

/* ---------- open / close ---------- */
function setRight(on) { UI.right = on; $('#app').dataset.right = on; }
function openBlock(id, push = true) {
  UI.open = id; UI.view = 'block'; $('#app').dataset.open = 'true';
  if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  renderLeft(); renderMid(); renderRight(); renderPlayer(); $('#mid').scrollTop = 0;
}
function goHome(push = true) {
  UI.open = null; UI.view = 'block'; $('#app').dataset.open = 'false';
  if (push && location.hash) history.pushState(null, '', location.pathname + location.search);
  renderLeft(); renderPlayer();
}
function showView(v) { UI.view = v; if (!UI.open) UI.open = currentMode()?.id || 'm16'; $('#app').dataset.open = 'true'; renderLeft(); renderMid(); $('#mid').scrollTop = 0; }

/* ---------- share (card + read-only link) ---------- */
const b64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
function shareURL(payload) { return location.origin + location.pathname + '?s=' + b64(payload); }
function dayPayload() { const helped = (day().cues || []).filter(c => c.helped).map(c => c.ref).reverse();
  const order = [...new Set([...helped, ...Object.entries(day().plays || {}).sort((a, b) => b[1] - a[1]).map(([id]) => id)])];
  const top = order.slice(0, 4).map(id => { const r = REF[id]?.r, mk = S.marks[id] || {}; return r ? [r.title, r.scene, r.yt, mk.s ?? null, mk.e ?? null] : null; }).filter(Boolean);
  const o = outcome(); return { v: 1, t: 'day', d: dayKey(), b: day().blocks, p: plays(null, dayKey()), s: streak(), c: top, h: o.helped.length, l: acosLine(o) }; }
/* the day's outcome: which blocks you showed up for and which cues helped you start */
function outcome() {
  const d = day(), logged = scheduled().filter(m => d.blocks[m.id]).map(m => ({ m, s: d.blocks[m.id] }));
  const helped = (d.cues || []).filter(c => c.helped && REF[c.ref]).map(c => REF[c.ref]);
  return { logged, total: scheduled().length, helped };
}
/* one honest line in Jay's ACOS voice: notice something real, then land it; no hype */
function acosLine(o) {
  const n = o.logged.length;
  if (!n) return 'Nothing logged yet today. The next block is a clean start, so I’ll just begin that one.';
  const mins = o.logged.filter(x => x.s === 'min').length, rests = o.logged.filter(x => x.s === 'rest').length;
  let s = `I showed up for ${n} of ${o.total} blocks today${mins > n / 2 ? ', mostly the minimum version, which still counts' : ''}.`;
  const h = o.helped[o.helped.length - 1];
  if (h) s += ` What actually helped me start: ${h.r.scene} before ${h.mode.name}.`;
  else if (rests) s += ' I rested when I needed to, and that counts too.';
  s += h ? ' So that one stays in the rotation tomorrow.' : n >= o.total / 2 ? ' So tomorrow I’ll keep the same order.' : ' Tomorrow I’ll start with the first block and see what follows.';
  return s;
}
function blockPayload(m) { const ids = (S.pins[m.id] || []).length ? S.pins[m.id] : queueFor(m).slice(0, 3);
  return { v: 1, t: 'block', m: m.id, f: S.ifthen[m.id] || m.ifthen, c: ids.map(id => { const r = REF[id].r, mk = S.marks[id] || {}; return [r.title, r.scene, r.yt, mk.s ?? null, mk.e ?? null]; }) }; }
let cardStyle = 'minimal';
async function drawCard(cv) {
  try { await document.fonts.ready; } catch (e) {}
  const W = 1080, H = 1350, x = cv.getContext('2d'); cv.width = W; cv.height = H;
  if (cardStyle === 'minimal') return drawMinimal(x, W, H);
  const ink = '#15171C', bg = cardStyle === 'slate' ? '#FFFFFF' : '#FFE55A';
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // clapper band
  x.save(); x.beginPath(); x.rect(60, 60, W - 120, 90); x.clip(); x.fillStyle = bg; x.fillRect(60, 60, W - 120, 90); x.fillStyle = ink;
  for (let i = -200; i < W; i += 110) { x.beginPath(); x.moveTo(i, 150); x.lineTo(i + 55, 150); x.lineTo(i + 125, 60); x.lineTo(i + 70, 60); x.fill(); }
  x.restore(); x.lineWidth = 6; x.strokeStyle = ink; x.strokeRect(60, 60, W - 120, H - 120); x.beginPath(); x.moveTo(60, 150); x.lineTo(W - 60, 150); x.stroke();
  const t = tally(), st = streak(), pd = plays(null, dayKey());
  x.fillStyle = ink; x.font = '500 30px "JetBrains Mono", monospace';
  x.fillText(logicalToday().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), 110, 230);
  x.font = '700 200px Fraunces, Georgia, serif'; x.fillText(String(st), 104, 450);
  x.font = '600 58px Fraunces, Georgia, serif'; x.fillText(st === 1 ? 'day streak' : 'day streak', 110 + x.measureText('').width, 530);
  const rows = [['Done', t.done], ['Minimum version', t.min], ['Rested', t.rest], ['Cues played', pd]];
  rows.forEach(([k, v], i) => { const y = 660 + i * 92; x.font = '500 44px Fraunces, Georgia, serif'; x.fillText(k, 110, y); x.font = '700 50px "JetBrains Mono", monospace'; const w = x.measureText(String(v)).width; x.fillText(String(v), W - 110 - w, y); x.fillRect(110, y + 26, W - 220, 2); });
  // week strip
  const ws = new Date(weekStart() + 'T12:00'), sz = 96, gap = 20, x0 = 110;
  for (let i = 0; i < 7; i++) { const d = new Date(ws); d.setDate(ws.getDate() + i); const on = activeOn(ymd(d)); const px = x0 + i * (sz + gap);
    x.fillStyle = on ? ink : bg; x.fillRect(px, 1040, sz, sz); x.strokeStyle = ink; x.lineWidth = 3; x.strokeRect(px, 1040, sz, sz);
    x.fillStyle = on ? bg : ink; x.font = '500 30px "JetBrains Mono", monospace'; x.fillText('MTWTFSS'[i], px + 38, 1100); }
  x.fillStyle = ink; x.font = '500 28px "JetBrains Mono", monospace'; x.fillText('Superstar Patterns · I am already him', 110, 1225);
}
function rrect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function wrap(x, text, X, Y, maxW, lh) { let line = '', y = Y; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { x.fillText(line, X, y); line = w; y += lh; } else line = t; } if (line) x.fillText(line, X, y); return y; }
/* Minimal: soft grey ground, the day's blocks as a stack of cards, the outcome and one ACOS line */
function drawMinimal(x, W, H) {
  const ink = '#15171C', o = outcome(), FILL = { work: '#E7E7E7', life: '#FFE55A', rest: '#DDEEFA', anytime: '#FAD4D2' };
  x.fillStyle = '#F3F3F3'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#6B6E76'; x.font = '500 26px "JetBrains Mono", monospace';
  x.fillText(logicalToday().toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase(), 70, 90);
  const mid = 'MY DAY IN MODES'; x.fillText(mid, (W - x.measureText(mid).width) / 2, 90);
  const r = 'FUTURE SELF OS'; x.fillText(r, W - 70 - x.measureText(r).width, 90);
  // stack: up to 5 logged blocks, last one on top
  const cards = o.logged.slice(-5), cw = 560, ch = 330, cx = W / 2, cy = 500;
  const status = { done: 'DONE', min: 'MINIMUM', rest: 'RESTED' };
  if (!cards.length) { x.strokeStyle = '#C9CBD0'; x.setLineDash([14, 10]); x.lineWidth = 3; rrect(x, cx - cw / 2, cy - ch / 2, cw, ch, 22); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#6B6E76'; x.font = '500 34px Fraunces, Georgia, serif'; const t = 'Your first block goes here'; x.fillText(t, cx - x.measureText(t).width / 2, cy + 10); }
  cards.forEach((c, i) => { const k = cards.length - 1 - i, ang = (k % 2 ? -1 : 1) * k * 0.045;
    x.save(); x.translate(cx + (k % 2 ? -1 : 1) * k * 26, cy - k * 34); x.rotate(ang);
    x.shadowColor = 'rgba(21,23,28,.16)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = '#FFFFFF'; rrect(x, -cw / 2, -ch / 2, cw, ch, 22); x.fill(); x.shadowColor = 'transparent';
    // window dots like a browser card
    ['#E0302B', '#FFE55A', '#007ACC'].forEach((col, j) => { x.fillStyle = col; x.beginPath(); x.arc(-cw / 2 + 36 + j * 28, -ch / 2 + 34, 8, 0, 7); x.fill(); });
    x.fillStyle = FILL[c.m.kind] || '#E7E7E7'; rrect(x, -cw / 2 + 28, -ch / 2 + 64, 150, 150, 14); x.fill(); x.strokeStyle = ink; x.lineWidth = 3; x.stroke();
    x.fillStyle = ink; x.font = '700 64px "JetBrains Mono", monospace'; const nn = String(c.m.num).padStart(2, '0'); x.fillText(nn, -cw / 2 + 103 - x.measureText(nn).width / 2, -ch / 2 + 162);
    x.font = '600 40px Fraunces, Georgia, serif'; wrap(x, c.m.name, -cw / 2 + 204, -ch / 2 + 110, cw - 236, 46);
    x.font = '500 24px "JetBrains Mono", monospace'; x.fillStyle = '#6B6E76'; x.fillText(fmt(startOf(c.m)), -cw / 2 + 204, -ch / 2 + 200);
    x.fillStyle = ink; x.font = '700 26px "JetBrains Mono", monospace'; x.fillText(status[c.s], -cw / 2 + 28, ch / 2 - 34);
    x.restore(); });
  // the big number and the outcome
  x.fillStyle = ink; x.font = '700 150px Fraunces, Georgia, serif'; const big = `${o.logged.length}/${o.total}`; x.fillText(big, 70, 870);
  x.font = '500 34px Fraunces, Georgia, serif'; x.fillText('blocks, my way', 80 + x.measureText('').width, 920);
  x.font = '500 30px "JetBrains Mono", monospace'; const hl = `${o.helped.length} cue${o.helped.length === 1 ? '' : 's'} helped me start`; x.fillText(hl, W - 70 - x.measureText(hl).width, 870);
  x.font = 'italic 400 36px Fraunces, Georgia, serif'; wrap(x, acosLine(o), 70, 1010, W - 140, 50);
  // scrubber: how much of the day is logged
  const y = 1250, fr = o.total ? o.logged.length / o.total : 0; x.fillStyle = '#D9DADD'; rrect(x, 70, y, W - 140, 8, 4); x.fill(); x.fillStyle = ink; rrect(x, 70, y, Math.max(8, (W - 140) * fr), 8, 4); x.fill();
  x.beginPath(); x.arc(70 + (W - 140) * fr, y + 4, 14, 0, 7); x.fill();
  x.font = '500 24px "JetBrains Mono", monospace'; x.fillStyle = '#6B6E76'; x.fillText('SUPERSTAR PATTERNS', 70, y + 60); const rt = 'I AM ALREADY HIM'; x.fillText(rt, W - 70 - x.measureText(rt).width, y + 60);
}
function openShare(kind) {
  const m = kind === 'block' ? byId(UI.open) : null;
  const url = shareURL(m ? blockPayload(m) : dayPayload());
  const sandboxed = /claude\.(ai|site)|claudeusercontent/.test(location.hostname);
  dialog(`<button class="ghosticon dlg-x" data-act="dlg-close" aria-label="Close">${ICON.x}</button>
    <h2>${m ? 'Share ' + esc(m.name) : 'Share today'}</h2>
    <p class="muted" style="margin:0">${m ? 'A read-only link to this block, your action and its pinned cues.' : 'A card of your day over a cue still, your photo or a clip of your video, plus a read-only link. Counts and your line only; your photo or video stays on this device.'}</p>
    ${m ? '' : '<div id="studio-box"></div>'}
    <h3>Link</h3><div class="row2"><input readonly value="${esc(url)}" style="flex:1;border:1px solid var(--rule);border-radius:6px;padding:9px 10px;font:400 14px var(--mono)" aria-label="Share link" id="share-url">
      <button class="btn solid" data-act="copy-link">Copy</button></div>
    ${sandboxed ? '<p class="mono muted" style="margin-top:8px">Links open properly once the app runs on GitHub Pages. Downloads and the share sheet also work there.</p>' : ''}`);
  if (!m) { pickDefaultBg(); renderStudio(); }
}
function dialog(html) { $('#dlg-body').innerHTML = html; const d = $('#dlg'); if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } } }

function renderShared(p) {
  document.body.classList.add('share-mode'); $('#app').hidden = true; const box = $('#shared'); box.hidden = false;
  const cue = c => `<li>${c[2] ? `<img class="thumb" src="${thumb(c[2])}" alt="" data-fallback="">` : ''}<span><span class="n">${esc(c[0])}</span><span class="sub">${esc(c[1])}</span></span>${c[2] ? `<a class="btn" style="margin-left:auto" href="${ytWatch(c[2], c[3])}" target="_blank" rel="noopener">Watch</a>` : ''}</li>`;
  let h = '';
  if (p.t === 'block') { const m = byId(p.m); if (!m) throw new Error('unknown block');
    h = `<div style="display:flex;gap:18px;align-items:flex-end">${coverHTML(m, '96px')}<div><div class="kick mono">Scene ${esc(String(m.num).padStart(2, '0'))} · ${m.anytime ? 'Any time' : fmt(m.start)}</div><h1>${esc(m.name)}</h1><p class="muted" style="margin:0">${esc(m.state)}</p></div></div>
      <div class="ifthen" style="margin:22px 0"><div>${esc(p.f)}</div></div><ul class="tt">${(p.c || []).map(cue).join('')}</ul>`;
  } else { const v = Object.values(p.b || {});
    const c0 = (p.c || [])[0], embed = c0 && c0[2] ? `https://www.youtube.com/embed/${encodeURIComponent(c0[2])}?playsinline=1&rel=0${c0[3] != null ? '&start=' + c0[3] : ''}${c0[4] != null ? '&end=' + c0[4] : ''}` : '';
    const win = (inner, title, cls = '') => `<div class="sv-win ${cls}"><div class="sv-bar"><i></i><i></i><i></i><span>${esc(title)}</span></div><div class="sv-media">${inner}</div></div>`;
    const stack = c0 ? `<div class="sv" style="background-image:url('${thumb(c0[2])}')">
      ${(p.c || []).slice(1, 4).reverse().map((c, i) => win(`<img src="${thumb(c[2])}" alt="">`, c[0], 'back b' + i)).join('')}
      ${win(`<iframe src="${embed}" title="${esc(c0[0] + ' · ' + c0[1])}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`, c0[0] + ' · ' + c0[1], 'front')}
      ${p.l ? `<p class="sv-line">${esc(p.l)}</p>` : ''}</div>
      <p class="mono muted" style="margin:6px 0 18px">If the video won’t play here, <a href="${ytWatch(c0[2], c0[3])}" target="_blank" rel="noopener">watch it on YouTube</a>.</p>` : '';
    h = `${stack}<div class="mono muted">${esc(new Date(p.d + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h1>${p.s}-day streak</h1>
      <div class="chips"><span class="chip">Done ${v.filter(x => x === 'done').length}</span><span class="chip">Minimum ${v.filter(x => x === 'min').length}</span><span class="chip">Rested ${v.filter(x => x === 'rest').length}</span><span class="chip">${p.p} cues played</span></div>
      <ul class="tt" style="margin-top:18px">${LIB.modes.filter(m => !m.anytime).map(m => { const s = p.b[m.id]; return `<li>${coverHTML(m, '35px')}<span><span class="n">${esc(m.name)}</span><span class="sub">${fmt(m.start)}</span></span><span class="st ${s || ''}" style="margin-left:auto">${s === 'done' ? 'Done' : s === 'min' ? 'Minimum' : s === 'rest' ? 'Rested' : ''}</span></li>`; }).join('')}</ul>
      ${p.l ? `<p class="acos">${esc(p.l)}</p>` : ''}${p.h != null ? `<p class="mono muted">${p.h} cue${p.h === 1 ? '' : 's'} helped me start</p>` : ''}
      ${(p.c || []).length ? `<h2 class="sect" style="margin:24px 0 8px">Most played cues</h2><ul class="tt">${p.c.map(cue).join('')}</ul>` : ''}`; }
  box.innerHTML = `<div class="shared">${h}<p style="margin-top:28px"><a class="btn" href="${location.pathname}">Open my own call sheet</a></p></div>`;
}

/* ---------- settings ---------- */
function playlistLog() {
  const keys = Object.keys(S.lists).filter(k => S.lists[k].versions.length);
  if (!keys.length) return '<p class="muted" style="margin:0;font-size:14px">No saved versions yet. Press ↻ New version on any cue list or soundtrack.</p>';
  return keys.map(k => { const L = S.lists[k], cur = curVersion(k).n;
    return `<div class="vlog"><div class="vlog-h">${esc(listName(k))}</div>${L.versions.slice().reverse().map(v => `<div class="vrow ${v.n === cur ? 'on' : ''}">
      <span class="mono">v${v.n}</span><input data-rename="${k}|${v.n}" value="${esc(v.name)}" placeholder="Name this version" aria-label="Name for v${v.n} of ${esc(listName(k))}">
      <span class="mono muted">${new Date(v.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
      ${v.n === cur ? '<span class="mono">In use</span>' : `<button class="btn" data-usever="${k}|${v.n}">Use</button><button class="btn" data-delver="${k}|${v.n}" aria-label="Delete v${v.n}">Delete</button>`}</div>`).join('')}</div>`; }).join('');
}
function openSettings() {
  pushStatus().then(() => { const b = $('#notify-box'); if (b) b.innerHTML = notifyHTML(); }).catch(() => {});
  dialog(`<button class="ghosticon dlg-x" data-act="dlg-close" aria-label="Close">${ICON.x}</button><h2>Settings</h2>
    <h3>Profile</h3>${profileHTML()}
    <h3>Block start times</h3><p class="muted" style="margin:0 0 10px;font-size:14px">Your V6 canon. Change one only if your day really changed. “After gym” has no fixed time in V6; 8:00 PM is an estimate.</p>
    <div class="timeset">${scheduled().map(m => `<label for="t-${m.id}">${esc(m.name)}</label><input type="time" id="t-${m.id}" data-time="${m.id}" value="${String(Math.floor(startOf(m) / 60)).padStart(2, '0')}:${String(startOf(m) % 60).padStart(2, '0')}">`).join('')}</div>
    <div class="row2" style="margin-top:10px"><button class="btn" data-act="reset-times">Restore V6 times</button></div>
    <h3>Block-start notifications</h3><div id="notify-box">${notifyHTML()}</div>
    <h3>Playlists</h3>${playlistLog()}
    <h3>Your data</h3><p class="muted" style="margin:0 0 10px;font-size:14px">Pins, moments, actions, outcomes, playlists and plays are stored in this browser, and in your profile when you’re signed in.</p>
    <div class="row2"><button class="btn" data-act="export">Download backup</button><label class="btn">Restore backup<input type="file" accept="application/json" data-act="import" hidden></label>
      <button class="btn" data-act="wipe-ask">Erase everything</button></div><div id="wipe"></div>`);
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const yl = t.closest('[data-ytlink]'); if (yl && (!YTP.api || YTP.failed)) addPlay(yl.dataset.ytlink);
  const op = t.closest('[data-go]'); if (op) { openBlock(op.dataset.go); return; }
  const pl = t.closest('[data-play]'); if (pl) { const id = pl.dataset.play; if (UI.cur === id && YTP.player && YTP.ready) { YTP.playing ? YTP.player.pauseVideo() : YTP.player.playVideo(); } else startCue(id); return; }
  const pn = t.closest('[data-pin]'); if (pn) { const id = pn.dataset.pin, mid = REF[id].mode.id, l = (S.pins[mid] ||= []);
    if (l.includes(id)) S.pins[mid] = l.filter(x => x !== id); else { if (l.length >= MAX_PINS) { toast('Two pins per block. Unpin one first.'); return; } l.push(id); }
    save(); toast(S.pins[mid].includes(id) ? 'Pinned to rotation' : 'Unpinned'); renderMid(); renderRight(); renderPlayer(); return; }
  const out = t.closest('[data-out]'); if (out) { const d = day(), id = UI.open; d.blocks[id] = d.blocks[id] === out.dataset.out ? undefined : out.dataset.out; if (!d.blocks[id]) delete d.blocks[id];
    save(); renderLeft(); renderMid(); toast(d.blocks[id] ? { done: 'Marked done', min: 'Minimum version counts', rest: 'Rest logged' }[out.dataset.out] : 'Cleared'); return; }
  const hp = t.closest('[data-helped]'); if (hp) { day().cues.push({ ref: UI.cur, helped: hp.dataset.helped === '1', at: Date.now() }); save(); renderRight(); toast(hp.dataset.helped === '1' ? 'Logged. Now go do the action.' : 'Logged. Try another cue, or just start.'); return; }
  const nv = t.closest('[data-newver]'); if (nv) { const n = newVersion(nv.dataset.newver); toast(`Saved as v${n}. Older versions are kept in Settings.`); renderMid(); renderPlayer(); return; }
  const uv = t.closest('[data-usever]'); if (uv) { const [k, n] = uv.dataset.usever.split('|'); S.lists[k].cur = +n; save(); openSettings(); if (UI.open) renderMid(); toast('Using v' + n); return; }
  const dv = t.closest('[data-delver]'); if (dv) { const [k, n] = dv.dataset.delver.split('|'); const L = S.lists[k]; L.versions = L.versions.filter(v => v.n !== +n); save(); openSettings(); toast('Deleted v' + n); return; }
  const af = t.closest('[data-allfm]'); if (af) { (UI.all ||= {})[af.dataset.allfm] = !UI.all[af.dataset.allfm]; renderMid(); return; }
  const so = t.closest('[data-sort]'); if (so) { UI.sort[so.dataset.sort] = +so.dataset.i; renderMid(); return; }
  const a = t.closest('[data-act]'); if (!a) return;
  switch (a.dataset.act) {
    case 'home': goHome(); break;
    case 'activate': showView('activate'); break;
    case 'search': $('.search').classList.toggle('show'); $('#q').focus(); break;
    case 'share': openShare('day'); break;
    case 'share-block': openShare('block'); break;
    case 'settings': case 'profile': openSettings(); break;
    case 'sync': pushState().then(pullState).then(() => { openSettings(); toast('Synced'); }).catch(() => toast('Couldn’t sync. Check your connection.')); break;
    case 'push-on': enablePush().then(() => { toast(PUSH.status === 'on' ? 'Notifications on' : 'Not turned on'); $('#notify-box').innerHTML = notifyHTML(); }).catch(err => toast(err.message || 'Couldn’t turn on notifications')); break;
    case 'push-off': disablePush().then(() => { toast('Notifications off on this device'); $('#notify-box').innerHTML = notifyHTML(); }); break;
    case 'push-test': apiCall('/api/push/test', { method: 'POST' }).then(r => toast(r.body.sent ? 'Test sent' : 'No device to send to')).catch(() => toast('Couldn’t send a test')); break;
    case 'signout': localStorage.removeItem(KEY); break; // the device copy goes with the session; your profile keeps it
    case 'dlg-close': $('#dlg').close(); break;
    case 'panel': setRight(!UI.right); renderPlayer(); break;
    case 'panel-open': setRight(true); renderPlayer(); break;
    case 'play-block': { const m = byId(UI.open), q = queueFor(m); if (q.length) startCue(q[0]); break; }
    case 'shuffle-block': { const q = queueFor(byId(UI.open)); if (q.length) startCue(q[Math.floor(Math.random() * q.length)]); break; }
    case 'toggle': if (!UI.cur) { const m = byId(UI.open) || currentMode(); const q = m ? queueFor(m) : []; if (q.length) startCue(q[0]); } else if (YTP.player && YTP.ready) { YTP.playing ? YTP.player.pauseVideo() : YTP.player.playVideo(); } else startCue(UI.cur); break;
    case 'next': step(1); break;
    case 'prev': step(-1); break;
    case 'shuffle': UI.shuffle = !UI.shuffle; a.setAttribute('aria-pressed', UI.shuffle); toast(UI.shuffle ? 'Shuffle on' : 'Shuffle off'); break;
    case 'repeat': UI.repeat = !UI.repeat; a.setAttribute('aria-pressed', UI.repeat); toast(UI.repeat ? 'Repeating the moment' : 'Repeat off'); break;
    case 'mark-now': if (YTP.player && YTP.ready) { const s = Math.floor(YTP.player.getCurrentTime()); (S.marks[UI.cur] ||= {}).s = s; save(); renderRight(); toast('Start set to ' + fromSec(s)); } else toast('Play the cue first'); break;
    case 'copy-link': { const i = $('#share-url'); i.select(); (navigator.clipboard?.writeText(i.value) || Promise.reject()).then(() => toast('Link copied')).catch(() => toast('Select the link and copy it')); break; }
    case 'card-save': studioSave().catch(() => toast('Couldn’t make that. Try a picture instead.')); break;
    case 'card-share': studioShare().catch(() => toast('Couldn’t share. Try Save.')); break;
    case 'reset-times': S.times = {}; save(); openSettings(); renderLeft(); toast('V6 times restored'); break;
    case 'export': { const u = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = 'superstar-patterns-backup-' + dayKey() + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); break; }
    case 'wipe-ask': $('#wipe').innerHTML = '<p style="margin:12px 0 8px">This deletes pins, moments, actions, outcomes and plays in this browser. It can’t be undone unless you downloaded a backup.</p><button class="btn solid" data-act="wipe">Erase everything</button>'; break;
    case 'wipe': localStorage.removeItem(KEY); S = load(); $('#dlg').close(); renderLeft(); if (UI.open) renderMid(); renderRight(); toast('Erased'); break;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.ver) { S.lists[el.dataset.ver] && (S.lists[el.dataset.ver].cur = +el.value); save(); renderMid(); renderPlayer(); toast('Playlist ' + el.selectedOptions[0].textContent); }
  if (el.dataset.rename) { const [k, n] = el.dataset.rename.split('|'), v = S.lists[k]?.versions.find(v => v.n === +n); if (v) { v.name = el.value.trim().slice(0, 40); save(); if (UI.open) renderMid(); toast('Renamed'); } }
  if (el.dataset.profileName !== undefined && ACC.me) { const name = el.value.trim().slice(0, 60); apiCall('/api/me', { method: 'PUT', body: JSON.stringify({ name }) }).then(() => { ACC.me.name = name; renderAvatar(); toast('Name saved'); }).catch(() => toast('Couldn’t save your name')); }
  if (el.dataset.notify) { const set = new Set(notifyBlocks()); el.checked ? set.add(el.dataset.notify) : set.delete(el.dataset.notify); S.notify = { blocks: [...set] }; save(); schedulePush(); }
  if (el.dataset.time) { schedulePush(); const [h, m] = el.value.split(':').map(Number); if (!isNaN(h)) { S.times[el.dataset.time] = h * 60 + m; save(); renderLeft(); toast('Start time saved'); } }
  if (el.dataset.mark) { const v = toSec(el.value), mk = (S.marks[UI.cur] ||= {}); if (v == null) delete mk[el.dataset.mark]; else mk[el.dataset.mark] = v;
    if (mk.s != null && mk.e != null && mk.e <= mk.s) { delete mk.e; toast('End must be after start'); } else toast('Moment saved'); save(); refreshRows(); if (UI.open) renderMid(); }
  if (el.dataset.act === 'import' && el.files[0]) el.files[0].text().then(t => { const d = JSON.parse(t); if (!d?.days) throw 0; S = Object.assign(load(), d); save(); renderLeft(); if (UI.open) renderMid(); renderRight(); toast('Backup restored'); }).catch(() => toast('That file isn’t a Superstar Patterns backup'));
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { UI.q = el.value; if (UI.q.trim()) showView('library'); else if (UI.view === 'library') { UI.view = 'block'; renderMid(); } else renderMid(); }
  if (el.dataset.edit === 'ifthen') { const m = byId(el.dataset.mode), v = el.textContent.trim(); if (!v || v === m.ifthen) delete S.ifthen[m.id]; else S.ifthen[m.id] = v; save(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && UI.view !== 'block' && !$('#dlg').open) { UI.view = 'block'; UI.q = ''; $('#q').value = ''; renderMid(); }
  if (e.key === ' ' && !e.target.closest('input,textarea,[contenteditable],button,a') && UI.cur && YTP.player && YTP.ready) { e.preventDefault(); YTP.playing ? YTP.player.pauseVideo() : YTP.player.playVideo(); }
});
document.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG' && im.dataset.fallback !== undefined && !im.dataset.failed) { im.dataset.failed = 1; const m = byId(im.dataset.fallback); im.outerHTML = coverHTML(m, '38px'); } }, true);
document.addEventListener('focusout', e => { if (e.target.id === 'q' && !e.target.value) $('.search').classList.remove('show'); });
window.addEventListener('popstate', () => { const id = location.hash.slice(1); if (id && byId(id)) openBlock(id, false); else goHome(false); });

let lastMode = null;
setInterval(() => { const c = currentMode()?.id || 'sleep'; if (c !== lastMode) { lastMode = c; renderLeft(); if (UI.open && !document.activeElement?.isContentEditable) renderMid(); } }, 30000);

/* ---------- boot ---------- */
(async function boot() {
  S = load();
  try { [LIB, ACT] = await Promise.all(['data/library.json', 'data/activate.json'].map(u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); }))); }
  catch (e) { $('#left').innerHTML = '<div class="tt-head"><h1>Couldn’t load the library</h1><p class="muted">Check your connection and reload.</p></div>'; return; }
  try { const g = await fetch('data/genres.json').then(r => r.ok ? r.json() : null); if (g) mergeGenres(g); } catch (e) {} // genres are optional
  indexRefs();
  const n = Object.values(REF).length; $('#q').placeholder = `Search ${n} cues and songs`;
  const sp = new URLSearchParams(location.search).get('s');
  if (sp) { try { return renderShared(unb64(sp)); } catch (e) { document.body.classList.remove('share-mode'); $('#app').hidden = false; $('#shared').hidden = true; toast('That share link is damaged'); } }
  lastMode = currentMode()?.id || 'sleep';
  setRight(window.matchMedia('(min-width: 1100px)').matches);
  renderRightShell(); renderLeft(); renderRight(); renderPlayer(); initResizers();
  const h = location.hash.slice(1); if (h && byId(h)) openBlock(h, false);
  renderAvatar();
  if (new URLSearchParams(location.search).has('signedin')) { history.replaceState(null, '', location.pathname + location.hash); toast('Signed in'); }
  checkAccount();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
