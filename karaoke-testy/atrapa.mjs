// Atrapa YouTube, mikrofonu i dźwięku karty: testy nie potrzebują internetu ani prawdziwego śpiewu.
/** `voices`: co śpiewają kanały mikrofonu: 'dobrze', 'zle' albo null (cisza). `dead`: filmy, których nie wolno osadzać. */
/** Własna, zmyślona piosenka testowa: plik UltraStar z ciszą na początku krótszą o 0,75 s niż w filmie oraz te same słowa w LRC. */
const MEL = [2, 4, 6, 7, 9, 7, 6, 4]; const SYL = ['Świe', 'ci ', 'słoń', 'ce ', 'nad ', 'ło', 'dzią', ''];
const beats = [...Array(28).keys()].filter((k) => k % 8 < 7);
export const ULTRA = ['#TITLE:Test', '#ARTIST:Atrapa', '#BPM:60', '#GAP:-750', ...beats.flatMap((k) => [`${k % 8 === 4 ? '*' : ':'} ${k * 2} 2 ${MEL[k % 8]} ${SYL[k % 8]}`, ...(k % 8 === 6 ? [`- ${k * 2 + 2}`] : [])]), 'E'].join('\r\n');
export const LRC = [0, 4, 8, 12].map((t) => `[00:${String(t).padStart(2, '0')}.00] Świeci słońce nad łodzią`).join('\n');
export async function fake(page, { voices = ['dobrze', 'zle'], dead = [], length = 14, micLag = 0.22, tabLag = 0.06, lyrics = true, lengths = {}, label = 'Wireless PRO RX', phone = false } = {}) {
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: `(${stub})(${JSON.stringify({ dead, length, lengths, phone })});` }));
  await page.route('https://lrclib.net/**', (r) => r.fulfill({ json: lyrics ? [{ trackName: 'Czy ten pan i pani', artistName: 'Ania Wyszkoni', duration: length, syncedLyrics: LRC }] : [], headers: { 'access-control-allow-origin': '*' } }));
  await page.addInitScript(({ voices, micLag, tabLag, label, phone }) => {
    const MEL = [62, 64, 66, 67, 69, 67, 66, 64];
    const hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const make = (build, ch) => { const c = new AudioContext(); const d = new MediaStreamAudioDestinationNode(c, { channelCount: ch }); build(c, d); return d.stream; };
    // wszystko, co strona gra na głośnikach, słyszy też mikrofon i karta, każde ze swoim opóźnieniem
    const outs = []; const real = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination) { const d = new MediaStreamAudioDestinationNode(this.context); real.call(this, d); outs.push(d.stream); } return real.call(this, to, ...a); };
    const room = (c, to, lag) => { let k = 0; setInterval(() => { for (; k < outs.length; k++) c.createMediaStreamSource(outs[k]).connect(new DelayNode(c, { delayTime: lag, maxDelayTime: 1 })).connect(new GainNode(c, { gain: 0.3 })).connect(to); }, 20); };
    const line = (c, to, ...rest) => { const s = make((x, d) => tune(x, d, ...rest), 1); c.createMediaStreamSource(s).connect(to); }; // przez drugi strumień, jak piski
    const tune = (c, to, shift, gain, type, lag) => { // nuta co pół sekundy, w rytmie zegara filmu
      const o = new OscillatorNode(c, { type }); const g = new GainNode(c, { gain: 0 }); o.connect(g).connect(to); o.start();
      setInterval(() => { const v = window.__film; const at = () => Math.max(0, v.t() - lag * (v.r || 1)); const on = v?.state === 1 && !v.m; g.gain.value = on && at() % 4 < 3.4 ? gain : 0; if (on) { const k = Math.floor(at() * 2); o.frequency.value = hz(MEL[k % 8] + shift(k)); } }, 10);
    };
    navigator.mediaDevices.getUserMedia = async () => make((c, d) => { const m = new ChannelMergerNode(c, { numberOfInputs: 2 }); m.connect(d);
      window.__glosy = voices;
      voices.forEach((v, i) => { const g = new GainNode(c); g.connect(m, 0, i); if (v) line(c, g, v === 'dobrze' ? () => -12 : (k) => -12 + [3.4, -2.6, 1.5, 4.4][k % 4], 0.2, 'triangle', micLag); room(c, g, micLag); }); const n = new OscillatorNode(c, { frequency: 200 }); const ng = new GainNode(c, { gain: 0.0004 }); n.connect(ng); ng.connect(m, 0, 0); ng.connect(m, 0, 1); n.start();
      // przed piosenką każdy mówi do swojego mikrofonu
      voices.forEach((v, i) => { if (!v) return; const s = new OscillatorNode(c, { frequency: 150 }); const sg = new GainNode(c, { gain: 0 }); const cut = new GainNode(c); s.connect(sg); sg.connect(cut); cut.connect(m, 0, i); s.start(); for (let k = 0; k < 400; k++) { sg.gain.setValueAtTime(k % 2 === i ? 0.1 : 0, c.currentTime + k * 0.5); } setInterval(() => { const v = window.__film; cut.gain.value = v?.state === 1 && !v.m ? 0 : 1; }, 20); });
    }, 2);
    Object.defineProperty(MediaStreamTrack.prototype, 'label', { get: () => label });
    if (phone) { delete MediaDevices.prototype.getDisplayMedia; return; }
    navigator.mediaDevices.getDisplayMedia = async () => { const s = make((c, d) => { for (const [i, m] of [50, 57, 62].entries()) { const o = new OscillatorNode(c, { type: 'triangle', frequency: hz(m) }); const g = new GainNode(c, { gain: 0.03 }); o.connect(g).connect(d); o.start(); } line(c, d, () => 0, 0.2, 'triangle', tabLag); room(c, d, tabLag); }, 1); return s; };
  }, { voices, micLag, tabLag, label, phone });
}
function stub({ dead, length, lengths, phone }) {
  class Player {
    constructor(el, o) { const f = document.createElement('div'); f.textContent = 'film ' + o.videoId; f.style.cssText = 'display:grid;place-items:center;color:#fff'; el.replaceWith(f); this.f = f; this.ev = o.events; this.base = 0; this.state = 5; window.__film = this; setTimeout(() => { this.ev.onReady({}); this.cueVideoById(o.videoId); }, 50); }
    cueVideoById(id) { this.id = id; this.f.textContent = 'film ' + id; this.base = 0; this.state = 5; if (dead.includes(id)) setTimeout(() => this.ev.onError({ data: 150 }), 60); }
    loadVideoById(id) { this.cueVideoById(id); if (!dead.includes(id)) setTimeout(() => this.playVideo(), 40); }
    getPlayerState() { return this.state; } getVideoData() { return { video_id: this.id, title: 'Czy ten pan i pani', author: 'Ania Wyszkoni - Topic' }; }
    set(s) { if (this.state === 1 && s !== 1) this.base = this.t(); this.state = s; if (s === 1) this.from = performance.now(); this.ev.onStateChange({ data: s }); }
    t() { return this.state === 1 ? this.base + (performance.now() - this.from) / 1000 * (this.r || 1) : this.base; }
    setPlaybackRate(r) { this.r = r; } getDuration() { return lengths[this.id] || length; }
    playVideo() { if (phone && !this.touched) { this.f.onclick = () => { this.touched = true; this.playVideo(); }; return; } clearTimeout(this.end); this.set(1); this.end = setTimeout(() => this.state === 1 && this.set(0), length * 1000 / (this.r || 1)); }
    pauseVideo() { clearTimeout(this.end); this.set(2); }
    seekTo(t) { this.nextAt = 0; this.base = t; this.from = performance.now(); }
    getCurrentTime() { const n = performance.now(); if (this.state !== 1) return this.shown = this.base; if (n > (this.nextAt || 0)) { this.shown = this.t() - 0.03 * Math.random(); this.nextAt = n + 150 + 200 * Math.random(); } return this.shown; }
    mute() { this.m = true; } unMute() { this.m = false; } setVolume() {}
  }
  window.YT = { Player }; window.onYouTubeIframeAPIReady();
}
