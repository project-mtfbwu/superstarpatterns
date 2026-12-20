/* Share studio: the day as a card in Jay's own reference looks (stacked windows, editorial collage,
 * a postage stamp, a big word with floating cards). The picture is a cue still, your photo, or a clip
 * of your own video that plays inside the card (up to 15 s, recorded on this device). From seouk26
 * only the workflow is reused: formats, pick and trim, MediaRecorder output, share and save.
 * Only counts and one line go on the card; the photo or video you pick never leaves the device. */
'use strict';
const SH = {
  FORMATS: { story: { w: 1080, h: 1920, label: 'Story' }, post: { w: 1080, h: 1350, label: 'Post' }, square: { w: 1080, h: 1080, label: 'Square' } },
  STYLES: [['stack', 'Windows'], ['collage', 'Collage'], ['stamp', 'Stamp'], ['word', 'Big word'], ['minimal', 'Minimal']],
  MAX_S: 15,
};
const ST = { fmt: 'post', style: 'stack', tone: { collage: '#8A9A6B', stamp: '#1E5B2D|#E8EE6B' }, word: 'worth', bg: { kind: 'cue' }, line: null, clip: [0, 15], sound: true };

/* ---------- helpers ---------- */
const imgCache = new Map();
function loadImg(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; }));
  return imgCache.get(src);
}
/* the best YouTube still: maxres (16:9) when it exists, else hq with its letterbox bars cropped */
async function cueStill(yt) {
  try { const i = await loadImg(`https://i.ytimg.com/vi/${yt}/maxresdefault.jpg`); if (i.width > 200) return i; } catch (e) {}
  const i = await loadImg(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`);
  const c = document.createElement('canvas'); c.width = i.width; c.height = Math.round(i.width * 9 / 16);
  c.getContext('2d').drawImage(i, 0, (i.height - c.height) / 2, c.width, c.height, 0, 0, c.width, c.height); return c;
}
const sizeOf = img => img instanceof HTMLVideoElement ? { w: img.videoWidth || 1, h: img.videoHeight || 1 } : { w: img.width, h: img.height };
function coverDraw(x, img, w, h) { const { w: iw, h: ih } = sizeOf(img), s = Math.max(w / iw, h / ih); x.drawImage(img, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s); }
function rr(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function lines(x, text, max, n = 3) {
  const out = []; let cur = '';
  for (const w of String(text || '').split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width <= max || !cur) cur = t; else { out.push(cur); cur = w; } }
  if (cur) out.push(cur);
  if (out.length > n) { const k = out.slice(0, n); k[n - 1] = k[n - 1].replace(/\s*\S*$/, '') + '…'; return k; }
  return out;
}
const scratchCv = new Map();
function scratch(id, w, h) { let c = scratchCv.get(id); if (!c) { c = document.createElement('canvas'); scratchCv.set(id, c); } if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
const isLight = hex => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55; };
const SERIF = 'Fraunces, Georgia, serif', MONO = '"JetBrains Mono", monospace';

/* ---------- the day, as numbers ---------- */
function dayStats() {
  const o = outcome(), t = tally(), pd = plays(null, dayKey());
  const tiles = [[o.logged.length, 'of ' + o.total + ' blocks'], [t.done, 'done'], [t.min, 'minimum'], [t.rest, 'rested'], [pd, pd === 1 ? 'cue played' : 'cues played'], [o.helped.length, 'helped me start']]
    .filter(([n], i) => i === 0 || n > 0).map(([n, label]) => ({ n, label }));
  return { o, tiles, streak: streak(), title: 'My day', when: logicalToday().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
    short: logicalToday().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase() };
}
const lineNow = s => ST.line ?? acosLine(s.o);

/* ---------- the cards: Jay's own references (stacked windows, editorial collage, stamp, big word) ---------- */
const INK = '#15171C', FILL = { work: '#E7E7E7', life: '#FFE55A', rest: '#DDEEFA', anytime: '#FAD4D2' };
const TONES = { collage: [['#8A9A6B', 'Olive'], ['#15171C', 'Ink'], ['#007ACC', 'Blue'], ['#E7E7E7', 'Grey']],
  stamp: [['#1E5B2D|#E8EE6B', 'Green & lime'], ['#0B3A8C|#FFE55A', 'Blue & yellow'], ['#9E1B17|#FFF4DC', 'Red & cream'], ['#15171C|#F3F3F3', 'Ink & paper']] };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function placeholder(x, X, Y, w, h, m) {
  x.fillStyle = FILL[m?.kind] || '#E7E7E7'; x.fillRect(X, Y, w, h);
  x.save(); x.beginPath(); x.rect(X, Y, w, h * 0.16); x.clip(); x.fillStyle = INK;
  for (let i = -h; i < w + h; i += h * 0.16) { x.beginPath(); x.moveTo(X + i, Y + h * 0.16); x.lineTo(X + i + h * 0.08, Y + h * 0.16); x.lineTo(X + i + h * 0.18, Y); x.lineTo(X + i + h * 0.1, Y); x.fill(); } x.restore();
  x.fillStyle = INK; const n = m ? String(m.num).padStart(2, '0') : 'SP'; x.font = `700 ${Math.round(h * 0.34)}px ${MONO}`; x.fillText(n, X + (w - x.measureText(n).width) / 2, Y + h * 0.7);
}
function media(x, src, X, Y, w, h, r, m) {
  x.save(); rr(x, X, Y, w, h, r); x.clip();
  if (src) { const { w: iw, h: ih } = sizeOf(src), k = Math.max(w / iw, h / ih); x.drawImage(src, X + (w - iw * k) / 2, Y + (h - ih * k) / 2, iw * k, ih * k); } else placeholder(x, X, Y, w, h, m);
  x.restore();
}
/* a browser window like the references: white frame, three dots, the picture filling the rest */
function windowCard(x, X, Y, w, h, src, m, title = '') {
  const bar = Math.max(30, Math.round(w * 0.075)), r = Math.round(bar * 0.45);
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 34; x.shadowOffsetY = 12; x.fillStyle = '#fff'; rr(x, X, Y, w, h, r); x.fill(); x.restore();
  ['#E0302B', '#FFE55A', '#007ACC'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(X + bar * 0.62 + i * bar * 0.55, Y + bar / 2, bar * 0.17, 0, 7); x.fill(); });
  if (title) { x.fillStyle = '#6B6E76'; x.font = `500 ${Math.round(bar * 0.42)}px ${MONO}`; const t = lines(x, title, w - bar * 3.2, 1)[0]; x.fillText(t, X + bar * 2.4, Y + bar * 0.66); }
  x.save(); x.beginPath(); x.rect(X + 1, Y + bar, w - 2, h - bar - 1); rr(x, X + 1, Y + bar, w - 2, h - bar - 1, 0); x.restore();
  x.save(); rr(x, X, Y, w, h, r); x.clip(); media(x, src, X, Y + bar, w, h - bar, 0, m); x.restore();
}
/* video controls like the references: play or pause, time, scrubber */
function playBar(x, X, Y, w, t, dur, playing, col = '#fff') {
  x.save(); x.fillStyle = col; x.strokeStyle = col; x.shadowColor = col === '#fff' ? 'rgba(0,0,0,.45)' : 'transparent'; x.shadowBlur = 8;
  if (playing) { x.fillRect(X, Y - 22, 9, 28); x.fillRect(X + 16, Y - 22, 9, 28); } else { x.beginPath(); x.moveTo(X, Y - 24); x.lineTo(X + 26, Y - 8); x.lineTo(X, Y + 8); x.fill(); }
  x.font = `500 30px ${MONO}`; const tt = `${mmss(t)} / ${mmss(dur)}`; x.fillText(tt, X + 50, Y);
  const sy = Y + 40, fr = dur ? Math.min(1, t / dur) : 0; x.globalAlpha = 0.45; x.fillRect(X, sy, w, 5); x.globalAlpha = 1; x.fillRect(X, sy, w * fr, 5); x.beginPath(); x.arc(X + w * fr, sy + 2.5, 11, 0, 7); x.fill();
  x.restore();
}
function shadowText(x, on) { if (on) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 14; x.shadowOffsetY = 2; } else { x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0; } }
const blockName = s => (s.o.logged[s.o.logged.length - 1]?.m.name || 'Future Self OS');
const stillAt = i => STILLS.length ? STILLS[i % STILLS.length] : null;
const modeAt = (s, i) => s.o.logged.length ? s.o.logged[i % s.o.logged.length].m : null;

function drawStack(x, W, H, main, s, P) {
  media(x, main || stillAt(0), 0, 0, W, H, 0, modeAt(s, 0)); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, W, H);
  const sq = W === H, n = Math.min(4, 1 + Math.max(STILLS.length, s.o.logged.length - 1, 2)), lh = sq ? 48 : 56;
  // bottom up: play bar, counts, the line; the windows take what is left
  x.font = `italic 500 ${sq ? 38 : 44}px ${SERIF}`; const ls = lines(x, lineNow(s), W - 120, 3), lineTop = H - 200 - ls.length * lh;
  const fy = Math.round(H * (sq ? 0.17 : 0.16)), ww = Math.round(W * (sq ? 0.46 : 0.6)), wh = Math.min(Math.round(ww * (W / H < 0.6 ? 1.35 : 1.1)), lineTop - 50 - fy);
  const fx = Math.round((W - ww) / 2 + W * 0.05);
  for (let k = n - 1; k >= 1; k--) windowCard(x, fx - k * W * 0.055, fy - k * H * 0.035 + (k % 2) * 14, ww, wh, stillAt(k) || main, modeAt(s, k));
  windowCard(x, fx, fy, ww, wh, main || stillAt(0), modeAt(s, 0), blockName(s));
  shadowText(x, true); x.fillStyle = '#fff'; x.font = `500 28px ${MONO}`;
  x.fillText(logicalToday().toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase() + ' · MY DAY IN MODES', 60, 80);
  x.font = `italic 500 ${sq ? 38 : 44}px ${SERIF}`; ls.forEach((l, i) => x.fillText(l, 60, lineTop + lh * 0.8 + i * lh));
  x.font = `700 28px ${MONO}`; x.fillText(`${s.o.logged.length}/${s.o.total} BLOCKS · ${s.o.helped.length} ${s.o.helped.length === 1 ? 'CUE' : 'CUES'} HELPED ME START`, 60, H - 150);
  shadowText(x, false); playBar(x, 60, H - 80, W - 120, P.t, P.dur, P.playing);
}
function drawCollage(x, W, H, main, s, P) {
  const bg = ST.tone.collage, light = isLight(bg), fg = light ? INK : '#F3F3F3', sq = W === H;
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = fg; x.globalAlpha = 0.85; x.font = `500 26px ${MONO}`;
  const L = logicalToday().toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase(), Mi = 'MY DAY IN MODES', R = 'FOR FUTURE ME';
  x.fillText(L, 50, 70); x.fillText(Mi, (W - x.measureText(Mi).width) / 2, 70); x.fillText(R, W - 50 - x.measureText(R).width, 70); x.globalAlpha = 1;
  // the column, sized to fit between the header and the line + footer
  const top = 120, bottom = H - (sq ? 250 : 300), extra = sq ? 160 : 380, mainH = Math.min(W * 0.62, bottom - top - extra), cw = Math.min(W * 0.58, mainH / 1.1), cx = W / 2;
  let y = top;
  // paper headline card, like a folded newspaper
  const pw = cw * 0.46, ph = sq ? 78 : 104; x.fillStyle = '#F6F4EE'; x.fillRect(cx - pw / 2, y, pw, ph);
  x.fillStyle = INK; x.font = `700 ${sq ? 52 : 70}px ${SERIF}`; const hd = 'MY DAY'; x.fillText(hd, cx - x.measureText(hd).width / 2, y + ph * 0.8);
  x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 4; i++) x.fillRect(cx - pw / 2 + 10, y + 8 + i * 6, pw * 0.3, 2);
  y += ph;
  x.fillStyle = '#E0302B'; x.fillRect(cx - cw * 0.33, y, cw * 0.66, sq ? 30 : 46); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(cx, y + (sq ? 30 : 46), (sq ? 26 : 40), Math.PI, 0); x.fill();
  y += sq ? 30 : 46; x.fillStyle = '#007ACC'; x.fillRect(cx - cw * 0.39, y, cw * 0.78, sq ? 26 : 36); y += sq ? 26 : 36;
  const mh = Math.round(cw * 1.1); media(x, main || stillAt(0), cx - cw / 2, y, cw, mh, 0, modeAt(s, 0));
  // play button over the main picture
  x.save(); x.globalAlpha = P.playing ? 0 : 0.92; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx - 26, y + mh / 2 - 34); x.lineTo(cx + 36, y + mh / 2); x.lineTo(cx - 26, y + mh / 2 + 34); x.fill(); x.restore();
  y += mh;
  if (!sq) { x.fillStyle = '#C9CBD0'; x.fillRect(cx - cw * 0.4, y, cw * 0.8, 34); y += 34;
    x.fillStyle = '#F6F4EE'; x.fillRect(cx - cw * 0.3, y, cw * 0.6, 70); x.fillStyle = '#E0302B'; x.font = `700 30px ${MONO}`; const bl = `${s.o.logged.length}/${s.o.total} BLOCKS`; x.fillText(bl, cx - x.measureText(bl).width / 2, y + 46); y += 70;
    const room = H - 110 - 70 - 3 * 50 - 30 - y; if (stillAt(1) && room > 70) media(x, stillAt(1), cx - cw * 0.26, y, cw * 0.52, Math.min(110, room), 0); }
  // the line, then the footer bar with a scrubber
  x.fillStyle = fg; x.font = `italic 500 ${sq ? 34 : 40}px ${SERIF}`; const ls = lines(x, lineNow(s), W - 140, sq ? 2 : 3);
  const fy = H - 110; ls.forEach((l, i) => x.fillText(l, (W - x.measureText(l).width) / 2, fy - 70 - (ls.length - 1 - i) * (sq ? 44 : 50)));
  x.strokeStyle = fg; x.globalAlpha = 0.6; x.lineWidth = 2; x.strokeRect(50, fy, W - 100, 56); x.beginPath(); x.moveTo(W * 0.36, fy); x.lineTo(W * 0.36, fy + 56); x.moveTo(W * 0.78, fy); x.lineTo(W * 0.78, fy + 56); x.stroke();
  const fr = P.dur ? Math.min(1, P.t / P.dur) : 0.12; x.globalAlpha = 1; x.fillStyle = fg; x.fillRect(64, fy + 14, (W * 0.36 - 78) * fr, 4);
  x.font = `500 20px ${MONO}`; x.fillText('REST COUNTS', 64, fy + 44); x.fillText('I AM ALREADY HIM', W * 0.36 + 16, fy + 36); x.fillText(`${s.o.helped.length} HELPED`, W * 0.78 + 16, fy + 36);
}
/* a postage stamp with perforated edges, the picture inside in two colours */
function duotoneInto(dst, src, w, h, pair, quick) {
  const k = quick ? 2 : 1, sm = scratch('duo', Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))), sx = sm.getContext('2d', { willReadFrequently: true });
  media(sx, src, 0, 0, sm.width, sm.height, 0); const d = sx.getImageData(0, 0, sm.width, sm.height), p = d.data;
  const [a, b] = pair.split('|').map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  let lo = 255, hi = 0; for (let i = 0; i < p.length; i += 4) { const v = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < p.length; i += 4) { const t = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2] - lo) / Math.max(1, hi - lo); for (let c = 0; c < 3; c++) p[i + c] = a[c] + (b[c] - a[c]) * t; }
  sx.putImageData(d, 0, 0); return sm;
}
function drawStamp(x, W, H, main, s, P) {
  const pic = main || stillAt(0), sq = W === H, pair = ST.tone.stamp, light = '#' + pair.split('|#')[1];
  media(x, pic, 0, 0, W, H, 0, modeAt(s, 0));
  let sh = Math.round(H * (sq ? 0.66 : W / H < 0.6 ? 0.5 : 0.58)), sw = Math.round(sh / 1.45); if (sw > W * 0.6) { sw = Math.round(W * 0.6); sh = Math.round(sw * 1.45); }
  const X = Math.round((W - sw) / 2), Y = Math.round(H * (sq ? 0.07 : 0.1)), hole = 13, step = 36;
  const st = scratch('stamp', sw, sh), sx = st.getContext('2d'); sx.clearRect(0, 0, sw, sh); sx.fillStyle = '#F7F4EC'; sx.fillRect(0, 0, sw, sh);
  sx.globalCompositeOperation = 'destination-out';
  for (let i = step / 2; i < sw; i += step) { sx.beginPath(); sx.arc(i, 0, hole, 0, 7); sx.arc(i, sh, hole, 0, 7); sx.fill(); }
  for (let j = step / 2; j < sh; j += step) { sx.beginPath(); sx.arc(0, j, hole, 0, 7); sx.arc(sw, j, hole, 0, 7); sx.fill(); }
  sx.globalCompositeOperation = 'source-over';
  const m = 30, iw = sw - 2 * m, ih = sh - 2 * m; sx.drawImage(duotoneInto(null, pic, iw, ih, pair, P.playing), m, m, iw, ih);
  sx.fillStyle = light; sx.font = `700 22px ${MONO}`; sx.fillText(logicalToday().toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase(), m + 16, m + 36);
  const bn = lines(sx, blockName(s).toUpperCase(), iw * 0.55, 1)[0]; sx.fillText(bn, m + iw - 16 - sx.measureText(bn).width, m + 36);
  sx.font = `700 ${Math.round(iw * 0.16)}px ${SERIF}`; sx.fillText(`${s.o.logged.length}/${s.o.total}`, m + 16, m + ih - 24);
  sx.font = `700 20px ${MONO}`; const tag = 'I AM ALREADY HIM'; sx.fillText(tag, m + iw - 16 - sx.measureText(tag).width, m + ih - 28);
  x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30; x.shadowOffsetY = 10; x.drawImage(st, X, Y); x.restore();
  shadowText(x, true); x.fillStyle = '#fff'; x.font = `italic 500 ${sq ? 36 : 42}px ${SERIF}`;
  lines(x, lineNow(s), W - 120, 4).forEach((l, i) => x.fillText(l, (W - x.measureText(l).width) / 2, Y + sh + (sq ? 60 : 90) + i * (sq ? 46 : 54)));
  shadowText(x, false); playBar(x, 60, H - 80, W - 120, P.t, P.dur, P.playing);
}
function drawWord(x, W, H, main, s, P) {
  x.fillStyle = '#E7E7E7'; x.fillRect(0, 0, W, H);
  const sq = W === H, word = (ST.word || 'worth').trim() || 'worth';
  // floating cards, placed like the reference; the fourth holds the main picture or your clip
  const spots = [[0.38, 0.03, 0.3, 0.17], [0.07, 0.24, 0.28, 0.18], [0.74, 0.27, 0.32, 0.16], [0.17, 0.53, 0.28, 0.19], [0.6, 0.74, 0.3, 0.2]];
  const card = (i, src) => { const [fx, fy, fw, fh] = spots[i], w = W * fw, h = H * fh * (sq ? 1.15 : 1); x.save(); x.shadowColor = 'rgba(0,0,0,.18)'; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillStyle = '#fff'; rr(x, W * fx, H * fy, w, h, 22); x.fill(); x.restore(); media(x, src, W * fx, H * fy, w, h, 22, modeAt(s, i)); };
  card(0, stillAt(1)); card(1, stillAt(2)); card(2, stillAt(3));
  let fs = 340; x.font = `400 ${fs}px ${SERIF}`; while (fs > 80 && x.measureText(word).width > W * 0.84) { fs -= 8; x.font = `400 ${fs}px ${SERIF}`; }
  x.fillStyle = INK; x.fillText(word, (W - x.measureText(word).width) / 2, H * 0.52);
  card(3, main || stillAt(0)); card(4, stillAt(4));
  x.fillStyle = INK; x.font = `italic 500 ${sq ? 30 : 34}px ${SERIF}`; lines(x, lineNow(s), W * 0.5, 3).forEach((l, i) => x.fillText(l, 60, H * 0.775 + i * 40));
  playBar(x, 60, H - 130, W - 120, P.t, P.dur, P.playing, INK);
  const dots = 7, on = Math.min(dots - 1, Math.round((s.o.logged.length / Math.max(1, s.o.total)) * (dots - 1)));
  for (let i = 0; i < dots; i++) { x.beginPath(); x.arc(W / 2 - 60 + i * 20, H - 40, 7, 0, 7); x.fillStyle = i === on ? INK : '#fff'; x.fill(); x.strokeStyle = '#9A9CA2'; x.lineWidth = 1.5; x.stroke(); }
  x.font = `500 26px ${MONO}`; const pill = '↗ I am already him', pw = x.measureText(pill).width + 44; x.fillStyle = '#F6F6F6'; rr(x, 60, H - 70, pw, 56, 18); x.fill(); x.fillStyle = INK; x.fillText(pill, 82, H - 33);
}
function drawMinimalS(x, W, H, img, s) {
  const ink = INK, o = s.o, story = W / H < 0.6, sq = W === H, pic = img || null;
  // the picture behind the stack (a cue still, your photo or clip), or plain grey
  if (pic) media(x, pic, 0, 0, W, H, 0); else { x.fillStyle = '#F3F3F3'; x.fillRect(0, 0, W, H); }
  shadowText(x, !!pic); x.fillStyle = pic ? 'rgba(255,255,255,.92)' : '#6B6E76'; x.font = `500 26px ${MONO}`; const top = story ? 230 : 90;
  x.fillText(logicalToday().toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase(), 70, top);
  const mid = 'MY DAY IN MODES'; x.fillText(mid, (W - x.measureText(mid).width) / 2, top);
  const r = 'FUTURE SELF OS'; x.fillText(r, W - 70 - x.measureText(r).width, top); shadowText(x, false);
  const cards = o.logged.slice(-5), cw = 560, ch = 330, cx = W / 2, cy = story ? 700 : sq ? 380 : 500, status = { done: 'DONE', min: 'MINIMUM', rest: 'RESTED' };
  if (!cards.length) { x.strokeStyle = pic ? '#fff' : '#C9CBD0'; x.setLineDash([14, 10]); x.lineWidth = 3; rr(x, cx - cw / 2, cy - ch / 2, cw, ch, 22); x.stroke(); x.setLineDash([]);
    x.fillStyle = pic ? '#fff' : '#6B6E76'; x.font = `500 34px ${SERIF}`; const t = 'Your first block goes here'; x.fillText(t, cx - x.measureText(t).width / 2, cy + 10); }
  cards.forEach((c, i) => { const k = cards.length - 1 - i;
    x.save(); x.translate(cx + (k % 2 ? -1 : 1) * k * 26, cy - k * 34); x.rotate((k % 2 ? -1 : 1) * k * 0.045);
    x.shadowColor = 'rgba(21,23,28,.16)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = '#FFFFFF'; rr(x, -cw / 2, -ch / 2, cw, ch, 22); x.fill(); x.shadowColor = 'transparent';
    ['#E0302B', '#FFE55A', '#007ACC'].forEach((col, j) => { x.fillStyle = col; x.beginPath(); x.arc(-cw / 2 + 36 + j * 28, -ch / 2 + 34, 8, 0, 7); x.fill(); });
    x.fillStyle = FILL[c.m.kind] || '#E7E7E7'; rr(x, -cw / 2 + 28, -ch / 2 + 64, 150, 150, 14); x.fill(); x.strokeStyle = ink; x.lineWidth = 3; x.stroke();
    x.fillStyle = ink; x.font = `700 64px ${MONO}`; const nn = String(c.m.num).padStart(2, '0'); x.fillText(nn, -cw / 2 + 103 - x.measureText(nn).width / 2, -ch / 2 + 162);
    x.font = `600 40px ${SERIF}`; lines(x, c.m.name, cw - 236, 2).forEach((l, j) => x.fillText(l, -cw / 2 + 204, -ch / 2 + 110 + j * 46));
    x.font = `500 24px ${MONO}`; x.fillStyle = '#6B6E76'; x.fillText(fmt(startOf(c.m)), -cw / 2 + 204, -ch / 2 + 200);
    x.fillStyle = ink; x.font = `700 26px ${MONO}`; x.fillText(status[c.s], -cw / 2 + 28, ch / 2 - 34); x.restore(); });
  const sheetTop = H - (sq ? 420 : 540);
  if (pic) { x.fillStyle = 'rgba(255,255,255,.94)'; rr(x, 36, sheetTop - 40, W - 72, H - sheetTop + 4, 28); x.fill(); }
  x.fillStyle = ink; x.font = `700 ${sq ? 120 : 150}px ${SERIF}`; x.fillText(`${o.logged.length}/${o.total}`, 70, sheetTop + (sq ? 90 : 110));
  x.font = `500 34px ${SERIF}`; x.fillText('blocks, my way', 80, sheetTop + (sq ? 140 : 160));
  x.font = `500 30px ${MONO}`; const hl = `${o.helped.length} cue${o.helped.length === 1 ? '' : 's'} helped me start`; x.fillText(hl, W - 70 - x.measureText(hl).width, sheetTop + (sq ? 90 : 110));
  x.font = `italic 400 ${sq ? 32 : 36}px ${SERIF}`; lines(x, lineNow(s), W - 140, sq ? 2 : 3).forEach((l, j) => x.fillText(l, 70, sheetTop + (sq ? 215 : 250) + j * 50));
  const y = H - 100, fr = o.total ? o.logged.length / o.total : 0;
  x.fillStyle = '#D9DADD'; rr(x, 70, y, W - 140, 8, 4); x.fill(); x.fillStyle = ink; rr(x, 70, y, Math.max(8, (W - 140) * fr), 8, 4); x.fill(); x.beginPath(); x.arc(70 + (W - 140) * fr, y + 4, 14, 0, 7); x.fill();
  x.font = `500 24px ${MONO}`; x.fillStyle = '#6B6E76'; x.fillText('SUPERSTAR PATTERNS', 70, y + 56); const rt = 'I AM ALREADY HIM'; x.fillText(rt, W - 70 - x.measureText(rt).width, y + 56);
}
const DRAW = { stack: drawStack, collage: drawCollage, stamp: drawStamp, word: drawWord, minimal: drawMinimalS };
let STILLS = [];

/* ---------- drawing a card or a video frame ---------- */
function drawStudio(cv, main, time = 0) {
  const { w: W, h: H } = SH.FORMATS[ST.fmt]; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; shadowText(x, false);
  const playing = main instanceof HTMLVideoElement, dur = playing ? ST.clip[1] - ST.clip[0] : cueLen();
  DRAW[ST.style](x, W, H, main, dayStats(), { t: playing ? time : 0, dur, playing });
}
function cueLen() { const id = ST.bg.kind === 'cue' ? ST.bg.id : cueChoices()[0], mk = id && S.marks[id]; return mk && mk.e != null ? mk.e - (mk.s || 0) : 15; }

/* ---------- video: preview loop and on-device recording (seouk26's recordCard) ---------- */
const VID = { url: null, el: null, raf: 0, duration: 0 };
function videoMime() { if (typeof MediaRecorder === 'undefined') return '';
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported?.(m)) return m; return ''; }
const canMakeVideo = () => 'captureStream' in HTMLCanvasElement.prototype && !!videoMime();
function hiddenVideo(src, muted) {
  const v = document.createElement('video'); v.src = src; v.muted = muted; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' }); // iPhone decodes only videos in the page
  document.body.appendChild(v); return v;
}
const waitFor = (v, ev) => new Promise((res, rej) => { v.addEventListener(ev, () => res(), { once: true }); v.addEventListener('error', () => rej(new Error('video')), { once: true }); });
function stopPreview() { cancelAnimationFrame(VID.raf); if (VID.el) { VID.el.pause(); VID.el.remove(); VID.el = null; } }
async function startPreview(cv) {
  stopPreview(); const v = hiddenVideo(VID.url, true); VID.el = v;
  try { if (v.readyState < 2) await waitFor(v, 'loadeddata'); } catch (e) { toast('Couldn’t open that video. Try another one.'); return; }
  v.currentTime = ST.clip[0]; v.play().catch(() => {});
  const loop = () => { if (VID.el !== v || !cv.isConnected) { if (VID.el === v) stopPreview(); return; }
    if (v.currentTime >= ST.clip[1] || v.ended) { v.currentTime = ST.clip[0]; v.play().catch(() => {}); }
    drawStudio(cv, v, v.currentTime - ST.clip[0]); VID.raf = requestAnimationFrame(loop); };
  loop();
}
async function recordStudio(cv, onProgress) {
  const mimeType = videoMime(), [start, end] = ST.clip, v = hiddenVideo(VID.url, !ST.sound); let ac;
  stopPreview();
  try {
    if (v.readyState < 2) await waitFor(v, 'loadeddata');
    v.currentTime = start; await waitFor(v, 'seeked'); drawStudio(cv, v, 0);
    const stream = cv.captureStream(30);
    if (ST.sound) { ac = new AudioContext(); const dest = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 }), chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = res; });
    await v.play(); rec.start(250);
    await new Promise(res => { const step = () => { if (v.ended || v.currentTime >= end) return res();
      drawStudio(cv, v, v.currentTime - start); onProgress(v.currentTime - start);
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : requestAnimationFrame(step); }; step(); v.addEventListener('ended', res, { once: true }); });
    rec.stop(); await done; stream.getTracks().forEach(t => t.stop());
    return new Blob(chunks, { type: (rec.mimeType || mimeType).split(';')[0] });
  } finally { v.pause(); v.remove(); ac?.close(); }
}

/* ---------- the studio UI ---------- */
/* pictures to choose from: today's helped and played first, then the open or current block, then the blocks you logged.
   Videos are the film-scene cues; songs are the soundtrack tracks. Never empty while the library has anything. */
function pictureChoices() {
  const d = day(), seen = new Set(), vids = [], songs = [];
  const add = id => { const R = REF[id]; if (!R?.r?.yt || seen.has(id)) return; seen.add(id); (R.kind === 'track' ? songs : vids).push(id); };
  (d.cues || []).filter(c => c.helped).map(c => c.ref).reverse().forEach(add);
  Object.entries(d.plays || {}).sort((a, b) => b[1] - a[1]).forEach(([id]) => add(id));
  const blocks = [byId(UI.open), currentMode(), ...outcome().logged.map(x => x.m)].filter(Boolean);
  for (const m of blocks) { m.refs.forEach(r => add(r.id)); (m.fm || []).forEach(n => (LIB.fm.find(f => f.num === n)?.tracks || []).forEach(t => add(t.id))); }
  return { vids: vids.slice(0, 12), songs: songs.slice(0, 12) };
}
function cueChoices() { const p = pictureChoices(); return [...p.vids, ...p.songs]; }
function seg(name, opts, cur) { return `<div class="styles" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button class="btn" data-sh="${name}" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`; }
function studioHTML() {
  const pics = pictureChoices(), video = ST.bg.kind === 'video', minimal = ST.style === 'minimal';
  const s = dayStats(), sug = [['↺ My day, in my words', acosLine(s.o)], ...['Rest counts. I showed up anyway.', 'Same person, appropriate response.', 'I am already him. Today was proof.'].map(t => [t, t])];
  const tones = TONES[ST.style];
  return `<canvas id="card" width="1080" height="1350" aria-label="Share card preview"></canvas>
    <div class="studio">
    <h3>Style</h3>${seg('style', SH.STYLES, ST.style)}
    <h3>Format</h3>${seg('fmt', Object.entries(SH.FORMATS).map(([k, f]) => [k, f.label]), ST.fmt)}
    <h3>Picture</h3><p class="muted" style="margin:0 0 6px">A still from a video or a song, your photo, or a clip of your own video that plays inside the card.</p>
    ${[['Videos', pics.vids], ['Songs', pics.songs]].filter(([, l]) => l.length).map(([h, l]) => `<div class="bgrow-h mono muted">${h}</div><div class="bgs">${l.map(id => `<button class="bgt" data-sh="bg" data-v="cue:${id}" aria-pressed="${ST.bg.kind === 'cue' && ST.bg.id === id}" title="${esc(REF[id].r.title + ' · ' + REF[id].r.scene)}"><img src="${thumb(REF[id].r.yt)}" alt="" data-fallback="">${esc(REF[id].r.title)}</button>`).join('')}</div>`).join('')}
    <div class="bgrow-h mono muted">Yours</div>
    <div class="bgs">
      ${minimal ? `<button class="bgt" data-sh="bg" data-v="plain" aria-pressed="${ST.bg.kind === 'plain' || ST.bg.kind === 'none'}"><span class="sw plain"></span>Plain</button>` : ''}
      <label class="bgt" aria-pressed="${ST.bg.kind === 'photo'}"><span class="sw">＋</span>Your photo<input type="file" accept="image/*" data-sh-file="photo" hidden></label>
      ${canMakeVideo() ? `<label class="bgt" aria-pressed="${video}"><span class="sw">▶</span>Your video<input type="file" accept="video/*" data-sh-file="video" hidden></label>` : ''}
    </div>
    ${video ? `<div class="trim"><label>Start <span class="mono" id="tr-s">${ST.clip[0].toFixed(1)} s</span><input type="range" min="0" max="${Math.max(0, VID.duration - 1).toFixed(1)}" step="0.1" value="${ST.clip[0]}" data-trim="start"></label>
      <label>Length <span class="mono" id="tr-l">${(ST.clip[1] - ST.clip[0]).toFixed(1)} s</span><input type="range" min="1" max="${Math.min(SH.MAX_S, VID.duration).toFixed(1)}" step="0.1" value="${(ST.clip[1] - ST.clip[0]).toFixed(1)}" data-trim="len"></label>
      <label class="chk"><input type="checkbox" data-sh-sound ${ST.sound ? 'checked' : ''}> Keep the video’s sound</label></div>` : ''}
    ${tones ? `<h3>Colour</h3><div class="styles">${tones.map(([c, l]) => `<button class="swatch" data-sh="tone" data-v="${c}" aria-pressed="${ST.tone[ST.style] === c}" aria-label="${l}" title="${l}" style="background:${c.includes('|') ? `linear-gradient(135deg, ${c.split('|')[0]} 50%, ${c.split('|')[1]} 50%)` : c}"></button>`).join('')}</div>` : ''}
    ${ST.style === 'word' ? `<h3>Big word</h3><input data-sh-word value="${esc(ST.word)}" maxlength="14" aria-label="Big word" class="wordin">` : ''}
    <h3>Your line</h3><textarea data-sh-line rows="2" maxlength="160" aria-label="Your line">${esc(lineNow(s))}</textarea>
      <div class="sugs">${sug.map(([l, t]) => `<button class="chip" data-sh="line" data-v="${esc(t)}">${esc(l)}</button>`).join('')}</div>
    </div>
    <div class="row2" style="margin-top:12px"><button class="btn solid" data-act="card-share">${video ? 'Share video' : 'Share picture'}</button><button class="btn" data-act="card-save">${video ? 'Save video' : 'Save picture'}</button></div>
    <div id="rec" class="mono muted" aria-live="polite"></div>`;
}
let studioImg = null;
async function bgImage() {
  if (ST.bg.kind === 'cue' && REF[ST.bg.id]) return cueStill(REF[ST.bg.id].r.yt);
  if (ST.bg.kind === 'photo') return loadImg(ST.bg.url);
  return null;
}
async function loadStills() { const got = await Promise.all(cueChoices().slice(0, 6).map(id => cueStill(REF[id].r.yt).catch(() => null))); STILLS = got.filter(Boolean); }
async function renderStudio(rebuild = true) {
  const box = $('#studio-box'); if (!box) return;
  if (rebuild) box.innerHTML = studioHTML();
  const cv = $('#card'); if (!cv) return;
  if (ST.bg.kind === 'video' && VID.url) { if (!VID.el) startPreview(cv); return; }
  stopPreview();
  try { await document.fonts.ready; } catch (e) {}
  if (!STILLS.length) await loadStills();
  try { studioImg = await bgImage(); } catch (e) { studioImg = null; }
  if (cv.isConnected) drawStudio(cv, studioImg);
}
function pickDefaultBg() {
  STILLS = [];
  if (ST.bg.kind === 'photo' || ST.bg.kind === 'video') return;
  const c = cueChoices(); ST.bg = c.length ? { kind: 'cue', id: ST.bg.kind === 'cue' && c.includes(ST.bg.id) ? ST.bg.id : c[0] } : { kind: 'none' };
}
const made = { sig: '', blob: null };
async function studioBlob() {
  const cv = $('#card');
  if (ST.bg.kind !== 'video') return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('no image')), 'image/png'));
  const sig = JSON.stringify([VID.url, ST]); if (made.sig === sig) return made.blob;
  const total = ST.clip[1] - ST.clip[0], rec = $('#rec');
  try { const b = await recordStudio(cv, t => { if (rec) rec.textContent = `Recording ${t.toFixed(1)} / ${total.toFixed(1)} s`; }); made.sig = sig; made.blob = b; return b; }
  finally { if (rec) rec.textContent = ''; if ($('#card')) startPreview($('#card')); }
}
const fileExt = b => b.type.includes('mp4') ? 'mp4' : b.type.includes('webm') ? 'webm' : 'png';
async function studioSave() {
  const b = await studioBlob(), name = 'superstar-patterns-' + dayKey() + '.' + fileExt(b);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), file = new File([b], name, { type: b.type });
  if (ios && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
async function studioShare() {
  const b = await studioBlob(), file = new File([b], 'superstar-patterns-' + dayKey() + '.' + fileExt(b), { type: b.type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My day in modes' }); } catch (e) {} }
  else { await studioSave(); toast(file.type.startsWith('video') ? 'Video saved. Share it from your files.' : 'Picture saved. Share it from your photos.'); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-sh]'); if (!b || !$('#studio-box')?.contains(b)) return;
  const k = b.dataset.sh, v = b.dataset.v;
  if (k === 'bg') { if (VID.url && ST.bg.kind === 'video') stopPreview(); ST.bg = v === 'plain' ? { kind: 'plain' } : { kind: 'cue', id: v.slice(4) }; }
  else if (k === 'line') ST.line = v;
  else if (k === 'tone') ST.tone[ST.style] = v;
  else ST[k] = v;
  renderStudio();
});
document.addEventListener('change', async e => {
  const el = e.target; if (!$('#studio-box')?.contains(el)) return;
  if (el.dataset.shFile && el.files[0]) {
    const f = el.files[0], url = URL.createObjectURL(f); el.value = '';
    if (el.dataset.shFile === 'photo') { if (ST.bg.url) URL.revokeObjectURL(ST.bg.url); ST.bg = { kind: 'photo', url }; return renderStudio(); }
    const v = document.createElement('video'); v.preload = 'metadata'; v.src = url;
    try { await waitFor(v, 'loadedmetadata'); } catch (err) { URL.revokeObjectURL(url); return toast('Couldn’t open that video. Try another one.'); }
    if (VID.url) URL.revokeObjectURL(VID.url); stopPreview();
    VID.url = url; VID.duration = v.duration || 0; ST.clip = [0, Math.round(Math.min(VID.duration, SH.MAX_S) * 10) / 10]; ST.bg = { kind: 'video' };
    return renderStudio();
  }
  if (el.dataset.shSound != null) { ST.sound = el.checked; return; }
});
document.addEventListener('input', e => {
  const el = e.target; if (!$('#studio-box')?.contains(el)) return;
  if (el.dataset.shLine != null) { ST.line = el.value; if (ST.bg.kind !== 'video') drawStudio($('#card'), studioImg); }
  if (el.dataset.shWord != null) { ST.word = el.value; if (ST.bg.kind !== 'video') drawStudio($('#card'), studioImg); }
  if (el.dataset.trim) { const len = ST.clip[1] - ST.clip[0];
    if (el.dataset.trim === 'start') { const s = +el.value; ST.clip = [s, Math.min(VID.duration, s + len)]; if (VID.el) VID.el.currentTime = s; }
    else ST.clip = [ST.clip[0], Math.min(VID.duration, ST.clip[0] + +el.value)];
    $('#tr-s').textContent = ST.clip[0].toFixed(1) + ' s'; $('#tr-l').textContent = (ST.clip[1] - ST.clip[0]).toFixed(1) + ' s'; }
});
