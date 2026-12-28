// Atrapa YouTube, mikrofonu i dźwięku karty: testy nie potrzebują internetu ani prawdziwego śpiewu.
/** `voices`: co śpiewają kanały mikrofonu: 'dobrze', 'zle' albo null (cisza). `dead`: filmy, których nie wolno osadzać. */
export async function fake(page, { voices = ['dobrze', 'zle'], dead = [], length = 14 } = {}) {
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: `(${stub})(${JSON.stringify({ dead, length })});` }));
  await page.addInitScript(({ voices }) => {
    const MEL = [62, 64, 66, 67, 69, 67, 66, 64];
    const hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const make = (build, ch) => { const c = new AudioContext(); const d = new MediaStreamAudioDestinationNode(c, { channelCount: ch }); build(c, d); return d.stream; };
    const line = (c, to, shift, gain, type) => { // nuta co pół sekundy, w rytmie zegara filmu
      const o = new OscillatorNode(c, { type }); const g = new GainNode(c, { gain: 0 }); o.connect(g).connect(to); o.start();
      setInterval(() => { const v = window.__film; const on = v?.state === 1; g.gain.value = on && v.t() % 4 < 3.4 ? gain : 0; if (on) { const k = Math.floor(v.t() * 2); o.frequency.value = hz(MEL[k % 8] + shift(k)); } }, 10);
    };
    navigator.mediaDevices.getUserMedia = async () => make((c, d) => { const m = new ChannelMergerNode(c, { numberOfInputs: 2 }); m.connect(d);
      window.__glosy = voices;
      voices.forEach((v, i) => { const g = new GainNode(c); g.connect(m, 0, i); if (v) line(c, g, v === 'dobrze' ? () => -12 : (k) => -12 + [3.4, -2.6, 1.5, 4.4][k % 4], 0.2, 'triangle'); }); const n = new OscillatorNode(c, { frequency: 200 }); const ng = new GainNode(c, { gain: 0.0004 }); n.connect(ng); ng.connect(m, 0, 0); ng.connect(m, 0, 1); n.start();
      // przed piosenką każdy mówi do swojego mikrofonu
      voices.forEach((v, i) => { if (!v) return; const s = new OscillatorNode(c, { frequency: 150 }); const sg = new GainNode(c, { gain: 0 }); s.connect(sg); sg.connect(m, 0, i); s.start(); for (let k = 0; k < 400; k++) { sg.gain.setValueAtTime(k % 2 === i ? 0.1 : 0, c.currentTime + k * 0.5); } setInterval(() => { if (window.__film?.state === 1) { sg.disconnect(); } }, 20); });
    }, 2);
    navigator.mediaDevices.getDisplayMedia = async () => { const s = make((c, d) => { for (const [i, m] of [50, 57, 62].entries()) { const o = new OscillatorNode(c, { type: 'triangle', frequency: hz(m) }); const g = new GainNode(c, { gain: 0.03 }); o.connect(g).connect(d); o.start(); } line(c, d, () => 0, 0.2, 'triangle'); }, 1); return s; };
  }, { voices });
}
function stub({ dead, length }) {
  class Player {
    constructor(el, o) { const f = document.createElement('div'); f.textContent = 'film ' + o.videoId; f.style.cssText = 'display:grid;place-items:center;color:#fff'; el.replaceWith(f); this.f = f; this.ev = o.events; this.base = 0; this.state = 5; window.__film = this; setTimeout(() => { this.ev.onReady({}); this.cueVideoById(o.videoId); }, 50); }
    cueVideoById(id) { this.id = id; this.f.textContent = 'film ' + id; this.base = 0; this.state = 5; if (dead.includes(id)) setTimeout(() => this.ev.onError({ data: 150 }), 60); }
    set(s) { if (this.state === 1 && s !== 1) this.base = this.t(); this.state = s; if (s === 1) this.from = performance.now(); this.ev.onStateChange({ data: s }); }
    t() { return this.state === 1 ? this.base + (performance.now() - this.from) / 1000 * (this.r || 1) : this.base; }
    setPlaybackRate(r) { this.r = r; } getDuration() { return length; }
    playVideo() { clearTimeout(this.end); this.set(1); this.end = setTimeout(() => this.state === 1 && this.set(0), length * 1000 / (this.r || 1)); }
    pauseVideo() { clearTimeout(this.end); this.set(2); }
    seekTo(t) { this.base = t; this.from = performance.now(); }
    getCurrentTime() { return Math.floor(this.t() * 5) / 5; }
    mute() { this.m = true; } unMute() { this.m = false; } setVolume() {}
  }
  window.YT = { Player }; window.onYouTubeIframeAPIReady();
}
