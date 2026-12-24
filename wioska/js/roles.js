// Postacie gry „Moja wioska”. Teksty widzi gracz na swoim telefonie.
// side: 'wioska' albo 'czarty'. out: czy ta postać wychodzi nocą z domu (widzi to Sąsiadka).
// kind: 'pechowiec' to ktoś po dobrej stronie, kto wiosce raczej przeszkadza.
// ask: pytanie nocne; postacie bez nocnej mocy dostają PLOTKA, żeby każdy telefon wyglądał nocą tak samo.
export const PLOTKA = 'Kogo podejrzewasz? Rano cała wioska usłyszy, o kim plotkuje się najwięcej.';

export const ROLES = {
  jasnowidzka: {
    name: 'Jasnowidzka', side: 'wioska', out: true,
    desc: 'Co noc sprawdzasz jedną osobę i rano wiesz, czy trzyma z Czortem. Uważaj: Kochanka Czorta umie się przed tobą ukryć, a Kominiarz pachnie dymem jak piekło.',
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
    desc: 'Firanka, herbata i widok na całą wieś. Co noc obserwujesz jeden dom i rano wiesz, czy ktoś z niego wychodził. Nocą wychodzą: Czort, Bimbrownik, Wiedźma, Jasnowidzka, Strażak, Gajowy, Muzykant i Klucznik.',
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
  poslaniec: {
    name: 'Posłaniec', side: 'wioska', out: false,
    desc: 'Nosisz wieści od domu do domu i znasz ślady wszystkich butów w okolicy. Co noc wskazujesz jeden dom i rano wiesz, ilu nocnych gości do niego przyszło.',
    ask: 'Pod czyim domem sprawdzisz rano ślady?',
  },
  grabarz: {
    name: 'Grabarz', side: 'wioska', out: false,
    desc: 'Gdy nocą w czyimś domu zgaśnie światło, rano poznajesz kartę tej osoby. Możesz sprawdzić, kto mówił prawdę.',
  },
  kowal: {
    name: 'Kowal', side: 'wioska', out: false,
    desc: 'Masz drzwi z własnej kuźni. Pierwsza wizyta Czorta u ciebie się nie uda, a ty rano się o niej dowiesz. Druga już tak.',
  },
  gajowy: {
    name: 'Gajowy', side: 'wioska', out: true,
    desc: 'Co noc zastawiasz wnyki pod jednym domem. Jeśli Czort przyjdzie właśnie tam, rano poznasz dwa imiona, a jedno z nich to Czort.',
    ask: 'Pod czyim domem zastawisz wnyki?',
  },
  nauczycielka: {
    name: 'Nauczycielka', side: 'wioska', out: false,
    desc: 'Cała wieś siedziała kiedyś w twojej klasie. Po pierwszej nocy poznajesz trzy imiona. Dokładnie jedna z tych osób jest z czarciej bandy.',
  },
  muzykant: {
    name: 'Muzykant', side: 'wioska', out: true,
    desc: 'Co noc grasz pod jednym oknem do białego rana. Ta osoba nie użyje swojej mocy, nawet jeśli to Czort. Tylko Bimbrownik jest szybszy i zdąży kogoś poczęstować. Nie możesz grać pod tym samym oknem dwie noce z rzędu.',
    ask: 'Pod czyim oknem zagrasz?',
  },
  klucznik: {
    name: 'Klucznik', side: 'wioska', out: true,
    desc: 'Zamki w tej wiosce są stare i zardzewiałe. Co noc próbujesz zamknąć troje drzwi, ale udaje się tylko z jednymi i nie wiesz z którymi. Kto za nimi mieszka, ten nie użyje swojej mocy, nawet jeśli to Czort, ale i Czort do środka nie wejdzie. Tylko Bimbrownik i Muzykant są szybsi i zdążą zrobić swoje. Gdy żyje was najwyżej pięcioro, próbujesz z dwojgiem drzwi, a gdy najwyżej troje, z jednymi.',
    ask: 'Czyje drzwi spróbujesz zamknąć?',
  },
  wiedzmak: {
    name: 'Wiedźmak', side: 'wioska', out: false,
    desc: 'Przyszedł z daleka, mówi mało i liczy drogo. Na szyi nosisz talizman: Czort nie zgasi cię w nocy, a gdy spróbuje, o świcie zobaczysz, że talizman zadrżał. Nie mów pochopnie, kim jesteś. Kto powie na głos, że jest Wiedźmakiem, tego wieś wynajmuje: ma jeden strzał srebrnym bełtem, a potem idzie na dzwonnicę. Twój bełt zabija tylko Czorta.',
  },
  dziecko: {
    name: 'Dziecko niespodzianka', side: 'wioska', out: false,
    desc: 'Obiecane komuś, zanim się urodziło. Nikt nie pamięta komu, a ono patrzy na was tak, jakby pamiętało. Raz w grze, w dzień, wskazujesz całą czarcią bandę naraz. Jeśli zgadzają się wszystkie imiona, wioska od razu wygrywa. Jeśli nie, okazja przepada. W nocy nic cię nie chroni.',
  },
  zegarmistrz: {
    name: 'Zegarmistrz', side: 'wioska', out: false,
    desc: 'Naprawiasz zegar na dzwonnicy i znasz jego sekret: wystarczy cofnąć jedną sprężynę, a noc w ogóle nie nadejdzie. Raz w grze, w dzień, robisz to po cichu na telefonie. Nikt wtedy nie użyje nocnej mocy, ani Czort, ani wioska.',
  },
  dziewica: {
    name: 'Dziewica', side: 'wioska', out: false,
    desc: 'Na głowie nosisz wianek z ziół, starszych niż ta wioska. Gdy ktoś pierwszy raz na ciebie zagłosuje, wianek sprawdza tę osobę. Zwykły mieszkaniec wioski od razu idzie na dzwonnicę, a wyroku tego dnia nie ma. Jeśli to ktoś z bandy albo pechowiec, nic się nie dzieje i tylko ty się o tym dowiesz. Wianek działa raz w grze.',
  },
  mlynarz: {
    name: 'Młynarz', side: 'wioska', out: false,
    desc: 'W twoim młynie prawda miele się powoli, ale zawsze do końca. Raz w grze, nocą, pokazujesz swoją kartę jednej osobie. O świcie zobaczy ją na swoim telefonie i będzie mieć pewność, kim jesteś. Nikt inny się o tym nie dowie.',
    ask: 'Komu pokażesz swoją kartę? Możesz to zrobić raz w grze.',
  },
  rybak: {
    name: 'Rybak', side: 'wioska', out: false,
    desc: 'Wstajesz przed wszystkimi i widzisz, kto ostatni wraca do domu. O świcie wskazujesz dwie osoby i dowiadujesz się, czy jedna z nich jako ostatnia używała tej nocy mocy, ale nie wiesz która. Liczą się tylko dobrzy, więc „tak” znaczy, że co najmniej jedna z tej pary jest z wioski. „Nie” nikogo nie obciąża.',
  },
  glupek: {
    name: 'Wioskowy głupek', side: 'wioska', kind: 'pechowiec', out: false,
    desc: 'Jesteś po stronie wioski, ale o tym nie wiesz: telefon pokazuje ci kartę kogoś innego. Ta moc nie działa, a wiadomości na karcie są zmyślone. Prawda wychodzi na jaw po grze.',
  },
  kominiarz: {
    name: 'Kominiarz', side: 'wioska', kind: 'pechowiec', out: false,
    desc: 'Jesteś po stronie wioski, ale pachniesz sadzą i dymem. Jasnowidzka bierze to za siarkę i widzi w tobie kogoś z bandy.',
  },
  spioch: {
    name: 'Śpioch', side: 'wioska', kind: 'pechowiec', out: false,
    desc: 'W dni parzyste (drugi, czwarty i tak dalej) przysypiasz na naradzie i twój głos się nie liczy. Zagłosować możesz, ale nikt go nie policzy.',
  },
  gadula: {
    name: 'Gaduła', side: 'wioska', kind: 'pechowiec', out: false,
    desc: 'Nie umiesz trzymać języka za zębami. Pierwszej nocy wskazujesz jedną osobę i niechcący zdradzasz Czortowi, jaką ma kartę.',
    askFirst: 'O kim wygadasz się dziś Czortowi?',
  },
  czort: {
    name: 'Czort', side: 'czarty', out: true,
    desc: 'Od drugiej nocy co noc gasisz światło w jednym domu. Wygrywasz, gdy czarcia banda zrówna się liczbą z resztą wioski, a w grze od 7 osób, gdy ją przewyższy.',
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
  wiedzma: {
    name: 'Wiedźma', side: 'czarty', out: true,
    desc: 'Co noc rzucasz urok na jedną osobę. Następnego dnia jej głos się nie liczy. Ona dowie się o uroku rano, reszta dopiero przy liczeniu głosów.',
    ask: 'Na kogo rzucisz urok?',
  },
  kretacz: {
    name: 'Krętacz', side: 'czarty', out: false,
    desc: 'Nie masz mocy, ale znasz wspólników. Kłam, mieszaj i odwracaj uwagę od Czorta.',
  },
};

/** Kolejność nocy. Wszyscy wybierają naraz, a skutki liczymy po kolei: kto został uciszony wcześniej, ten już nie działa. */
export const NIGHT_ORDER = [
  ['zegarmistrz', 'Zegarmistrz: jeśli zabrał noc, nic więcej się nie dzieje.'],
  ['bimbrownik', 'Bimbrownik częstuje. Moc tej osoby zawodzi.'],
  ['muzykant', 'Muzykant gra. Moc tej osoby zawodzi, chyba że to Bimbrownik, bo on już swoje zrobił.'],
  ['klucznik', 'Klucznik próbuje z trojgiem drzwi i zamykają się jedne. Moc tej osoby zawodzi, chyba że to Bimbrownik albo Muzykant, a Czort do niej nie wejdzie.'],
  ['wiedzma', 'Wiedźma rzuca urok.'],
  ['strazak', 'Strażak staje pod domem.'],
  ['czort', 'Czort atakuje. Teraz liczy się Strażak, zamek Klucznika, drzwi Kowala i talizman Wiedźmaka.'],
  ['wiadomosci', 'Na końcu wiadomości: Jasnowidzka, Sąsiadka, Posłaniec, Grabarz, Gajowy, Nauczycielka, Sklepowa, Gaduła i osoba, której Młynarz pokazał kartę. Kto właśnie odpadł, już ich nie dostanie.'],
  ['rybak', 'O świcie wstaje Rybak i pyta o dwie osoby, czy jedna z nich działała jako ostatnia. Liczą się tylko dobrzy.'],
];
/** Dobre postacie, które nocą coś robią, w kolejności działania. Ostatnią z nich wypatruje Rybak. */
export const GOOD_ORDER = ['muzykant', 'klucznik', 'strazak', 'jasnowidzka', 'sasiadka', 'poslaniec', 'gajowy', 'gadula', 'mlynarz'];

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;
export const BIG_VILLAGE = 7; // od tylu osób Czort ma pomocników, a do wygranej potrzebuje przewagi
/** Trzy maski dla bandy. Przy 10 i 11 osobach ich nie ma, bo tam wioska ma i tak pod górkę. */
export const hasMasks = (n) => n >= BIG_VILLAGE && n !== 10 && n !== 11;
/** Ile drzwi wskazuje Klucznik, gdy żyje `n` osób: najwyżej troje i nie więcej niż połowę sąsiadów. */
export const doorsFor = (n) => Math.min(3, Math.ceil((n - 1) / 2));
export const CHILD_FROM = 10; // od tylu osób gra Dziecko niespodzianka: przy mniejszej bandzie łatwo byłoby zgadnąć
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
  ['Bot Wiesia', 'surowa tkaczka'],
  ['Bot Kazik', 'muzykant z wesel'],
  ['Bot Tosia', 'zielarka, straszy przeziębieniem'],
];

/** Ile osób liczy czarcia banda w grze na n graczy. */
export const bandSize = (n) => (n >= 13 ? 4 : n >= 10 ? 3 : n >= 7 ? 2 : 1);
export const unluckySize = (n) => (n >= 12 ? 2 : n >= 8 ? 1 : 0);
const keys = (test) => Object.keys(ROLES).filter((k) => test(ROLES[k]));

/** Postacie, z których losujemy skład. Czort i Jasnowidzka grają zawsze. */
export const POOL = {
  helpers: keys((r) => r.side === 'czarty').filter((k) => k !== 'czort'),
  unlucky: keys((r) => r.kind === 'pechowiec'),
  village: keys((r) => r.side === 'wioska' && !r.kind).filter((k) => k !== 'jasnowidzka'),
};

const allowed = (k, n) => k !== 'dziecko' || n >= CHILD_FROM;

/** Obie postacie są odporne na atak Czorta (Kowal raz, Wiedźmak zawsze), więc w jednej grze jest najwyżej jedna z nich. */
export const TOUGH = ['kowal', 'wiedzmak'];

/** Karty, które może widzieć Wioskowy głupek. Bierze taką, której nikt inny dziś nie ma. */
const MASKS = ['strazak', 'sasiadka', 'sklepowa', 'poslaniec', 'grabarz', 'kowal', 'gajowy', 'nauczycielka', 'muzykant', 'wiedzmak', 'dziecko', 'zegarmistrz', 'dziewica', 'mlynarz', 'klucznik', 'rybak'];
export function maskFor(cards, rnd) {
  const free = MASKS.filter((k) => !cards.includes(k) && allowed(k, cards.length));
  return free.length ? free[Math.floor(rnd() * free.length)] : 'gospodarz';
}

/** Trzy dobre postacie, których dziś nie ma w grze i których nikt nie widzi na swojej karcie: nimi może udawać banda. */
export function bluffs(cards, mask, rnd) {
  const taken = [...cards, mask, 'glupek', 'szwagier', 'wiedzmak']; // Szwagier musiałby wskazać drugiego, a za Wiedźmaka nie wolno się podawać
  return shuffled([...POOL.village, ...POOL.unlucky].filter((k) => !taken.includes(k) && allowed(k, cards.length)), rnd).slice(0, 3);
}

function shuffled(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Skład postaci dla n graczy (5–15), za każdym razem inny. Liczby bandy i pechowców są stałe. */
export function deck(n, rnd = Math.random) {
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error('Liczba graczy: 5–15.');
  const cards = ['czort', ...shuffled(POOL.helpers, rnd).slice(0, bandSize(n) - 1), 'jasnowidzka', ...shuffled(POOL.unlucky, rnd).slice(0, unluckySize(n))];
  for (const k of shuffled(POOL.village, rnd)) {
    if (TOUGH.includes(k) && cards.some((c) => TOUGH.includes(c))) continue;
    if (!allowed(k, n)) continue;
    const free = n - cards.length;
    if (k === 'szwagier') { if (free >= 2) cards.push(k, k); } // Szwagrowie pojawiają się tylko parą
    else if (free) cards.push(k);
  }
  return shuffled(cards, rnd);
}
