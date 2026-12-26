// Kwestie ciotki Pelagii. Wszystkie są stałe i bez imion, żeby dało się je kiedyś raz nagrać.
// Bez form męskich i żeńskich wobec gracza, bo ciotka nie zgaduje, do kogo mówi.
export const LINES = {
  lobby: [
    'Wchodźcie, wchodźcie, tylko buty zdejmujcie. Kod jest na ekranie, telefon chyba każdy umie obsłużyć?',
    'Siadajcie, kochani. Krzesła są policzone, sernik też.',
  ],
  joined: ['O, jest i następna gęba do wykarmienia.', 'Witam, witam. A prezent gdzie?', 'Siadaj, siadaj, bo barszcz stygnie.', 'No proszę, kto się odważył przyjść.', 'Dostaw sobie krzesło, kochanie.'],
  intro: ['Witam na moich imieninach, kochani! Wszystko zjedzone, został jeden kawałek sernika. I nie, nie podzielę go.',
    'Dostanie go ten, kto najwięcej wie i najsprytniej przeszkadza innym. Czyli jak co roku.'],
  przystawki: ['Na początek przystawki. Cztery łatwe pytania, żeby nikt się nie rozpłakał przed zupą.', 'Zaczynamy od przystawek. Odpowiadajcie szybko, bo szybkim nakładam więcej.'],
  danie: ['Danie główne! Od teraz wolno sobie przeszkadzać. Podrzućcie komuś pułapkę, tylko z uśmiechem.', 'Wjeżdża danie główne. Przed każdym pytaniem wybierzcie pułapkę i ofiarę. Rodzina to rodzina, ale sernik jest jeden.'],
  sprzatanie: ['A teraz sprzątanie ze stołu. Samo się nie zrobi. Raz, dwa, palce w ruch!', 'Przerwa na sprzątanie. Kto pierwszy poukłada, ten dostanie więcej punktów. Kto ostatni, ten zmywa.'],
  dokladka: ['Dokładka! Nie ma, że ktoś jest najedzony. Pytania trudniejsze, a pułapki mogą spaść aż trzy naraz.', 'Nakładam dokładkę. Teraz już nie będzie miło, za to będzie na bogato.'],
  wyscig: ['Został ostatni kawałek sernika. Kto pierwszy do niego dojdzie, ten go zje. Na miejsca!', 'Koniec grzeczności, wyścig po sernik! Dobra odpowiedź to krok do przodu, a najszybsza to krok jeszcze większy.'],
  vote: ['Co podać?', 'Wybierajcie, byle szybko.', 'Na co macie apetyt?', 'Głosujcie. Ja i tak wiem, co wygra.', 'Karta dań na telefonach.', 'Tylko się nie pokłóćcie.', 'No, z czego jesteście mocni? Z czegokolwiek?'],
  trap: ['Komu dzisiaj uprzykrzymy życie?', 'Pułapki na stół! I proszę się nie przyznawać.', 'Wybierzcie ofiarę. Z miłości, oczywiście.', 'Kto wam ostatnio podpadł?', 'Nie patrzcie na siebie, patrzcie w telefony.', 'Śmiało. W rodzinie wszystko się wybacza. Po latach.'],
  calm: ['Nikt nikomu nic? Nudni jesteście, kochani.', 'Taka zgoda przy stole? Podejrzane.'],
  all: ['Wszyscy dobrze! No proszę, czegoś was jednak nauczyłam.', 'Komplet! Aż mi okulary zaparowały ze wzruszenia.', 'Wszyscy wiedzieli. Czyli pytanie było za łatwe.'],
  none: ['Nikt? Naprawdę nikt? Idę się położyć.', 'Cisza jak po pytaniu, kto pozmywa.', 'Ani jednej dobrej. A tyle się nakładło na te wasze szkoły.', 'Boże drogi, i to jest moja rodzina.', 'No pięknie. Sernik zjem sama.'],
  one: ['Jedna mądra głowa przy całym stole. Dobre i to.', 'Tylko jedna osoba wiedziała. Reszta niech udaje, że sięgała po sól.', 'Brawo, jedyna dobra odpowiedź! Usiądź bliżej mnie.'],
  some: ['Kto wiedział, ten wiedział. Reszta niech się poczęstuje sałatką.', 'Połowa stołu się uczyła, połowa jadła.', 'Dobrze, dobrze. Niektórym nawet bardzo.', 'A ci od złych odpowiedzi niech się nie tłumaczą.', 'Widzę uśmiechy i widzę spuszczone oczy.', 'Mogło być gorzej. Rok temu było.', 'Punkty rozdane, kawy dolać?', 'No, no. Nie wszyscy przyszli tu tylko jeść.'],
  trapped: ['Pułapka zadziałała! Ach, te rodzinne więzi.', 'Ktoś tu wpadł. A ktoś inny się cieszy.', 'I po ptakach. Pułapka pierwsza klasa.', 'Widzicie? Nie wolno ufać nikomu przy tym stole.'],
  escaped: ['Pułapka na nic, odpowiedź i tak dobra. Szacunek!', 'Nawet przeszkadzać trzeba umieć, kochani.'],
  pairs: ['Każde do pary. Jak skarpetki.', 'Połączcie, co do siebie pasuje. W tej rodzinie to rzadkość.'],
  order: ['Teraz po kolei. Porządek musi być.', 'Ustawcie to jak trzeba, od pierwszego do ostatniego. Jak w kolejce po szynkę.'],
  swept: ['No, stół jak nowy. Prawie.', 'Posprzątane. Okruszki pod dywan i jedziemy dalej.', 'Kto nie zdążył, ten wieczorem zmywa.'],
  race: ['Kto pierwszy, ten lepszy.', 'Pilnujcie łokci.', 'Czuję wanilię. Blisko już.', 'Nie pchać się!', 'Jeszcze kawałek.', 'Ostatniemu podsuwam krzesło, niech ma.'],
  raceNone: ['Nikt ani kroku. Sernik czeka.', 'Wszyscy stoją. Stolik się przynajmniej nie buja.'],
  close: ['Uwaga, ktoś już sięga po widelczyk!', 'Ojej, jeszcze jeden krok i po serniku!'],
  end: ['Mamy zwycięzcę! Sernik zjedzony, reszta może wylizać talerzyk.', 'Koniec! Kawałek sernika trafia do najmądrzejszej głowy przy stole. Zaraz po mojej.', 'I po serniku! Dziękuję wszystkim, a teraz proszę o pomoc przy zmywaniu.'],
  empty: ['A gdzie się wszyscy podziali? Poczekam.'],
};

