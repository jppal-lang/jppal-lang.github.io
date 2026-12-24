// Które ujęcie filmowe idzie do której chwili gry. Nowy klip: wpis w wioska-testy/filmy.py i nazwa w puli poniżej.
// Ujęcia nie zależą od tajnych ról, a w nocy i w dzień nie pokazują konkretnych postaci, żeby nikt nie brał ich za podpowiedź.
import { load, save } from './dom.js';

/** Tyle najdłużej trwa jedno ujęcie z puli. */
export const SHOT_MS = 4400;

/** Kolejność ma znaczenie: w obrębie jednej sceny ujęcia idą tak jak tutaj. */
export const POOLS = {
  fire: ['ognisko', 'siada', 'guslarz', 'oczy-starca', 'oczy-dziecka', 'latarnia', 'oczy-kobiety'],
  night: ['zmrok', 'las', 'studnia', 'poscig', 'drzwi', 'okna'],
  dawn: ['kogut', 'mgla', 'popiol', 'okiennice', 'zurawie', 'swit', 'lan', 'chleb', 'progi', 'droga'],
  lightOut: ['okno', 'domy'],
  vote: ['krag', 'siada', 'oczy-starca', 'oczy-kobiety', 'oczy-dziecka'],
};

/** Obraz do kolejnych części wstępu (lines.js): ogień, dawna wioska, studnia, Czort przy ogniu, jego cienie, gasnące okna. */
export const INTRO_SHOTS = [
  ['siada', 'guslarz'],
  ['lan', 'chleb', 'progi', 'droga'],
  ['studnia', 'las', 'zmrok'],
  ['ognisko', 'oczy-starca', 'oczy-dziecka', 'oczy-kobiety'],
  ['poscig', 'latarnia'],
  ['domy', 'drzwi', 'okna'],
];
/** Mała wioska nie ma części o cieniach. */
export const introScene = (parts, i) => (parts < INTRO_SHOTS.length && i === 4 ? 5 : i);

/** Obraz do kolejnych zasad. */
export const RULES_SHOTS = [
  ['latarnia'], ['cicho', 'oczy-kobiety'], ['jasnowidzka', 'wiedzma', 'zmrok'], ['swit', 'droga', 'krag'], ['dzwon', 'grabarz'], ['srebro', 'poscig'], ['taniec', 'czort', 'ognisko'],
];

/** Wszystko, co warto mieć w pamięci, w kolejności, w jakiej się przyda. */
export const ALL_SHOTS = [...new Set([...INTRO_SHOTS.flat(), 'cicho', ...POOLS.fire, ...POOLS.night, ...POOLS.dawn, ...POOLS.lightOut, ...POOLS.vote, 'dzwon', 'srebro', 'zacmienie', 'taniec', 'czort', ...RULES_SHOTS.flat()])];

const SEEN = 'wioska.klipy.v1';
/** Wybiera `count` ujęć najdawniej widzianych na tym ekranie, także w poprzednich grach. Bez `count` całą pulę. */
export function draw(pool, count = POOLS[pool].length) {
  const seen = load(SEEN) || [];
  const picked = [...POOLS[pool]].sort((a, b) => seen.indexOf(a) - seen.indexOf(b)).slice(0, count);
  save(SEEN, [...seen.filter((x) => !picked.includes(x)), ...picked]);
  return POOLS[pool].filter((x) => picked.includes(x));
}
