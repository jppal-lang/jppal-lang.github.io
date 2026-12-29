// Uszy gry: mikrofon (jeden albo dwa w osobnych kanałach, jak RØDE w trybie Split) i dźwięk karty z podkładem.
// Wszystko liczy się na tym urządzeniu. Nic nie jest nagrywane ani wysyłane.
import { pitch, loudness, chroma, salience, loudest, centre } from './ocena.js';

export const inputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');

export class Mic {
  async open(deviceId) {
    this.close();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
    this.track = this.stream.getAudioTracks()[0];
    this.ctx = new AudioContext();
    this.ctx.resume();
    const src = this.ctx.createMediaStreamSource(this.stream);
    const split = this.ctx.createChannelSplitter(2);
    src.connect(split);
    this.ears = [0, 1].map((c) => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; split.connect(a, c); return a; });
    this.raw = new Float32Array(2048);
    this.split = false; // czy lewy i prawy kanał to naprawdę dwa różne mikrofony
    this.apart = [0, 0];
    this.unlike = 0;
  }

  get label() { return this.track?.label || ''; }
  get live() { return this.track?.readyState === 'live'; }

  /** Dwie ramki { midi, clear, vol }: lewy i prawy kanał. */
  read() {
    const bufs = this.ears.map((ear) => {
      ear.getFloatTimeDomainData(this.raw);
      const half = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) half[i] = (this.raw[2 * i] + this.raw[2 * i + 1]) / 2;
      return half;
    });
    const vol = bufs.map(loudness);
    // odbiornik RØDE w trybie Split daje dwa różne kanały już w ciszy, a w trybie Merged dwa jednakowe
    if (this.trusted && !this.split) {
      let diff = 0; let all = 0;
      for (let i = 0; i < 1024; i++) { diff += (bufs[0][i] - bufs[1][i]) ** 2; all += bufs[0][i] ** 2 + bufs[1][i] ** 2; }
      if (all > 1e-6 && diff > 0.05 * all && Math.min(...vol) > 1e-5 && ++this.unlike > 12) this.split = true;
    }
    // inny sprzęt: dwa mikrofony są wtedy, gdy każdy kanał choć przez chwilę był wyraźnie głośniejszy od drugiego
    const [hi, lo] = vol[0] > vol[1] ? [0, 1] : [1, 0];
    if (vol[hi] > 0.015 && vol[hi] > 3 * vol[lo] && ++this.apart[hi] > 6 && this.apart[lo] > 6) this.split = true;
    return bufs.map((b, i) => ({ ...(vol[i] > 0.004 ? pitch(b, this.ctx.sampleRate / 2) : { midi: 0, clear: 0 }), vol: vol[i] }));
  }

  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.ctx?.close(); this.stream = this.ctx = this.track = null; }
}

/** Podkład: przeglądarka prosi o zgodę na dźwięk tej karty. */
export class Music {
  static get possible() { return !!navigator.mediaDevices?.getDisplayMedia; }

  async open() {
    this.close();
    this.stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false }, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
    this.track = this.stream.getAudioTracks()[0];
    if (!this.track) { this.close(); throw new Error('bez dźwięku'); }
    this.room = false;
    this.listen();
  }

  /** Bez dźwięku karty: piosenkę z głośników słyszy mikrofon. Tylko do ułożenia nut, gdy nikt nie śpiewa. */
  fromMic(mic) {
    this.close();
    this.track = mic.track;
    this.stream = new MediaStream([this.track]);
    this.room = true;
    this.listen();
  }

  listen() {
    this.ctx = new AudioContext();
    this.ctx.resume();
    this.ear = this.ctx.createAnalyser();
    this.ear.fftSize = 8192;
    this.ear.smoothingTimeConstant = 0;
    const src = this.ctx.createMediaStreamSource(new MediaStream([this.track]));
    src.connect(this.ear);
    // różnica kanałów: to, czego nie ma na środku stereo
    this.edge = new AnalyserNode(this.ctx, { fftSize: 8192, smoothingTimeConstant: 0 });
    const pair = new ChannelSplitterNode(this.ctx, { numberOfOutputs: 2 });
    const [plus, minus] = [0.5, -0.5].map((gain) => new GainNode(this.ctx, { gain }));
    const both = new GainNode(this.ctx, { channelCount: 2, channelCountMode: 'explicit' });
    src.connect(both).connect(pair); pair.connect(plus, 0); pair.connect(minus, 1); plus.connect(this.edge); minus.connect(this.edge);
    this.rim = new Float32Array(this.edge.frequencyBinCount);
    this.db = new Float32Array(this.ear.frequencyBinCount);
  }

  get live() { return this.track?.readyState === 'live'; }

  read() {
    if (!this.live) return { chord: null, sal: null, lead: null, vol: 0 };
    this.ear.getFloatFrequencyData(this.db);
    this.edge.getFloatFrequencyData(this.rim);
    const hz = this.ctx.sampleRate / this.ear.fftSize;
    this.wave ||= new Float32Array(1024);
    this.ear.getFloatTimeDomainData(this.wave);
    const sal = salience(this.room ? this.db : centre(this.db, this.rim), hz);
    return { chord: chroma(this.db, hz), sal, lead: loudest(sal), vol: Math.min(1, loudness(this.wave) * 4) };
  }

  close() { if (!this.room) this.stream?.getTracks().forEach((t) => t.stop()); this.ctx?.close(); this.stream = this.ctx = this.track = null; }
}