const bags = {};
/** Losowa kwestia z puli, bez powtórek, póki pula się nie skończy. */
export function pick(pool, rng = Math.random) {
  if (!bags[pool]?.length) bags[pool] = LINES[pool].map((_, i) => i).sort(() => rng() - 0.5);
  return LINES[pool][bags[pool].pop()];
}

/** Co ciotka mówi po pytaniu: nazwa puli i jej mina. */
export function verdict(s, race, track) {
  const right = s.players.filter((p) => s.answers[p.id]?.i === s.q.good).length;
  if (race) {
    if (!right) return ['raceNone', 'zla'];
    return s.players.some((p) => p.pos >= track - 3 && p.pos < track) ? ['close', 'zachwyt'] : ['race', 'kpi'];
  }
  if (!right) return ['none', 'zla'];
  if (Object.keys(s.bribe).length) return ['trapped', 'kpi'];
  if (s.traps.length && s.traps.every((t) => s.answers[t.to]?.i === s.q.good) && right < s.players.length) return ['escaped', 'zachwyt'];
  if (right === s.players.length) return ['all', 'zachwyt'];
  return right === 1 ? ['one', 'kpi'] : ['some', 'mila'];
}

/** Nazwa pliku nagrania: skrót treści, więc zmiana tekstu sama unieważnia stare nagranie. */
export function fileKey(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(text)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
