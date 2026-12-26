// Postacie gry „Moja wioska”. Teksty widzi gracz na swoim telefonie.
// side: 'wioska' albo 'czarty'. out: czy ta postać wychodzi nocą z domu (widzi to Sąsiadka).
// power: sama moc w jednym–dwóch zdaniach, zawsze pierwsza na karcie. desc: opowieść i szczegóły, bez powtarzania mocy.
// kind: 'pechowiec' to ktoś po dobrej stronie, kto wiosce raczej przeszkadza.
// ask: pytanie nocne; postacie bez nocnej mocy dostają PLOTKA, żeby każdy telefon wyglądał nocą tak samo.
export const PLOTKA = 'Kogo podejrzewasz? Rano cała wioska usłyszy, o kim plotkuje się najwięcej.';

export const ROLES = {
  jasnowidzka: {
    name: 'Jasnowidzka', side: 'wioska', out: true,
    power: 'Co noc sprawdza 1 osobę i rano wie, czy trzyma ona z Czortem.',
    desc: 'Ludzie mówią, że patrzysz przez nich na wylot. Uważaj jednak: Kochanka Czorta umie się przed tobą ukryć, a Kominiarz pachnie dymem jak piekło.',
    ask: 'Komu zajrzysz w duszę?',
  },
  strazak: {
    name: 'Strażak', side: 'wioska', out: true,
    power: 'Co noc chroni 1 osobę przed Czortem. Nie może wskazać siebie ani tej samej osoby 2 razy z rzędu.',
    desc: 'Ochotnik z remizy. Gdy inni śpią, ty czuwasz pod czyimś domem, a Czort musi odejść z niczym.',
    ask: 'Pod czyim domem czuwasz tej nocy?',
  },
  soltys: {
    name: 'Sołtys', side: 'wioska', out: false,
    power: 'Raz w grze może ułaskawić osobę skazaną przez wioskę, ale nie siebie.',
    desc: 'Twoje słowo waży tu więcej niż wyrok. Gdy go użyjesz, wszyscy dowiedzą się, kto jest Sołtysem.',
  },
  sasiadka: {
    name: 'Sąsiadka z okna', side: 'wioska', out: true,
    power: 'Co noc obserwuje 1 dom i rano wie, czy ktoś z niego wychodził.',
    desc: 'Firanka, herbata i widok na całą wieś. Nocą wychodzą: Czort, Bimbrownik, Wiedźma, Jasnowidzka, Strażak, Gajowy, Muzykant i Klucznik.',
    ask: 'Czyj dom obserwujesz zza firanki?',
  },
  sklepowa: {
    name: 'Sklepowa', side: 'wioska', out: false,
    power: 'Co rano wie, ile osób z czarciej bandy głosowało poprzedniego dnia na osobę z największą liczbą głosów.',
    desc: 'W sklepie wszyscy wszystko mówią. Wystarczy ważyć cukier i słuchać.',
  },
  szwagier: {
    name: 'Szwagier', side: 'wioska', out: false,
    power: 'Zna 1 osobę, która na pewno jest po stronie wioski: drugiego Szwagra.',
    desc: 'Znacie się jak łyse konie. Niejedno wesele razem przetrwaliście, przetrwacie i Czorta.',
  },
  gospodarz: {
    name: 'Gospodarz', side: 'wioska', out: false,
    power: 'Nie ma żadnej mocy. Rozmawia i głosuje jak wszyscy.',
    desc: 'Masz za to głos, oczy i chłopski rozum. Szukaj tych, którzy kręcą.',
  },
  poslaniec: {
    name: 'Posłaniec', side: 'wioska', out: false,
    power: 'Co noc wskazuje 1 dom i rano wie, ilu nocnych gości do niego przyszło.',
    desc: 'Nosisz wieści od domu do domu i znasz ślady wszystkich butów w okolicy.',
    ask: 'Pod czyim domem sprawdzisz rano ślady?',
  },
  grabarz: {
    name: 'Grabarz', side: 'wioska', out: false,
    power: 'Rano poznaje kartę osoby, u której tej nocy zgasło światło.',
    desc: 'Zmarli nie kłamią, a ty umiesz ich słuchać. Możesz sprawdzić, kto za życia mówił prawdę.',
  },
  kowal: {
    name: 'Kowal', side: 'wioska', out: false,
    power: 'Pierwszy atak Czorta na niego się nie udaje, a rano się o nim dowiaduje. Drugi już się udaje.',
    desc: 'Masz drzwi z własnej kuźni. Wytrzymają wiele, ale nie wszystko.',
  },
  gajowy: {
    name: 'Gajowy', side: 'wioska', out: true,
    power: 'Co noc zastawia wnyki pod 1 domem. Jeśli Czort tam przyjdzie, rano poznaje 2 imiona, a 1 z nich to Czort.',
    desc: 'Znasz las i wszystko, co z niego wychodzi. Takiego zwierza jeszcze tu nie było.',
    ask: 'Pod czyim domem zastawisz wnyki?',
  },
  nauczycielka: {
    name: 'Nauczycielka', side: 'wioska', out: false,
    power: 'Po pierwszej nocy poznaje 3 imiona. Dokładnie 1 z tych osób jest z czarciej bandy.',
    desc: 'Cała wieś siedziała kiedyś w twojej klasie. Pamiętasz, kto ściągał i kto kłamał w żywe oczy.',
  },
  muzykant: {
    name: 'Muzykant', side: 'wioska', out: true,
    power: 'Co noc ucisza 1 osobę: nie użyje ona swojej mocy, nawet jeśli to Czort. Nie może wskazać tej samej osoby 2 razy z rzędu.',
    desc: 'Grasz pod czyimś oknem do białego rana i nikt tam nie zmruży oka. Tylko Bimbrownik jest szybszy i zdąży kogoś poczęstować.',
    ask: 'Pod czyim oknem zagrasz?',
  },
  klucznik: {
    name: 'Klucznik', side: 'wioska', out: true,
    power: 'Co noc wskazuje 3 domy, a zamyka się 1 z nich, nie wie który. Ta osoba nie użyje mocy, a Czort do niej nie wejdzie.',
    desc: 'Zamki w tej wiosce są stare i zardzewiałe. Bimbrownik i Muzykant są szybsi od twojego klucza i zdążą zrobić swoje. Gdy żyje was najwyżej pięcioro, próbujesz z dwojgiem drzwi, a gdy najwyżej troje, z jednymi.',
    ask: 'Czyje drzwi spróbujesz zamknąć?',
  },
  wiedzmak: {
    name: 'Wiedźmak', side: 'wioska', out: false,
    power: 'Czort nie może go zabić w nocy. Raz w grze, gdy wieś go wynajmie, strzela bełtem, który zabija tylko Czorta.',
    desc: 'Przyszedł z daleka, mówi mało i liczy drogo. Na szyi nosisz talizman: gdy Czort spróbuje cię zgasić, o świcie zobaczysz, że zadrżał. Nie mów pochopnie, kim jesteś. Kto powie na głos, że jest Wiedźmakiem, tego wieś może wynająć, a po strzale idzie na dzwonnicę.',
  },
  dziecko: {
    name: 'Dziecko niespodzianka', side: 'wioska', out: false,
    power: 'Raz w grze, w dzień, wskazuje całą czarcią bandę. Jeśli zgadzają się wszystkie imiona, wioska od razu wygrywa.',
    desc: 'Obiecane komuś, zanim się urodziło. Nikt nie pamięta komu, a ono patrzy na was tak, jakby pamiętało. Gdy choć jedno imię się nie zgadza, okazja przepada. W nocy nic cię nie chroni.',
  },
  zegarmistrz: {
    name: 'Zegarmistrz', side: 'wioska', out: false,
    power: 'Raz w grze, w dzień, może zabrać najbliższą noc: nikt nie użyje wtedy nocnej mocy, ani Czort, ani wioska.',
    desc: 'Naprawiasz zegar na dzwonnicy i znasz jego sekret: wystarczy cofnąć jedną sprężynę, a noc w ogóle nie nadejdzie. Robisz to po cichu na telefonie.',
  },
  dziewica: {
    name: 'Dziewica', side: 'wioska', out: false,
    power: 'Pierwsza osoba, która na nią zagłosuje, od razu idzie na dzwonnicę, jeśli jest zwykłym mieszkańcem wioski. Działa raz w grze.',
    desc: 'Na głowie nosisz wianek z ziół, starszych niż ta wioska. Gdy zapłonie, wyroku tego dnia już nie ma. Jeśli pierwszy głos odda ktoś z bandy albo pechowiec, wianek milczy, jego moc przepada i tylko ty się o tym dowiesz.',
  },
  mlynarz: {
    name: 'Młynarz', side: 'wioska', out: false,
    power: 'Raz w grze, nocą, pokazuje swoją kartę 1 osobie. O świcie ta osoba ma pewność, kim on jest.',
    desc: 'W twoim młynie prawda miele się powoli, ale zawsze do końca. Nikt poza tą jedną osobą się o tym nie dowie.',
    ask: 'Komu pokażesz swoją kartę? Możesz to zrobić raz w grze.',
  },
  rybak: {
    name: 'Rybak', side: 'wioska', out: false,
    power: 'O świcie wskazuje 2 osoby i dowiaduje się, czy 1 z nich jako ostatnia używała tej nocy mocy. Nie wie która.',
    desc: 'Wstajesz przed wszystkimi i widzisz, kto ostatni wraca do domu. Liczą się tylko dobrzy, więc „tak” znaczy, że co najmniej jedna z tej pary jest z wioski. „Nie” nikogo nie obciąża.',
  },
  glupek: {
    name: 'Wioskowy głupek', side: 'wioska', kind: 'pechowiec', out: false,
    power: 'Myśli, że jest kimś innym. Jego moc nie działa, a wiadomości na karcie są zmyślone.',
    desc: 'Jesteś po stronie wioski, ale telefon pokazuje ci cudzą kartę i nic o tym nie mówi. Prawda wychodzi na jaw po grze.',
  },
  kominiarz: {
    name: 'Kominiarz', side: 'wioska', kind: 'pechowiec', out: false,
    power: 'Nie ma mocy. Jasnowidzka widzi w nim kogoś z czarciej bandy, choć jest po stronie wioski.',
    desc: 'Pachniesz sadzą i dymem, a z daleka trudno odróżnić je od siarki.',
  },
  spioch: {
    name: 'Śpioch', side: 'wioska', kind: 'pechowiec', out: false,
    power: 'W dni parzyste jego głos się nie liczy.',
    desc: 'Drugiego, czwartego i każdego kolejnego parzystego dnia przysypiasz na naradzie. Zagłosować możesz, ale nikt tego głosu nie policzy.',
  },
  gadula: {
    name: 'Gaduła', side: 'wioska', kind: 'pechowiec', out: false,
    power: 'Pierwszej nocy wskazuje 1 osobę i zdradza Czortowi jej kartę.',
    desc: 'Jesteś po stronie wioski, ale nie umiesz trzymać języka za zębami. Zanim się obejrzysz, już wszystko powiedziane.',
    askFirst: 'O kim wygadasz się dziś Czortowi?',
  },
  czort: {
    name: 'Czort', side: 'czarty', out: true,
    power: 'Od drugiej nocy co noc zabija 1 osobę.',
    desc: 'Gasisz światła jedno po drugim, a rano ze wszystkimi szukasz winnego. Wygrywasz, gdy czarcia banda zrówna się liczbą z resztą wioski, a w grze od 7 osób, gdy ją przewyższy.',
    ask: 'W czyim domu zgaśnie światło?',
    askFirst: 'Tej nocy tylko się rozglądasz i nikogo nie zgasisz. Kto wygląda groźnie?',
  },
  kochanka: {
    name: 'Kochanka Czorta', side: 'czarty', out: false,
    power: 'Zna Czorta, a Jasnowidzka jej nie wykrywa. Gdy Czort odpadnie, przejmuje jego moc i staje się Czortem.',
    desc: 'Serce oddane komuś, kto serca nie ma. Osłaniaj go, dopóki możesz.',
  },
  bimbrownik: {
    name: 'Bimbrownik', side: 'czarty', out: true,
    power: 'Co noc zatruwa 1 osobę: jej moc tej nocy nie działa.',
    desc: 'Częstujesz swoim wyrobem, a tu się nie odmawia. Rano gość pamięta tylko tyle, że nic nie pamięta.',
    ask: 'Kogo dziś poczęstujesz?',
  },
  wiedzma: {
    name: 'Wiedźma', side: 'czarty', out: true,
    power: 'Co noc rzuca urok na 1 osobę. Następnego dnia jej głos się nie liczy.',
    desc: 'Szeptane słowo, garść ziół i czyjś język staje kołkiem. Ta osoba dowie się o uroku rano, reszta dopiero przy liczeniu głosów.',
    ask: 'Na kogo rzucisz urok?',
  },
  kretacz: {
    name: 'Krętacz', side: 'czarty', out: false,
    power: 'Nie ma mocy, ale zna swoich wspólników.',
    desc: 'Kłam, mieszaj i odwracaj uwagę od Czorta.',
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
