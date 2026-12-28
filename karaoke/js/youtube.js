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
export class Video {
  /** onDead(id): tego filmu nie da się tu odtworzyć. onEnd: film dobiegł końca. */
  constructor(box, { onDead, onEnd }) { Object.assign(this, { box, onDead, onEnd, at: 0, stamp: 0 }); }

  async open(id) {
    const YT = await loadApi();
    this.id = id;
    this.fading = null;
    this.at = this.stamp = 0;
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
          onError: () => { this.playing = false; ready(); this.onDead(this.id); },
          onStateChange: (e) => { this.playing = e.data === 1; if (e.data === 0) this.onEnd(); },
        },
      });
    });
  }

  /** speed 2 służy do szybkiego przygotowania ścieżki; wysokość dźwięków się nie zmienia. */
  play(from = 0, speed = 1) { this.fading = null; this.speed = speed; this.player.setPlaybackRate?.(speed); this.at = this.stamp = 0; this.player.unMute(); this.player.setVolume(100); this.player.seekTo(from, true); this.player.playVideo(); }

  /** Czas piosenki w sekundach. Odtwarzacz podaje go skokami, więc między nimi liczymy sami. */
  time() {
    if (!this.player?.getCurrentTime) return 0;
    const real = this.player.getCurrentTime() || 0;
    const now = performance.now() / 1000;
    if (real !== this.at) { this.at = real; this.stamp = now; }
    return this.at + (this.playing && this.stamp ? Math.min(0.6, now - this.stamp) * (this.speed || 1) : 0);
  }

  get moving() { return this.playing && this.stamp && performance.now() / 1000 - this.stamp < 0.6; }

  async fade() {
    const my = this.fading = {}; // nowy start przerywa wyciszanie poprzedniego
    for (let v = 90; v >= 0; v -= 10) { if (this.fading !== my) return; this.player.setVolume(v); await new Promise((r) => { setTimeout(r, 120); }); }
    if (this.fading === my) this.player.pauseVideo();
  }

  get total() { return this.player?.getDuration?.() || 0; }

  stop() { this.fading = null; this.playing = false; this.player?.pauseVideo?.(); }
}
