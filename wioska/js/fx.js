// Żywe powietrze nad wioską: mgła, dym z kominów, migotanie okien i iskry. Płótno ma pół rozdzielczości sceny, więc jest lekkie.
const W = 800;
const H = 450;
/** fog, glow: siła 0–1; sparks: liczba; ember: kolor iskier. */
const MODES = {
  night: { fog: 0.85, glow: 1, sparks: 26, ember: '255,170,80' },
  dawn: { fog: 1, glow: 0.7, sparks: 10, ember: '255,214,160' },
  day: { fog: 0.16, glow: 0, sparks: 22, ember: '255,246,214' },
  red: { fog: 0.3, glow: 0.8, sparks: 46, ember: '255,96,48' },
  front: { fog: 0, glow: 0, sparks: 60, ember: '255,150,60' },
};
const rnd = (a, b) => a + Math.random() * (b - a);

function blob(rgb, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  r.addColorStop(0, `rgba(${rgb},1)`);
  r.addColorStop(0.35, `rgba(${rgb},.45)`);
  r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  return c;
}

export class Fx {
  /** onSlow woła się raz, gdy ekran wyraźnie nie nadąża z rysowaniem. */
  constructor(canvas, onSlow = () => {}) {
    canvas.width = W;
    canvas.height = H;
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.onSlow = onSlow;
    this.mode = null;
    this.huts = [];
    this.puffs = [];
    this.sparks = [];
    this.fog = Array.from({ length: 12 }, (_, i) => ({ x: rnd(-100, W), y: 240 + i * 17, r: rnd(130, 260), v: rnd(3, 10) * (i % 2 ? 1 : -1), a: rnd(0.07, 0.16) }));
    this.art = { fog: blob('176,198,214'), smoke: blob('150,150,152', 64), glow: blob('255,160,60'), dots: {} };
    this.slow = 0;
  }

  /** huts: [{x, y, k, on}] w pikselach sceny 1600×900. */
  set(mode, huts = this.huts) {
    this.huts = huts;
    if (mode === this.mode) return;
    const idle = !this.mode;
    this.mode = mode;
    this.canvas.hidden = !mode;
    if (mode && idle) { this.last = performance.now(); requestAnimationFrame((t) => this._frame(t)); }
  }

  /** Zgaszone światło: kłąb dymu z okien. */
  puff({ x, y, k }) {
    for (let i = 0; i < 26; i++) this.puffs.push({ x: x / 2 + rnd(-30, 30) * k, y: y / 2 - rnd(14, 44) * k, vx: rnd(-9, 9), vy: rnd(-20, -6), r: rnd(8, 18) * k, grow: rnd(9, 20), a: 0.5, life: rnd(1.6, 3.4) });
  }

  _frame(t) {
    if (!this.mode) { this.g.clearRect(0, 0, W, H); return; }
    requestAnimationFrame((x) => this._frame(x));
    const gap = t - this.last;
    if (gap < 30) return; // 30 klatek na sekundę wystarcza
    this.last = t;
    this.slow = gap > 90 && gap < 1000 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 40) { this.slow = -1e9; this.onSlow(); return; }
    this._draw(Math.min(gap, 100) / 1000, t / 1000);
  }

  _draw(dt, t) {
    const { g, art } = this;
    const m = MODES[this.mode];
    const dot = art.dots[m.ember] ||= blob(m.ember, 24);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    for (const h of this.huts) if (h.on && Math.random() < dt * 1.6) this.puffs.push({ x: h.x / 2 + 20 * h.k, y: h.y / 2 - 84 * h.k, vx: rnd(1, 5), vy: rnd(-12, -7), r: 3 * h.k, grow: 5, a: this.mode === 'day' ? 0.2 : 0.14, life: 4 });
    this.puffs = this.puffs.filter((p) => (p.life -= dt) > 0);
    for (const p of this.puffs) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt;
      g.globalAlpha = p.a * Math.min(1, p.life / 1.5);
      g.drawImage(art.smoke, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    if (m.fog) for (const f of this.fog) {
      f.x += f.v * dt;
      if (f.x > W + f.r) f.x = -f.r; else if (f.x < -f.r) f.x = W + f.r;
      g.globalAlpha = f.a * m.fog;
      g.drawImage(art.fog, f.x - f.r, f.y - f.r * 0.32, f.r * 2, f.r * 0.64);
    }
    g.globalCompositeOperation = 'lighter';
    if (m.glow) this.huts.forEach((h, i) => {
      if (!h.on) return;
      const r = 46 * h.k;
      g.globalAlpha = m.glow * (0.2 + 0.07 * Math.sin(t * 7 + i * 2) + 0.05 * Math.sin(t * 17 + i * 5));
      for (const s of [-25.5, 25.5]) g.drawImage(art.glow, h.x / 2 + s * h.k - r, h.y / 2 - 22 * h.k - r, r * 2, r * 2);
    });
    while (this.sparks.length < m.sparks) this.sparks.push({ x: rnd(0, W), y: H + rnd(0, 200), v: rnd(10, 34), s: rnd(1, 3), p: rnd(0, 6) });
    if (this.sparks.length > m.sparks) this.sparks.length = m.sparks;
    for (const p of this.sparks) {
      p.y -= p.v * dt; p.x += Math.sin(t + p.p) * 9 * dt;
      if (p.y < -10) { p.y = H + 10; p.x = rnd(0, W); }
      g.globalAlpha = Math.max(0, Math.min(1, p.y / H + 0.1)) * (0.55 + 0.45 * Math.sin(t * 5 + p.p * 3));
      g.drawImage(dot, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
    }
    g.globalAlpha = 1;
  }
}
