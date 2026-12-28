// Scena koncertowa rysowana w kodzie: reflektory, dym, publiczność, iskry i konfetti. Światła reagują na muzykę.
const rnd = (a, b) => a + Math.random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export class Stage {
  constructor(back, front, colors) {
    this.colors = colors;
    this.back = back; this.front = front;
    this.b = back.getContext('2d'); this.f = front.getContext('2d');
    this.level = 0; this.beat = 0; this.power = [0, 0]; this.mood = 'czeka'; // czeka, spiew, final
    this.bits = [];
    this.winner = null;
    this.crowd = Array.from({ length: 64 }, (_, i) => ({ x: (i + rnd(-0.35, 0.35)) / 63, r: rnd(0.022, 0.034), y: rnd(0, 0.035), ph: rnd(0, 6), up: Math.random() < 0.34 }));
    this.dust = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.004, 0.02), r: rnd(0.6, 2) }));
    this.last = 0;
    const loop = (ms) => { if (ms - this.last > 28) { this.paint(ms / 1000, Math.min(0.06, (ms - this.last) / 1000)); this.last = ms; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  /** Głośność podkładu 0..1. Nagły wzrost to uderzenie: światła błyskają. */
  music(v) { if (v > this.level * 1.25 + 0.03) this.beat = 1; this.level += (v - this.level) * 0.3; }

  fit(cv, scale) {
    const w = Math.round(innerWidth * scale); const h = Math.round(innerHeight * scale);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return [w, h];
  }

  paint(t, dt) {
    const g = this.b; const [w, h] = this.fit(this.back, 0.6);
    this.beat *= 0.88;
    const live = this.mood === 'spiew' ? 0.35 + 0.65 * Math.min(1, this.level * 1.4) : this.mood === 'final' ? 0.9 : 0.4;
    g.globalCompositeOperation = 'source-over';
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#150817'); sky.addColorStop(0.55, '#3a1230'); sky.addColorStop(1, '#0d0510');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // poświata za ekranem
    const glow = g.createRadialGradient(w / 2, h * 0.38, h * 0.05, w / 2, h * 0.38, w * 0.55);
    glow.addColorStop(0, `rgba(255,150,90,${0.34 * live + 0.22 * this.beat})`); glow.addColorStop(1, 'rgba(255,90,120,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    // reflektory: z lewej kolor pierwszej osoby, z prawej drugiej
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const left = i < 5; const k = left ? i : i - 5;
      const x = w * (left ? 0.03 + k * 0.095 : 0.97 - k * 0.095);
      const swing = calm ? 0 : Math.sin(t * (0.35 + k * 0.07) + i * 1.7) * 0.32;
      const own = this.mood === 'final' && this.winner != null ? this.winner : left ? 0 : 1;
      const a = (left ? 1 : -1) * (0.12 + k * 0.05) + swing;
      const len = h * 1.25; const wide = 0.07 + 0.03 * this.power[left ? 0 : 1];
      const col = k === 4 ? '255,226,170' : this.colors[own];
      const beam = g.createRadialGradient(x, -h * 0.03, 0, x, 0, len);
      const s = (0.2 * live + 0.26 * this.power[left ? 0 : 1] + 0.12 * this.beat);
      beam.addColorStop(0, `rgba(${col},${Math.min(0.75, s * 1.8)})`); beam.addColorStop(0.5, `rgba(${col},${s * 0.45})`); beam.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = beam; g.beginPath(); g.moveTo(x, -h * 0.03);
      g.lineTo(x + Math.sin(a - wide) * len, Math.cos(a - wide) * len); g.lineTo(x + Math.sin(a + wide) * len, Math.cos(a + wide) * len); g.fill();
      const lamp = g.createRadialGradient(x, 0, 0, x, 0, h * 0.05);
      lamp.addColorStop(0, `rgba(255,250,235,${0.6 + 0.4 * this.beat})`); lamp.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = lamp; g.fillRect(x - h * 0.05, 0, h * 0.1, h * 0.05);
    }
    for (const d of this.dust) { d.y -= d.v * dt * 3; if (d.y < 0) { d.y = 1; d.x = Math.random(); } g.fillStyle = `rgba(255,225,190,${0.1 + 0.3 * live * (1 - d.y)})`; g.beginPath(); g.arc((d.x + Math.sin(t * 0.3 + d.r * 9) * 0.01) * w, d.y * h, d.r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    // publiczność
    const jump = this.mood === 'czeka' ? 0.003 : 0.006 + 0.012 * Math.max(this.level, this.mood === 'final' ? 1 : 0);
    for (const row of [0, 1]) {
      g.fillStyle = row ? '#070308' : '#1c0a1c';
      for (const [i, p] of this.crowd.entries()) {
        if (i % 2 !== row) continue;
        const r = p.r * w * (row ? 0.95 : 0.75);
        const x = p.x * w; const y = h * (row ? 0.975 : 0.93) + p.y * h - (calm ? 0 : Math.abs(Math.sin(t * 3.4 + p.ph)) * jump * h);
        g.beginPath(); g.arc(x, y, r * 0.5, 0, 7); g.ellipse(x, y + r * 1.25, r * 1.05, r * 0.85, 0, 0, 7); g.fill();
        if (p.up && this.mood !== 'czeka') { const s = Math.sin(t * 2.6 + p.ph) * r * 0.35; g.strokeStyle = g.fillStyle; g.lineWidth = r * 0.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + r * 0.8, y + r); g.quadraticCurveTo(x + r * 1.05, y - r * 0.2, x + r * 0.85 + s, y - r * 1.5); g.stroke(); }
      }
    }
    this.sparks(dt);
  }

  sparks(dt) {
    const g = this.f; const [w, h] = this.fit(this.front, 1);
    g.clearRect(0, 0, w, h);
    if (!this.bits.length) return;
    this.bits = this.bits.filter((p) => (p.life -= dt) > 0 && p.y < h + 30);
    for (const p of this.bits) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = Math.min(1, p.life * 2.5);
      g.fillStyle = p.c;
      if (p.paper) { p.a += p.spin * dt; p.vx *= 0.992; p.vy = Math.min(p.vy, 190); g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(p.a * 2.3)); g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r * Math.min(1, p.life * 3), 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  spark(x, y, rgb, n = 2) { if (calm || this.bits.length > 500) return; for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: rnd(-160, 40), vy: rnd(-190, 60), g: 420, r: rnd(1.5, 4), life: rnd(0.25, 0.7), c: Math.random() < 0.35 ? '#fff6dd' : `rgb(${rgb})` }); }

  confetti(rgb) { if (calm) return; for (let i = 0; i < 260; i++) { const left = i % 2; this.bits.push({ paper: true, x: left ? -10 : innerWidth + 10, y: innerHeight * rnd(0.45, 0.8), vx: (left ? 1 : -1) * rnd(150, 950), vy: rnd(-900, -250), g: 520, r: rnd(5, 11), a: rnd(0, 6), spin: rnd(-6, 6), life: rnd(3, 6.5), c: [`rgb(${rgb})`, '#ffe2aa', '#fff6dd', '#ff9ac2'][i % 4] }); } }
}

// Krótkie dźwięki sceny z syntezatora. Grają tylko poza śpiewaniem.
let ctx = null;
function tone(f, at, len, vol, type = 'triangle') {
  const o = new OscillatorNode(ctx, { type, frequency: f }); const g = new GainNode(ctx, { gain: 0.0001 });
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + len + 0.05);
}
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export function sound(name) {
  ctx ||= new AudioContext(); ctx.resume();
  const t = ctx.currentTime + 0.02;
  if (name === 'tik') tone(midi(76), t, 0.18, 0.2);
  if (name === 'start') [76, 83, 88].forEach((n) => tone(midi(n), t, 0.5, 0.12));
  if (name === 'werbel') for (let i = 0; i < 34; i++) { const len = 0.05; const b = new AudioBufferSourceNode(ctx, { buffer: noise() }); const g = new GainNode(ctx, { gain: 0.03 + i * 0.004 }); const at = t + i * 0.055; b.connect(g).connect(ctx.destination); b.start(at); b.stop(at + len); }
  if (name === 'fanfara') [[60, 64, 67], [60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) => c.forEach((n) => tone(midi(n), t + [0, 0.15, 0.3, 0.52, 0.78][i], i === 4 ? 2 : 0.28, 0.09, 'sawtooth')));
}
let hiss = null;
function noise() { if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); } return hiss; }
