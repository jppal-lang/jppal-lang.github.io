// Postacie gry „Moja wioska”. Teksty widzi gracz na swoim telefonie.
// side: 'wioska' albo 'czarty'. out: czy ta postać wychodzi nocą z domu (widzi to Sąsiadka).
// ask: pytanie nocne; postacie bez nocnej mocy dostają PLOTKA, żeby każdy telefon wyglądał nocą tak samo.
export const PLOTKA = 'Kogo podejrzewasz? Rano cała wioska usłyszy, o kim plotkuje się najwięcej.';

export const ROLES = {
  jasnowidzka: {
    name: 'Jasnowidzka', side: 'wioska', out: true,
    desc: 'Co noc sprawdzasz jedną osobę i rano wiesz, czy trzyma z Czortem. Uważaj: Kochanka Czorta umie się przed tobą ukryć.',
    ask: 'Komu zajrzysz w duszę?',
  },
  strazak: {
    name: 'Strażak', side: 'wioska', out: true,
    desc: 'Ochotnik z remizy. Co noc czuwasz pod jednym domem i ta osoba przeżyje wizytę Czorta. Nie możesz pilnować tego samego domu dwie noce z rzędu ani swojego.',
    ask: 'Pod czyim domem czuwasz tej nocy?',
  },
  soltys: {
    name: 'Sołtys', side: 'wioska', out: false,
    desc: 'Raz w grze możesz ułaskawić osobę skazaną przez wioskę. Wtedy wszyscy dowiedzą się, kto jest Sołtysem. Siebie ułaskawić nie możesz.',
  },
  sasiadka: {
    name: 'Sąsiadka z okna', side: 'wioska', out: true,
    desc: 'Firanka, herbata i widok na całą wieś. Co noc obserwujesz jeden dom i rano wiesz, czy ktoś z niego wychodził. Nocą wychodzą: Czort, Bimbrownik, Jasnowidzka i Strażak.',
    ask: 'Czyj dom obserwujesz zza firanki?',
  },
  sklepowa: {
    name: 'Sklepowa', side: 'wioska', out: false,
    desc: 'W sklepie wszyscy wszystko mówią. Rano wiesz, ile osób z czarciej bandy głosowało poprzedniego dnia na osobę, która dostała najwięcej głosów.',
  },
  szwagier: {
    name: 'Szwagier', side: 'wioska', out: false,
    desc: 'Masz w wiosce szwagra. Znacie się jak łyse konie i oboje jesteście po stronie wioski.',
  },
  gospodarz: {
    name: 'Gospodarz', side: 'wioska', out: false,
    desc: 'Nie masz żadnej mocy, ale masz głos, oczy i chłopski rozum. Szukaj tych, którzy kręcą.',
  },
  czort: {
    name: 'Czort', side: 'czarty', out: true,
    desc: 'Od drugiej nocy co noc gasisz światło w jednym domu. Wygrywasz, gdy czarcia banda będzie co najmniej tak liczna jak reszta wioski.',
    ask: 'W czyim domu zgaśnie światło?',
    askFirst: 'Tej nocy tylko się rozglądasz i nikogo nie zgasisz. Kto wygląda groźnie?',
  },
  kochanka: {
    name: 'Kochanka Czorta', side: 'czarty', out: false,
    desc: 'Wiesz, kto jest Czortem, i osłaniasz go. Jasnowidzka niczego w tobie nie wyczuje. Gdy Czort odpadnie, przejmujesz jego moc i stajesz się Czortem.',
  },
  bimbrownik: {
    name: 'Bimbrownik', side: 'czarty', out: true,
    desc: 'Co noc częstujesz jedną osobę swoim wyrobem. Jej moc tej nocy zawodzi, a rano pamięta tylko tyle, że nic nie pamięta.',
    ask: 'Kogo dziś poczęstujesz?',
  },
  kretacz: {
    name: 'Krętacz', side: 'czarty', out: false,
    desc: 'Nie masz mocy, ale znasz wspólników. Kłam, mieszaj i odwracaj uwagę od Czorta.',
  },
};

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;
export const DEFAULT_SIZE = 10; // na tyle osób gramy, jeśli nikt tego nie zmieni; wolne domy zajmują wirtualni sąsiedzi
export const MIN_PEOPLE = 3; // tylu prawdziwych graczy musi być przy stole
/** Wirtualni sąsiedzi: imię i charakter, w którym AI układa ich kwestie. */
export const BOTS = [
  ['Bot Zenek', 'traktorzysta, wszystko porównuje do traktora'],
  ['Bot Bronka', 'gospodyni, wszystko porównuje do rosołu'],
  ['Bot Gienek', 'wędkarz, przesadza o połowę'],
  ['Bot Jadzia', 'zna wszystkie plotki'],
  ['Bot Czesiek', 'wiecznie zaspany stróż'],
  ['Bot Stefcia', 'chórzystka, mówi z przejęciem'],
  ['Bot Mietek', 'pszczelarz filozof'],
  ['Bot Lodzia', 'hoduje kury i im ufa'],
  ['Bot Heniek', 'majster, wszystko naprawi'],
  ['Bot Wiesia', 'surowa listonoszka'],
  ['Bot Kazik', 'muzykant z wesel'],
  ['Bot Tosia', 'zielarka, straszy przeziębieniem'],
];

const BAND = (n) => ['czort', ...(n >= 7 ? ['kochanka'] : []), ...(n >= 10 ? ['bimbrownik'] : []), ...(n >= 13 ? ['kretacz'] : [])];
const VILLAGE = ['jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'sklepowa', 'szwagier', 'szwagier'];

/** Skład postaci dla n graczy (5–15). */
export function deck(n) {
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error('Liczba graczy: 5–15.');
  const band = BAND(n);
  const k = n - band.length;
  // w małej wiosce zostaje choć jeden Gospodarz, a Szwagrowie pojawiają się tylko parą
  const village = VILLAGE.slice(0, k >= 7 ? 7 : Math.min(5, k - 1));
  while (village.length < k) village.push('gospodarz');
  return [...band, ...village];
}
