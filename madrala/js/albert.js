// Animowany Albert: tułów, głowa oraz wymienne oczy i usta (obrazy z folderu albert/, składa je madrala-testy/albert.py).
const EYES = ['mila', 'mrug', 'kpi', 'zla', 'zachwyt'];
const MOUTHS = ['mila', 'pol', 'mowi', 'kpi', 'zla', 'zachwyt'];
const img = (name, cls = '') => `<img src="${new URL(`../albert/${name}.webp`, import.meta.url)}" class="${cls}" alt="" draggable="false">`;

export class Albert {
  constructor(el) {
    this.el = el;
    this.level = 0;
    this.face = 'mila';
    el.innerHTML = `<div class="postac">${img('cialo')}<div class="glowa">${img('glowa')}`
      + EYES.map((k) => img('oczy-' + k, 'oczy ' + k)).join('') + MOUTHS.map((k) => img('usta-' + k, 'usta ' + k)).join('') + '</div></div>';
    this.mood('mila');
    this.blinkLater();
  }

  /** Mina: mila, kpi, zla albo zachwyt. */
  mood(face) { this.face = face; this.el.className = 'albert ' + face; this.draw(); }

  talking(on) { this.el.classList.toggle('mowi', on); if (!on) this.mouth(0); }

  /** Otwarcie ust: 0 zamknięte (wtedy widać usta z miny), 1 uchylone, 2 szeroko otwarte. */
  mouth(level) { if (level !== this.level) { this.level = level; this.draw(); } }

  draw() {
    const eyes = this.blink && this.face === 'mila' ? 'mrug' : this.face;
    const mouth = ['', 'pol', 'mowi'][this.level] || this.face;
    for (const i of this.el.querySelectorAll('.oczy')) i.classList.toggle('widac', i.classList.contains(eyes));
    for (const i of this.el.querySelectorAll('.usta')) i.classList.toggle('widac', i.classList.contains(mouth));
  }

  blinkLater() {
    setTimeout(() => {
      this.blink = true; this.draw();
      setTimeout(() => { this.blink = false; this.draw(); this.blinkLater(); }, 130);
    }, 2200 + Math.random() * 3600);
  }
}
