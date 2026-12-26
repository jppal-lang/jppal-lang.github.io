// Teksty narratora: gotowe kwestie oraz jawny opis sytuacji dla AI. Czyste funkcje (testowane w Node).
import { BOTS, BIG_VILLAGE, ROLES, hasMasks } from './roles.js';

export const stripTags = (t) => String(t || '').replace(/\[[a-z][a-z '-]{1,30}\]/gi, '').replace(/\s{2,}/g, ' ').trim();

const any = (list, seed) => list[seed % list.length];
const name = (v, id) => v.players.find((p) => p.id === id)?.name || '';

const NIGHT = [
  '[whispers] Noc nad wioską. Psy ucichły, a furtki skrzypią, choć nie ma wiatru. Weźcie telefony i wybierzcie po cichu.',
  '[whispers] Ciemno jak w kominie. Porządni ludzie śpią, a kto nie śpi, ten ma coś na sumieniu. Telefony w dłoń.',
  '[whispers] Księżyc wlazł za chmurę. Ktoś przemyka pod płotem i na pewno nie jest to kot. Wybierajcie.',
];
const VOTE = [
  'Koniec gadania! Każdy wskazuje na telefonie, kto ma opuścić wioskę. Kto na dzwonnicy ma jeszcze głos, też może go oddać.',
  'Narada skończona, pora na głosy. Bierzcie telefony i wskazujcie. Dzwonnica niech się zastanowi, bo ma po jednym głosie do końca gry.',
];

/** Wstęp do gry. Stały tekst, więc nagranie czeka w pamięci pośrednika i nie kosztuje przy każdej grze. Obraz do każdej części dobiera shots.js. */
const INTRO = [
  '[whispers] Podejdźcie bliżej ognia. Jeszcze bliżej… Niech was ogrzeje, póki może. Bo to, co opowiem, nie lubi światła.',
  'Była sobie wioska na samym końcu drogi, tam, gdzie mapy milkną, a wiatr zapomina, dokąd szedł. Latem pachniała zbożem i chlebem, zimą dymem i żywicą. Każdy znał tu każdy próg i każde imię.',
  'Aż przyszła noc, w której studnia zaczęła szeptać. Głęboko pod korzeniami coś starszego niż las, starszego niż sam księżyc, otworzyło oczy. I posłało do was swojego sługę.',
  'Czort jest już między wami. Grzeje dłonie przy tym samym ogniu. Łamie z wami ten sam chleb. I uśmiecha się tak samo jak wy.',
  'Nocą będzie chodził od progu do progu i zdmuchiwał okna jak świece. A w dzień spojrzy wam w oczy i przysięgnie na słońce, że spał. Znajdźcie go, zanim zgaśnie ostatnie światło.',
];
const INTRO_NO_MASKS = 'Nie przyszedł sam. Cienie idą za nim krok w krok.';
const INTRO_BIG = `${INTRO_NO_MASKS} A w zanadrzu niesie trzy maski, twarze ludzi, których w tej wiosce nigdy nie było.`;

const OUTRO = [
  'Teraz ogień rozda wam losy. Każdemu jeden, jak liść, który spada z drzewa i nie pyta, na czyją dłoń.',
  '[whispers] Odwróćcie swoje karty. Przeczytajcie je tak cicho, żeby nie usłyszał was nawet płomień. I nie ufajcie nikomu. Nawet mnie.',
];
const RULES = [
  'Słuchajcie uważnie. Dwa razy powtarza tylko echo.',
  'Każdy z was ma na telefonie kartę. Nie pokazujcie jej nikomu. Mówić o niej możecie, co chcecie. Kłamać też wolno.',
  'Nocą każdy wybiera coś na telefonie. Jedni używają swojej mocy, inni wskazują, kogo podejrzewają. Pierwszej nocy Czort tylko patrzy. Od drugiej będzie gasił światła.',
  'Rano powiem wam, w czyim domu zrobiło się ciemno. Potem naradzacie się i głosujecie, kto ma opuścić wioskę. Przy remisie zostają wszyscy.',
  'Kto odpadnie, idzie na dzwonnicę. Dalej może z wami rozmawiać, ale do końca gry ma już tylko jeden głos. Niech go dobrze wykorzysta.',
  'I jeszcze jedno. Między wami może być Wiedźmak. Kto powie na głos, że nim jest, tego wieś wynajmie: dostanie jeden strzał srebrnym bełtem, a potem pójdzie na dzwonnicę. Kłamca zawsze chybi.',
];
const RULES_END = (big) => `Wioska wygrywa, gdy pozbędzie się Czorta. Banda wygrywa, gdy będzie jej ${big ? 'więcej niż' : 'tylu, ilu'} pozostałych. A jeśli się pogubicie, zapytajcie mnie po cichu na telefonie.`;

/** Początek gry czytany w częściach: 'intro', potem na życzenie 'rules', na koniec 'outro'. */
export function storyParts(stage, playerCount) {
  const big = playerCount >= BIG_VILLAGE;
  if (stage === 'intro') return big ? [...INTRO.slice(0, 4), hasMasks(playerCount) ? INTRO_BIG : INTRO_NO_MASKS, ...INTRO.slice(4)] : INTRO;
  return stage === 'rules' ? [...RULES, RULES_END(big)] : OUTRO;
}

/** Czarnonoc: dlaczego ktoś z tym zawodem był nocą na dworze. Stałe teksty, więc nagrania czekają w pamięci pośrednika. */
export const DARK_OPENING = 'Tej nocy ciemność była głodna. Przyszła Czarnonoc i zgasiła dwa światła zamiast jednego.';
export const DARK_TALES = {
  gajowy: ['Gajowy poszedł sprawdzić wnyki. Znalazł je. Własną nogą.',
    'Gajowy usłyszał w lesie wycie i poszedł policzyć wilki. Wilki policzyły jego.',
    'Gajowy tropił w śniegu dziwne ślady. Pod koniec zauważył, że zataczają koło i idą za nim.'],
  strazak: ['Strażak pobiegł gasić pożar, którego nie było.',
    'Strażak zobaczył łunę za stodołą i pognał z wiadrem. To nie była łuna. To coś otworzyło oczy.',
    'Strażak poszedł po wodę do studni. Studnia też miała tej nocy pragnienie.'],
  muzykant: ['Muzykant grał do białego rana. Coś w ciemności zaczęło grać razem z nim.',
    'Muzykant wracał z wesela i zagrał sobie na drogę. Droga poprosiła o bis.',
    'Muzykant zagrał Czarnonocy kołysankę. Nie zasnęła, a bardzo nie lubi fałszu.'],
  poslaniec: ['Posłaniec poszedł zanieść ostatnią wieść. Droga była dobra, tylko domu nigdy tam nie było.',
    'Posłaniec niósł zwój z nieznaną pieczęcią. W połowie drogi zwój zaczął nieść jego.',
    'Posłaniec nigdy nie bał się psów. To, co szczekało tej nocy, nie było psem.'],
  grabarz: ['Grabarz poszedł kopać na zapas. Dół okazał się w sam raz.',
    'Grabarz usłyszał pukanie i grzecznie odpukał. Nie powinien był. Pukało spod ziemi.',
    'Grabarz poszedł zgasić znicze na cmentarzu. Znicze zgasiły jego.'],
  kominiarz: ['Kominiarz wszedł na dach po ciemku. Zszedł szybciej, niż planował.',
    'Kominiarz zajrzał do komina, żeby sprawdzić, co tak wyje. Coś zajrzało do niego.',
    'Kominiarz przynosi szczęście, jeśli złapać się za guzik. Tej nocy zabrakło mu guzików.'],
  zegarmistrz: ['Zegarmistrz wspiął się naprawić zegar o północy. Zegar wybił trzynastą.',
    'Zegarmistrz chciał cofnąć tę noc o godzinę. Noc cofnęła jego.',
    'Zegarmistrz poszedł nakręcić zegar na wieży. Ktoś zdążył już nakręcić coś innego.'],
  glupek: ['Wioskowy głupek wyszedł zapytać księżyc o drogę. Księżyc wskazał mu studnię.',
    'Wioskowy głupek poszedł się zaprzyjaźnić z ciemnością. Ciemność nie odmówiła.',
    'Wioskowy głupek usłyszał, że nocą nie wolno wychodzić. Wyszedł sprawdzić, dlaczego.'],
};

export const BREATH = 'Dzwon na wieży uderzył sam, choć nikt nie ciągnął za sznur. Ktoś, kto już odszedł, zaczerpnął jeszcze jeden oddech. Jedna osoba z dzwonnicy, której głos był chybiony, może zagłosować jeszcze raz.';

export const SEER_OPENING = 'Drogą od lasu przyszedł Wędrowny jasnowidz. Oczy ma zawiązane, a i tak patrzy prosto na was. Imion nie zdradzi, ale jedno wam powie.';
export const SEER_FOOL = 'Jest wśród was Wioskowy głupek. Trzyma z wioską, ale zna fałszywą kartę i sam o tym nie wie. Zastanówcie się, czyje wiadomości się nie zgadzają.';
/** Jedno zdanie o każdej dobrej karcie. Stałe teksty, więc nagrania czekają w pamięci pośrednika. */
export const SEER_CARDS = {
  jasnowidzka: 'Jasnowidzka co noc sprawdza, czy ktoś trzyma z Czortem.',
  strazak: 'Strażak co noc pilnuje jednego domu przed Czortem.',
  soltys: 'Sołtys może raz ułaskawić osobę skazaną przez wioskę.',
  sasiadka: 'Sąsiadka z okna widzi, czy ktoś wychodził nocą z domu.',
  sklepowa: 'Sklepowa wie, ile głosów bandy padło wczoraj na głównego podejrzanego.',
  szwagier: 'Szwagier wie, komu z wioski może zaufać.',
  gospodarz: 'Gospodarz nie ma mocy, tylko głos i chłopski rozum.',
  poslaniec: 'Posłaniec liczy ślady nocnych gości pod jednym domem.',
  grabarz: 'Grabarz poznaje karty tych, którzy odeszli nocą.',
  kowal: 'Kowal ma drzwi, które raz zatrzymają Czorta.',
  gajowy: 'Gajowy zastawia wnyki i może w nie złapać Czorta.',
  nauczycielka: 'Nauczycielka zna trzy imiona, a jedno z nich należy do bandy.',
  muzykant: 'Muzykant gra pod jednym oknem i ta osoba nie używa nocą mocy.',
  klucznik: 'Klucznik próbuje co noc zamknąć troje drzwi, ale udaje się tylko z jednymi. Tam Czort nie wejdzie.',
  rybak: 'Rybak pyta o świcie o dwie osoby, czy jedna z nich działała tej nocy jako ostatnia z dobrych.',
  wiedzmak: 'Wiedźmak ma talizman, więc Czort nie zgasi go nocą.',
  dziecko: 'Dziecko niespodzianka może raz wskazać całą bandę i od razu wygrać.',
  mlynarz: 'Młynarz może raz pokazać swoją kartę jednej osobie.',
  dziewica: 'Dziewica nosi wianek, który sprawdza pierwszą osobę głosującą na nią.',
  zegarmistrz: 'Zegarmistrz może raz zabrać wszystkim noc.',
  kominiarz: 'Kominiarz jest dobry, ale Jasnowidzka czuje od niego siarkę.',
  spioch: 'Śpioch jest dobry, ale w dni parzyste jego głos się nie liczy.',
  gadula: 'Gaduła jest po stronie wioski, ale wygadał się Czortowi o czyjejś karcie.',
};
/** Kogo zatruto: nazwy kart w bierniku. */
export const POISONED = {
  jasnowidzka: 'Jasnowidzkę', strazak: 'Strażaka', soltys: 'Sołtysa', sasiadka: 'Sąsiadkę z okna', sklepowa: 'Sklepową', szwagier: 'Szwagra', gospodarz: 'Gospodarza',
  poslaniec: 'Posłańca', grabarz: 'Grabarza', kowal: 'Kowala', gajowy: 'Gajowego', nauczycielka: 'Nauczycielkę', muzykant: 'Muzykanta', klucznik: 'Klucznika', rybak: 'Rybaka', wiedzmak: 'Wiedźmaka',
  dziecko: 'Dziecko niespodziankę', zegarmistrz: 'Zegarmistrza', dziewica: 'Dziewicę', mlynarz: 'Młynarza', kominiarz: 'Kominiarza', spioch: 'Śpiocha', gadula: 'Gadułę',
};
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} i ${names.at(-1)}` : names[0]);
/** Krótko, co powiedział Wędrowny jasnowidz. */
export const seerShort = ({ fool, poisoned, cards }) => (poisoned ? `Tej nocy ktoś zatruł ${POISONED[poisoned]}.` : `Wciąż jest wśród was ${fool ? 'Wioskowy głupek' : listed(cards.map((c) => ROLES[c].name))}.`);

/** Kwestia na wejście w fazę: { text, situation? } Z `situation` tekst układa AI. */
export function lineFor(v) {
  const n = v.round;
  switch (v.phase) {
    case 'night': return { text: any(NIGHT, n - 1) };
    case 'dawn': {
      if (v.dawn.stolen) return { text: 'Zegar na dzwonnicy wybił północ i od razu świt. Ktoś ukradł wam całą noc!' };
      if (v.dawn.second) {
        const parts = [DARK_OPENING, DARK_TALES[v.dawn.job][v.dawn.tale], `Na dzwonnicę idą: ${name(v, v.dawn.victim)} i ${name(v, v.dawn.second)}. ${name(v, v.dawn.second)} to ${ROLES[v.dawn.job].name}.`];
        return { text: parts.join(' '), parts };
      }
      const w = v.dawn.whisper ? ` A po wsi chodzi plotka. Najwięcej szepcze się o jednej osobie: ${name(v, v.dawn.whisper)}.` : '';
      const wF = v.dawn.whisper ? ` Najwięcej plotek krąży o osobie: ${name(v, v.dawn.whisper)} (to tylko plotka, nie dowód).` : '';
      const who = name(v, v.dawn.victim);
      return who
        ? { text: `Pieje kogut, a w jednym domu ciemno. Zgasło światło, na dzwonnicę idzie ${who}.${w}`, situation: `Poranek dnia ${n}. W nocy Czort zgasił światło w jednym domu. Z gry odpada: ${who} i idzie na dzwonnicę, skąd dalej rozmawia, ale ma już tylko jeden głos do końca gry.${wF} Ogłoś to wiosce i zachęć do narady.` }
        : { text: `Pieje kogut i wszystkie okna świecą. Tej nocy nikt nie odpadł.${w}`, situation: `Poranek dnia ${n}. Tej nocy nikt nie odpadł, wszystkie domy świecą.${wF} Ogłoś to wiosce i zachęć do narady, bo Czort wciąż tu jest.` };
    }
    case 'vote': return { text: any(VOTE, n - 1) };
    case 'day': {
      if (v.seer) {
        const parts = [SEER_OPENING, ...(v.seer.fool ? [SEER_FOOL] : [seerShort(v.seer), ...v.seer.cards.map((c) => SEER_CARDS[c])])];
        return { text: parts.join(' '), parts };
      }
      if (!v.breath) return null;
      const parts = [BREATH, `Serce, które stanęło, uderzyło jeszcze raz. ${name(v, v.breath)} ma ostatnie tchnienie i jeszcze jeden głos.`];
      return { text: parts.join(' '), parts };
    }
    case 'shot': return { text: `Cisza! ${name(v, v.hired)} mówi, że jest Wiedźmakiem. Wieś sypie grosz do czapki i wynajmuje. Jest jeden srebrny bełt i jeden strzał. Celuj dobrze, bo potem czeka dzwonnica.` };
    case 'sentence': {
      const c = name(v, v.tally.condemned);
      if (!c) return { text: 'Głosy się rozjechały jak wozy na rozstajach. Dziś nikt nie opuszcza wioski.' };
      return { text: `Wioska zdecydowała: ${c}.${v.pardonUsed ? '' : ' Jeśli jest wśród nas Sołtys, to ostatnia chwila na ułaskawienie.'}` };
    }
    case 'dusk': {
      const d = v.dusk;
      const who = name(v, d.who);
      if (d.pardonedBy) return { text: `Stać! Sołtys zabiera głos. ${name(v, d.pardonedBy)} pokazuje pieczęć i ułaskawia. ${who} zostaje w wiosce.`, situation: `Wioska skazała osobę: ${who}. Ujawnia się Sołtys, to ${name(v, d.pardonedBy)}, i ją ułaskawia. ${who} zostaje w grze. Ogłoś to z hukiem.` };
      if (d.child) return { text: `Cicho! ${name(v, d.child)} staje na studni i wskazuje całą czarcią bandę: ${d.list.map((x) => name(v, x)).join(', ')}. Zgadza się co do jednego! Czort wyje, a wioska jest uratowana.` };
      if (d.maiden) return { text: `Stać! Wianek zapłonął zimnym światłem. ${name(v, d.maiden)} to Dziewica, a pierwszy głos na nią oddał ktoś z wioski: ${who}. Na dzwonnicę idzie ${who}. To dwie dobre osoby, a wyroku dziś nie będzie.` };
      if (d.slip) {
        const target = name(v, d.target);
        const gone = `Na dzwonnicę idzie ${who}.`;
        if (d.hit) return { text: `Świst, dym i wrzask! Bełt trafia osobę: ${target}. To był Czort!${d.heir ? ' Ale jego moc przejął ktoś inny i gra trwa.' : ' Wioska jest uratowana.'} ${gone}` };
        if (d.czort) return { text: `${target ? `Bełt leci w osobę: ${target}. Pudło!` : 'Strzał nie padł.'} ${gone} I nagle śmierdzi siarką, bo to był Czort! Wioska jest uratowana.` };
        return { text: `${target ? `Świst! Cel: ${target}. Pudło, nic się nie dzieje.` : 'Cisza. Strzał nie padł, a bełt przepadł.'} ${gone} Czy to był prawdziwy Wiedźmak? Tego wam nie powiem.` };
      }
      const fact = d.czort ? (d.heir ? 'To był Czort! Ale jego moc przejął ktoś inny i gra trwa' : 'To był Czort! Wioska jest uratowana')
        : d.band ? 'Ta osoba trzymała z Czortem, ale sam Czort wciąż jest w wiosce' : 'Ta osoba była po stronie wioski, czyli to pomyłka';
      return { text: `Z wioski odchodzi ${who}. ${fact}.`, situation: `Wioska wygnała osobę: ${who}. ${fact}. Ogłoś ten wynik.` };
    }
    case 'end': {
      const czort = v.players.filter((p) => p.role === 'czort').map((p) => p.name).join(' i ');
      return v.winner === 'wioska'
        ? { text: `Wioska wygrywa! Czort to ${czort}. Można spać spokojnie, przynajmniej do następnej gry.`, situation: `Koniec gry, wygrała wioska. Czortem na końcu gry był gracz: ${czort}. Pogratuluj wiosce i zażartuj na pożegnanie.` }
        : { text: `Czort wygrywa! Pod tą maską krył się ktoś dobrze wam znany: ${czort}. Wioska należy do czartów.`, situation: `Koniec gry, wygrała czarcia banda. Czortem był gracz: ${czort}. Pogratuluj im z przekąsem i pociesz wioskę.` };
    }
    default: return null;
  }
}

/** Wszystkie kwestie bez imion: nagrane raz do glos/ i grane z pliku (nagrania: wioska-testy/glos.mjs). */
export function fixedLines() {
  const story = [BIG_VILLAGE - 1, BIG_VILLAGE, 10].flatMap((n) => ['intro', 'rules', 'outro'].flatMap((stage) => storyParts(stage, n)));
  return [...new Set([...story, ...NIGHT, ...VOTE, DARK_OPENING, ...Object.values(DARK_TALES).flat(), BREATH, SEER_OPENING, SEER_FOOL, ...Object.values(SEER_CARDS)])];
}

/** Nazwa pliku nagrania: 16 znaków skrótu SHA-256 z tekstu razem ze znacznikami emocji. */
export async function voiceKey(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Wskazanie bandy, które się nie zgadza. Nie mówimy, ile imion było trafionych. */
export const wrongCallLine = (by, list) => ({ text: `Cicho! ${by} staje na studni jak Dziecko niespodzianka i wskazuje całą bandę: ${list.join(', ')}. Nie zgadza się. Narada trwa.` });

// ——— Kwestie wirtualnych sąsiadów ———
const INTENT = { siarka: 'oskarża, że z Czortem trzyma', czysto: 'ręczy, że niewinna osoba to', podejrzenie: 'podejrzewa', nic: 'narzeka na wieś i nikogo nie wskazuje', karta: 'mówi, że to o tej osobie mówił jasnowidz i że jej karta to' };

/** Polecenie dla AI. Zawiera tylko to, co sąsiad i tak powie na głos, nigdy jego rolę. */
export function voicesPrompt(plan, players, round) {
  const name = (id) => players.find((p) => p.id === id)?.name || '';
  const rows = plan.map((c, i) => {
    const who = name(c.id);
    return `${i + 1}) ${BOTS.find((b) => b[0] === who)?.[1] || 'sąsiad'}: ${INTENT[c.kind]}${c.about ? ` ${name(c.about)}` : c.card ? ` ${ROLES[c.card].name}` : ''}`;
  });
  return {
    situation: `Narada w wiosce, dzień ${round}. Mówią kolejno: ${rows.join('; ')}.`,
    instruction: 'Nie jesteś teraz Karolem. Piszesz dialogi do gry „Moja wioska”. Dla każdej osoby z listy napisz w jej stylu jedno zabawne zdanie, najwyżej 12 słów, które wyraża podany zamiar. Imię albo nazwę karty z zamiaru powtórz dokładnie, w mianowniku. Nie dodawaj innych imion ani faktów. Zwróć same zdania w kolejności, rozdzielone znakiem |, bez numerów i bez nawiasów.',
  };
}

/** Zdania od AI; każde, które gubi albo przekręca osobę, zastępuje gotowe zdanie z planu. */
export function readVoices(text, plan, players) {
  const parts = stripTags(text).split('|').map((x) => x.replace(/^[\s\d).:]+/, '').trim());
  if (parts.length !== plan.length) return plan.map((c) => c.text);
  return plan.map((c, i) => {
    const line = parts[i];
    const about = players.find((p) => p.id === c.about)?.name;
    const others = players.some((p) => p.name !== about && line.includes(p.name));
    return line.length >= 8 && line.length <= 130 && !others && (!about || line.includes(about)) && (!c.card || line.includes(ROLES[c.card].name)) ? line : c.text;
  });
}
