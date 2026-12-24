// Które ujęcie filmowe idzie do której chwili gry. Nowy klip: wpis w wioska-testy/filmy.py i nazwa w puli poniżej.
// Ujęcia nie zależą od tajnych ról, a w nocy i w dzień nie pokazują konkretnych postaci, żeby nikt nie brał ich za podpowiedź.
import { load, save } from './dom.js';

/** Tyle najdłużej trwa jedno ujęcie z puli. */
export const SHOT_MS = 4400;

/** Kolejność ma znaczenie: w obrębie jednej sceny ujęcia idą tak jak tutaj. */
export const POOLS = {
  fire: ['cicho', 'ognisko', 'siada', 'guslarz', 'oczy-starca', 'oczy-dziecka', 'latarnia', 'oczy-kobiety'],
  night: ['zmrok', 'mgla-noc', 'sowa', 'cien', 'kot', 'wilki', 'las', 'studnia', 'okna', 'poscig', 'drzwi'],
  dawn: ['kogut', 'mgla', 'popiol', 'okiennice', 'zurawie', 'swit', 'lan', 'chleb', 'progi', 'droga'],
  lightOut: ['swieca', 'okiennica', 'okno', 'domy'],
  leaving: ['uderzenie', 'dzwonnica', 'dzwon'],
  vote: ['krag', 'dlonie', 'siada', 'oczy-starca', 'oczy-kobiety', 'oczy-dziecka'],
};

/** Obraz do kolejnych części wstępu (lines.js): ogień, dawna wioska, studnia, Czort przy ogniu, jego cienie, gasnące okna. */
export const INTRO_SHOTS = [
  ['siada', 'guslarz'],
  ['lan', 'chleb', 'progi', 'droga'],
  ['studnia', 'mlyn', 'wilki', 'las'],
  ['ognisko', 'oczy-starca', 'oczy-dziecka', 'oczy-kobiety'],
  ['cien', 'poscig', 'latarnia'],
  ['swieca', 'okiennica', 'domy', 'drzwi'],
];
/** Mała wioska nie ma części o cieniach. */
export const introScene = (parts, i) => (parts < INTRO_SHOTS.length && i === 4 ? 5 : i);

/** Obraz do kolejnych zasad. */
export const RULES_SHOTS = [
  ['latarnia'], ['karty', 'cicho'], ['jasnowidzka', 'wiedzma', 'zmrok'], ['swit', 'droga', 'krag'], ['uderzenie', 'dzwonnica', 'grabarz'], ['srebro', 'poscig'], ['taniec', 'czort', 'ognisko'],
];

/** Guślarz rozdaje karty. */
export const DEAL_SHOTS = ['karty', 'karta-iskry'];

/** Dźwięk zgrany z ujęciem: [plik, po ilu sekundach]. */
export const SHOT_SOUNDS = { sowa: ['sowa', 1.3], uderzenie: ['uderzenie', 1.1], okiennica: ['trzask', 1] };

/** Wszystko, co warto mieć w pamięci, w kolejności, w jakiej się przyda. */
export const ALL_SHOTS = [...new Set([...INTRO_SHOTS.flat(), ...DEAL_SHOTS, ...POOLS.fire, ...POOLS.night, ...POOLS.dawn, ...POOLS.lightOut, ...POOLS.vote, ...POOLS.leaving, 'srebro', 'zacmienie', 'taniec', 'czort', ...RULES_SHOTS.flat()])];

const SEEN = 'wioska.klipy.v1';
/** Wybiera `count` ujęć najdawniej widzianych na tym ekranie, także w poprzednich grach. Bez `count` całą pulę. */
export function draw(pool, count = POOLS[pool].length) {
  const seen = load(SEEN) || [];
  const picked = [...POOLS[pool]].sort((a, b) => seen.indexOf(a) - seen.indexOf(b)).slice(0, count);
  save(SEEN, [...seen.filter((x) => !picked.includes(x)), ...picked]);
  return POOLS[pool].filter((x) => picked.includes(x));
}
