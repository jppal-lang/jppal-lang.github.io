// Animowany Albert: pozy tułowia, głowa oraz wymienne oczy i usta (obrazy z folderu albert/, składa je madrala-testy/albert.py).
const EYES = ['mila', 'mrug', 'kpi', 'zla', 'zachwyt'];
const MOUTHS = ['mila', 'pol', 'mowi', 'kpi', 'zla', 'zachwyt'];
/** Poza i mina, która do niej pasuje w środku zdania. */
const POSES = { palec: 'zachwyt', skrzyzowane: 'kpi', ramiona: 'mila', radosc: 'zachwyt', sernik: 'mila', knuje: 'kpi', kreda: 'mila' };
/** Z jakich gestów korzysta w danym nastroju, gdy mówi. */
const TALK = {
  mila: ['palec', 'ramiona', 'sernik', 'knuje', 'kreda', 'skrzyzowane'],
  kpi: ['skrzyzowane', 'knuje', 'palec', 'ramiona'],
  zla: ['ramiona', 'skrzyzowane', 'palec'],
  zachwyt: ['radosc', 'palec', 'sernik', 'ramiona'],
};
const CALM = ['skrzyzowane', 'knuje', 'sernik', 'ramiona', 'palec'];
const GESTURE = 1500; // tyle milisekund gest trwa co najmniej, zanim przerwa w zdaniu go zmieni
const img = (name, cls) => `<img src="${new URL(`../albert/${name}.webp`, import.meta.url)}" class="${cls}" alt="" draggable="false">`;
const layers = (kind, list) => list.map((k) => img(`${kind}-${k}`, `${kind} ${k}`)).join('');

export class Albert {
  constructor(el) {
    this.el = el;
    this.level = 0;
    el.innerHTML = `<div class="postac">${layers('cialo', Object.keys(POSES))}<div class="glowa">${img('glowa', '')}${layers('oczy', EYES)}${layers('usta', MOUTHS)}</div></div>`;
    this.body = el.firstElementChild;
    this.base = this.face = 'mila';
    this.pose('ramiona');
    this.blinkLater();
    this.idleLater();
  }

  /** Nastrój całej kwestii: mila, kpi, zla albo zachwyt. */
  mood(face) { this.base = this.face = face; this.draw(); }

  talking(on) {
    this.speaks = on;
    if (on) this.gesture();
    else { this.face = this.base; this.mouth(0); this.idleLater(); }
    this.draw();
  }

  /** Otwarcie ust: 0 zamknięte (wtedy widać usta z miny), 1 uchylone, 2 szeroko otwarte. Pauza w zdaniu zmienia gest. */
  mouth(level) {
    if (level === this.level) return;
    this.level = level;
    if (this.speaks && !level && Date.now() - this.since > GESTURE) this.gesture(true);
    this.draw();
  }

  /** Losowy gest z nastroju, zawsze inny niż poprzednie dwa. Zły Albert nie rozchmurza się w pół zdania. */
  gesture(midway) {
    const free = TALK[this.base].filter((p) => p !== this.now && p !== this.before);
    this.pose(free[Math.floor(Math.random() * free.length)]);
    if (midway && this.base !== 'zla') this.face = POSES[this.now];
  }

  pose(name) {
    this.before = this.now;
    this.now = name;
    this.since = Date.now();
    this.body.className = 'postac';
    void this.body.offsetWidth; // ruch gestu rusza od początku
    this.body.className = 'postac gest-' + name;
    this.draw();
  }

  draw() {
    const eyes = this.blink && this.face === 'mila' ? 'mrug' : this.face;
    const show = { cialo: this.now, oczy: eyes, usta: ['', 'pol', 'mowi'][this.level] || this.face };
    for (const i of this.el.querySelectorAll('.cialo,.oczy,.usta')) i.classList.toggle('widac', i.classList.contains(show[i.classList[0]]));
    this.el.className = `albert ${this.face}${this.speaks ? ' mowi' : ''}`;
  }

  blinkLater() {
    setTimeout(() => {
      this.blink = true; this.draw();
      setTimeout(() => { this.blink = false; this.draw(); this.blinkLater(); }, 130);
    }, 2200 + Math.random() * 3600);
  }

  /** Gdy milczy, co kilka sekund zmienia pozę, żeby nie stał jak posąg. */
  idleLater() {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => {
      if (!this.speaks) { const free = CALM.filter((p) => p !== this.now); this.pose(free[Math.floor(Math.random() * free.length)]); }
      this.idleLater();
    }, 5000 + Math.random() * 4000);
  }
}
