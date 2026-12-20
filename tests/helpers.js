// Shared setup for the v1 checks in docs/PLAN.md.
// The site loads fonts, thumbnails and the YouTube IFrame API from the internet.
// Tests stay offline: fonts and thumbnails are blocked (the app falls back to its covers),
// and the IFrame API is replaced by a small fake that fires the same state events.
const { expect } = require('@playwright/test');

// 2:05 PM on Monday 21 December 2026: inside 08 Sales Awakening (1:30–4:00 PM).
const AT_2_05 = new Date(2026, 11, 21, 14, 5, 0);

// A stand-in for https://www.youtube.com/iframe_api. It keeps the calls the app makes
// (Player, loadVideoById, cueVideoById, playVideo, pauseVideo, seekTo, getCurrentTime, getDuration)
// and fires onStateChange with PLAYING / PAUSED / ENDED like the real player.
const FAKE_YT = `
var YT;
(function () {
  var PS = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
  function Player(id, opts) {
    var el = document.getElementById(id), f = document.createElement('div');
    f.id = id; f.className = 'fake-yt'; f.dataset.video = opts.videoId; el.replaceWith(f);
    this.el = f; this.opts = opts; this.t = 0; this.state = PS.UNSTARTED; window.__ytPlayer = this;
    var self = this;
    setTimeout(function () { opts.events.onReady && opts.events.onReady({ target: self });
      if (opts.playerVars && opts.playerVars.autoplay) self.playVideo(); }, 10);
  }
  Player.prototype._set = function (s) { this.state = s; this.opts.events.onStateChange({ data: s, target: this }); };
  Player.prototype.playVideo = function () { this._set(PS.PLAYING); };
  Player.prototype.pauseVideo = function () { this._set(PS.PAUSED); };
  Player.prototype.end = function () { this._set(PS.ENDED); };
  Player.prototype.loadVideoById = function (o) { this.el.dataset.video = o.videoId; this.t = o.startSeconds || 0; this._set(PS.BUFFERING); this._set(PS.PLAYING); };
  Player.prototype.cueVideoById = function (o) { this.el.dataset.video = o.videoId; this._set(PS.CUED); };
  Player.prototype.seekTo = function (s) { this.t = s; };
  Player.prototype.getCurrentTime = function () { return this.t; };
  Player.prototype.getDuration = function () { return 120; };
  // Like the real iframe_api, declare a global var YT: the app must not declare its own YT.
  var YT = { Player: Player, PlayerState: PS }; window.YT = YT;
  if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady();
})();
`;

/**
 * Open the app at a fixed clock time, offline, and collect page errors.
 * youtube: 'fake' (stub the IFrame API) or 'blocked' (the preview can't load).
 */
async function openApp(page, { at = AT_2_05, youtube = 'fake', path = '/', storage, api } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.clock.setFixedTime(at);
  await page.route(/fonts\.(googleapis|gstatic)\.com|i\.ytimg\.com/, r => r.abort());
  await page.route(/youtube\.com\/iframe_api/, r => youtube === 'fake'
    ? r.fulfill({ contentType: 'text/javascript', body: FAKE_YT })
    : r.abort());
  // Links that open YouTube in a new tab must not reach the network.
  await page.context().route(/youtube\.com\/embed\//, r => r.fulfill({ contentType: 'text/html', body: '<title>embed</title>' }));
  await page.context().route(/youtube\.com\/watch/, r => r.fulfill({ contentType: 'text/html', body: '<title>YouTube</title>' }));
  // Signed out unless a test routes /api/* itself (Cloudflare Access answers 401 / a redirect).
  await page.route('**/api/**', api || (r => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"signed out"}' })));
  if (storage) await page.addInitScript(s => localStorage.setItem('ssp.v1', s), JSON.stringify(storage));
  await page.goto(path);
  await expect(page.locator('#left h1, #shared h1').first()).toBeAttached();
  return errors;
}

const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('ssp.v1') || '{}'));
const isPhone = page => page.viewportSize().width < 760;
const box = loc => loc.boundingBox();

module.exports = { AT_2_05, FAKE_YT, openApp, state, isPhone, box, expect };
