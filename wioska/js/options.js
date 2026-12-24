// Opcje gry w poczekalni i małe okienka z objaśnieniami.
import { esc, html } from './dom.js';

/** Zwykłym językiem, co robi dana opcja. */
export const HELP = {
  size: ['Na ile osób gramy', 'Tyle domów stanie w wiosce. Najpierw wchodzą do nich prawdziwi gracze, a wolne zajmują wirtualni sąsiedzi, którymi steruje komputer. Rozmawiają, głosują i też mogą być w bandzie. Przy stole muszą być co najmniej 3 prawdziwe osoby. Im więcej domów, tym większa czarcia banda i więcej postaci.'],
  len: ['Czas narady', 'Tyle najdłużej trwa rozmowa w dzień, zanim przyjdzie pora na głosy. Jeśli większość graczy naciśnie na telefonie „Głosujmy”, narada skończy się wcześniej.'],
  events: ['Wydarzenia Guślarza', 'Guślarz może czasem namieszać, żeby gra była bardziej wyrównana. Czarnonoc zabiera w nocy drugą osobę. Ostatnie tchnienie oddaje głos komuś z dzwonnicy. Wędrowny jasnowidz zdradza, jakie dobre karty są jeszcze w grze. Bez wydarzeń działają tylko moce postaci.'],
  voice: ['Głos Guślarza', 'Głos AI brzmi najlepiej, a Guślarz sam wymyśla opowieści, ale zużywa kredyty ElevenLabs. Głos urządzenia jest darmowy i czyta gotowe teksty. Bez głosu tekst pojawia się tylko na ekranie.'],
  music: ['Muzyka', 'Muzyka i trzask ognia w tle. Gdy Guślarz mówi, robi się ciszej. Nic nie kosztuje.'],
  effects: ['Efekty', 'Pełne to filmowe sceny, mgła, dym i iskry. Wybierz oszczędne, jeśli obraz się zacina: zamiast filmów zobaczysz zdjęcia.'],
  hands: ['Skład postaci', 'Guślarz sam losuje karty, za każdym razem inne. Czort i Jasnowidzka grają zawsze. Czarcia banda gasi światła, wioska jej szuka, a pechowcy też trzymają z wioską, choć raczej jej przeszkadzają. Wszystkie karty obejrzysz pod przyciskiem „Postacie”.'],
};
export const ask = (key) => `<button class="ask" data-help="${key}" aria-label="Co to jest: ${HELP[key][0]}?">?</button>`;

function dialog(cls) {
  const d = document.createElement('dialog');
  d.className = `box ${cls}`;
  // stuknięcie obok okienka też je zamyka
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-shut]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  return d;
}
export function explain(key) {
  const d = dialog('hint');
  d.innerHTML = `<h2>${HELP[key][0]}</h2><p>${HELP[key][1]}</p><button class="btn main" data-shut>Rozumiem</button>`;
  d.showModal();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-help]'); if (b) explain(b.dataset.help); });

/** rows(): [{ key, value, choices: [[wartość, napis, zablokowana]] }]; set(key, value) zmienia opcję. */
export function openOptions(rows, set) {
  const d = dialog('options');
  const draw = () => {
    const spot = document.activeElement?.dataset?.pick;
    html(d, `<h2>Opcje gry</h2>${rows().map((r) => `<div class="option"><b>${HELP[r.key][0]}</b>${ask(r.key)}<div class="choices ${r.choices.length > 4 ? 'many' : ''}" role="group" aria-label="${HELP[r.key][0]}">${r.choices.map(([v, label, off]) => `<button class="btn" data-pick="${r.key}:${esc(v)}" aria-pressed="${v === r.value}"${off ? ' disabled' : ''}>${label}</button>`).join('')}</div></div>`).join('')}<button class="btn main" data-shut>Gotowe</button>`);
    if (spot) d.querySelector(`[data-pick="${spot}"]`)?.focus();
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const [key, v] = b.dataset.pick.split(':');
    set(key, rows().find((r) => r.key === key).choices.find(([x]) => String(x) === v)[0]);
    draw();
  });
  draw();
  d.showModal();
}

/** Wybór przed startem demo. start('device' | 'ai' | 'off') */
export function openDemo(start) {
  const d = dialog('hint demo');
  d.innerHTML = `<h2>Demo</h2><p>Dziesięć botów rozegra jedną całą grę, a Guślarz ją poprowadzi. Trwa to zwykle 10–15 minut. Zobaczysz też to, co w grze jest tajne: karty botów i dziennik, w którym widać, co zrobił każdy bot i dlaczego. „Pauza” zatrzymuje grę i głos w miejscu, „Zakończ demo” wyłącza wszystko od razu, a po jednej grze demo kończy się samo.</p>
    <button class="btn main" data-demo="device">Głos urządzenia, za darmo</button>
    <button class="btn" data-demo="ai">Głos AI, zużywa kredyty</button>
    <p class="small">Jedno demo z głosem AI to zwykle 3–5 tysięcy znaków w ElevenLabs i kilkanaście zapytań do AI.</p>
    <button class="btn" data-shut>Wróć</button>`;
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-demo]'); if (b) { d.close(); start(b.dataset.demo); } });
  d.showModal();
}
