// Dziennik demo: co zrobił każdy bot i dlaczego oraz co z tego wynikło. W zwykłej grze go nie ma (s.journal jest puste).
import { ROLES } from './roles.js';
import { esc } from './dom.js';

export const newJournal = () => ({ rows: [], seen: 0, infos: {} });

const CHAPTER = { roles: 'Początek', night: 'Noc', dawn: 'Świt', day: 'Narada', shot: 'Strzał', vote: 'Głosowanie', sentence: 'Wyrok', dusk: 'Po wyroku', end: 'Koniec' };
const chapter = (s) => (s.round && s.phase !== 'end' ? `${CHAPTER[s.phase]} ${s.round}` : CHAPTER[s.phase]);

/** Zapisuje jeden ruch. Bez `id` to wydarzenie w wiosce, a nie ruch bota. */
export function jot(s, id, what, why = '', when = chapter(s)) {
  s.journal?.rows.push({ when, id, role: s.players.find((p) => p.id === id)?.role, what, why });
}

/** Dopisuje to, co rozstrzygnął silnik: wydarzenia i wiadomości, które przyszły na karty. */
export function digest(s) {
  const j = s.journal;
  if (!j) return;
  for (const line of s.log.slice(j.seen)) {
    // „nikt nie został skazany” zapisuje się już po przejściu do nocy, a należy do minionego dnia
    const late = line.startsWith('Dzień') && ['night', 'dawn'].includes(s.phase);
    const text = line.replace(/^Dzień \d+: /, '');
    jot(s, null, text[0].toLocaleUpperCase('pl') + text.slice(1), '', late ? j.rows.at(-1)?.when : undefined);
  }
  j.seen = s.log.length;
  for (const p of s.players) {
    for (const i of p.info.slice(j.infos[p.id] || 0)) jot(s, p.id, `widzi na karcie: ${i.text}`);
    j.infos[p.id] = p.info.length;
  }
}

export function journalHtml(s) {
  let when = '';
  const name = (id) => esc(s.players.find((p) => p.id === id).name);
  return s.journal.rows.map((r) => {
    const head = r.when === when ? '' : `<li class="when">${r.when}</li>`;
    when = r.when;
    return `${head}<li${r.id ? '' : ' class="event"'}>${r.id ? `<b>${name(r.id)}</b> (${ROLES[r.role].name}) ` : ''}${esc(r.what)}${r.why ? `<small>Dlaczego: ${esc(r.why)}</small>` : ''}</li>`;
  }).join('') || '<li>Pierwsze wpisy pojawią się nocą.</li>';
}
