// Odtwarzacz YouTube (oficjalny IFrame API). Nic nie nakładamy na film: ścieżka i punkty są obok.
let api = null;
function loadApi() {
  api ||= new Promise((resolve, reject) => {
    globalThis.onYouTubeIframeAPIReady = () => resolve(globalThis.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; reject(new Error('youtube')); };
    document.head.append(s);
  });
  return api;
}
/** Równy zegar z nierównych odczytów. YouTube podaje czas skokami i z poślizgiem, więc śledzimy przesunięcie, a nie pojedyncze wartości. */
export class Clock {
  constructor() { this.clear(); }

  clear() { this.seen = []; this.off = null; this.real = null; this.moved = -9; }

  /** real: odczyt z odtwarzacza, now: zegar komputera (sekundy). */
  sample(real, now, speed = 1) {
    if (real !== this.real) { this.moved = now; this.real = real; }
    this.seen.push([now, real - now * speed]);
    while (this.seen[0][0] < now - 2.5) this.seen.shift();
    // odczyt bywa spóźniony, prawie nigdy przyspieszony, dlatego liczą się najwyższe
    const all = this.seen.map((x) => x[1]).sort((a, b) => a - b);
    const goal = all[Math.floor((all.length - 1) * 0.92)];
    const dt = this.last ? Math.min(0.1, now - this.last) : 0;
    this.last = now;
    if (this.off == null || Math.abs(goal - this.off) > 0.4) this.off = goal;
    else this.off += (goal - this.off) * Math.min(1, dt * (this.seen.length < 60 ? 6 : 1.5));
    return now * speed + this.off;
  }
}
export class Video {
  /** onDead(id): tego filmu nie da się tu odtworzyć. onEnd: film dobiegł końca. */
  constructor(box, { onDead, onEnd }) { Object.assign(this, { box, onDead, onEnd, clock: new Clock(), playing: false }); }

  async open(id) {
    const YT = await loadApi();
    this.id = id;
    this.fading = null;
    this.clock.clear();
    this.playing = false;
    if (this.player) { this.player.cueVideoById(id); this.player.unMute(); this.player.setVolume(100); return; }
    const spot = document.createElement('div');
    this.box.replaceChildren(spot);
    await new Promise((ready) => {
      this.player = new YT.Player(spot, {
        width: '100%', height: '100%', videoId: id,
        playerVars: { rel: 0, playsinline: 1, disablekb: 1, fs: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: ready,
          onError: () => { if (this.probing) { this.probing(null); ready(); return; } this.playing = false; ready(); this.onDead(this.id); },
          onStateChange: (e) => { if (this.probing) return; this.playing = e.data === 1; this.clock.clear(); if (e.data === 0) this.onEnd(); },
        },
      });
    });
  }

  /** Sprawdza po cichu, czy film da się tu odtworzyć, ile trwa i jak się nazywa. Null, gdy się nie da. */
  async probe(id) {
    let timer;
    const found = new Promise((r) => { this.probing = r; });
    if (!this.player) await this.open(id);
    this.player.mute(); this.player.loadVideoById(id);
    const t0 = performance.now();
    timer = setInterval(() => {
      const p = this.player; const d = p.getVideoData?.() || {};
      if (p.getPlayerState() === 1 && p.getDuration() > 0 && p.getCurrentTime() > 0 && (!d.video_id || d.video_id === id)) this.probing?.({ total: p.getDuration(), name: `${d.title || ''} ${d.author || ''}` });
      else if (performance.now() - t0 > 7000) this.probing?.('cisza');
    }, 60);
    const got = await found;
    clearInterval(timer);
    this.player.pauseVideo();
    await new Promise((r) => { setTimeout(r, 80); });
    this.probing = null;
    this.id = null;
    return got;
  }

  volume(v) { this.player?.setVolume(v); }

  /** speed 2 służy do szybkiego przygotowania ścieżki; wysokość dźwięków się nie zmienia. */
  play(from = 0, speed = 1) { this.fading = null; this.speed = speed; this.player.setPlaybackRate?.(speed); this.clock.clear(); this.player.unMute(); this.player.setVolume(100); this.player.seekTo(from, true); this.player.playVideo(); }

  /** Czas piosenki w sekundach. */
  time() {
    const real = this.player?.getCurrentTime?.() || 0;
    return this.playing ? this.clock.sample(real, performance.now() / 1000, this.speed || 1) : real;
  }

  get moving() { this.time(); return this.playing && !!this.clock.real && performance.now() / 1000 - this.clock.moved < 0.7; }

  async fade() {
    const my = this.fading = {}; // nowy start przerywa wyciszanie poprzedniego
    for (let v = 90; v >= 0; v -= 10) { if (this.fading !== my) return; this.player.setVolume(v); await new Promise((r) => { setTimeout(r, 120); }); }
    if (this.fading === my) this.player.pauseVideo();
  }

  get total() { return this.player?.getDuration?.() || 0; }

  stop() { this.fading = null; this.playing = false; this.player?.pauseVideo?.(); }
}
