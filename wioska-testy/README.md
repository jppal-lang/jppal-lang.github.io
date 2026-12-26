# Moja wioska

Gra towarzyska z ukrytymi rolami dla 3–15 osób: https://prografit.pl/wioska/. Kod gry jest w katalogu `wioska/` (czysty HTML i moduły JS, bez budowania), osobno od Familiady.

- **TV** (`wioska/index.html`) trzyma cały stan gry, prowadzi fazy i opowiada jako Guślarz.
- **Bez TV:** ta sama strona na telefonie włącza układ mobilny. Ten telefon jest Guślarzem, a jego właściciel gra w osobnej ramce („Gram też na tym telefonie”).
- **Wirtualni sąsiedzi** (`js/bots.js`) zajmują wolne domy do wybranej wielkości wioski. Wybory podejmuje kod na podstawie jawnych faktów i własnej karty, AI układa tylko ich kwestie (jedno zapytanie na dzień).
- **Pisanie z botami** (`js/chat.js`): na naradzie każdy może napisać do bota, najwyżej `SAY_MAX` razy dziennie; pytanie i odpowiedź widzą wszyscy. Treść odpowiedzi ustala kod (`version`, `plainReply`), AI tylko mówi ją w stylu bota (`AI_MAX` zapytań na grę, bez lektora), a `readReply` odrzuca zmyślenia. Bot z bandy ma zmyśloną kartę i wiadomości (`state.lies`, `pretend`), do AI prawda nie trafia. Test: `node pisanie.mjs`.
- **Telefon** (`wioska/gracz/`) dołącza kodem QR, pokazuje tajną kartę i wysyła wybory.
- **Łączność:** publiczny broker MQTT. Wiadomości szyfruje klucz pokoju z kodu QR, a role dodatkowo osobny klucz każdego telefonu (ECDH).
- **Guślarz:** teksty i głos z pośrednika `familiada-ai` (wspólne limity z Familiadą). Bez niego działają gotowe teksty i głos urządzenia. AI dostaje tylko jawne fakty. W `/tts` gra podaje `voice: "guslarz"`: pośrednik czyta wtedy głosem ze zwiastuna („Arkadius – Old Storyteller”, lista `VOICES` w `swieta/worker/src/index.js`), a głos Karola zostaje bez zmian.
- **Nagrane kwestie** (`wioska/glos/`): teksty bez imion (`fixedLines` w `js/lines.js`) grają z pliku, bez pośrednika i bez kredytów. Po zmianie takiego tekstu gra wraca do lektora przez `/tts`, dopóki nie dojdzie nowe nagranie: `node wioska-testy/glos.mjs` wypisuje brakujące, a `node wioska-testy/glos.mjs PLIK.json` pobiera gotowe. Nagrywamy przez ElevenLabs MCP (model `eleven_v4`).
- **Postacie** (`js/roles.js`): 29: 20 mieszkańców, 4 pechowców, 4 pomocników i Czort. Skład losuje się co grę, zawsze z Czortem i Jasnowidzką. Wioskowy głupek ma pole `mask`: na telefonie widzi cudzą kartę. Kolejność nocnych skutków jest w `NIGHT_ORDER`. Z pary `TOUGH` (Kowal, Wiedźmak) gra najwyżej jedna postać. Klucznik wskazuje co noc `doorsFor` domów (zwykle trzy), los zamyka jeden i nikt nie mówi który. Zamek działa w obie strony: osoba w środku nie używa mocy, a Czort do niej nie wejdzie i nie dostaje drugiego wyboru.
- **Maski** (`hasMasks`): od 7 osób banda dostaje trzy dobre postacie spoza gry do udawania, ale nie w grze na 10 i 11 osób.
- **Wiedźmak:** nocą chroni go talizman (zawodzi po bimbrze). Kto powie na głos, że jest Wiedźmakiem, tego wieś wynajmuje: zaznacza to co najmniej połowa żywych, prawdziwych graczy (`markSlip`, `marksNeeded`, minimum 2 osoby), potem jest faza `shot` z jednym strzałem i dzwonnica. Trafia tylko trzeźwy Wiedźmak i tylko Czorta (`resolveShot`); powód pudła jest tajny. Bez strzału w 45 s bełt przepada.
- **Dziewica** (`wreath`): pierwszy w grze ważny głos żywej osoby na nią. Zwykły mieszkaniec odpada od razu, bez wyroku tego dnia i bez zużycia głosów z dzwonnicy. Przy głosie bandy albo pechowca nic się nie dzieje, wie o tym tylko Dziewica. Rozstrzyga się po zamknięciu głosowania, kolejność trzyma `state.order`.
- **Młynarz:** raz w grze, nocą, pokazuje kartę jednej osobie (`canWait`: może poczekać). Bimber marnuje okazję, kapela nie. Wioskowy głupek z tą kartą widzi potwierdzenie, ale wskazana osoba nic nie dostaje.
- **Rybak** (`fish`, `GOOD_ORDER`): o świcie pyta o dwie osoby, czy jedna z nich działała tej nocy jako ostatnia; nie wie która. Liczą się tylko dobrzy, którzy naprawdę użyli mocy i przeżyli noc, więc o bandzie odpowiedź zawsze brzmi „nie”. Usypia go tylko bimber.
- **Czarnonoc** (`DARK`, `wanderer`): od 10 osób, raz na grę, od trzeciej nocy, przy udanym ataku i przewadze wioski co najmniej dwa do jednego. Szansa 70% losuje się na starcie. Drugą ofiarą jest ktoś dobry z zawodem z `DARK.jobs`; opowieść (`DARK_TALES`) wyjawia jego kartę. Gdy nikogo takiego nie ma, Czarnonoc czeka. Wyłącznik jest w poczekalni.
- **Wędrowny jasnowidz** (`visit`, progi w `SEER`): raz w grze, rano od drugiego dnia, zwykle gdy wioska przegrywa. Mówi jedno z trzech: dwie lub trzy dobre karty żywych osób, jedną z tych kart jako zatrutą (Bimbrownik poczęstował ją tej nocy) albo że żyje Wioskowy głupek. Bez imion. Najwyżej jedno wydarzenie poranne dziennie.
- **Ostatnie tchnienie** (`lastBreath`, progi w `BREATH`): rano, gdy banda wyraźnie prowadzi, losowa osoba z dzwonnicy z chybionym głosem dostaje jeszcze jeden. Najwyżej trzy razy w grze, za każdym razem kto inny, nigdy przy dwóch żywych. Chybiony głos padł na kogoś, kto nie został skazany; strona tej osoby się nie liczy.
- **Tekst karty** (`js/roles.js`): `power` to sama moc w jednym lub dwóch zdaniach, zawsze na początku karty, a `desc` to opowieść i szczegóły.
- **Karty postaci** (`js/cards.js`, grafiki w `wioska/postacie/`): galeria w menu i pod linkiem `/wioska/#postacie`, portrety w Ściądze, na karcie gracza i w finale. `python3 wioska-testy/karty.py KATALOG wioska/postacie` robi z arkusza `NAZWA.png` (cztery widoki na szarym tle) obracaną sylwetkę, a z `portret-NAZWA.png` (albo `.jpg`) portret. Żeby podmienić twarz, wystarczy katalog z samym nowym portretem. Nazwa to klucz z `ROLES` albo `bajarz`.
- **Sceny filmowe** (`js/film.js`, pliki w `wioska/filmy/`): które ujęcie kiedy, mówi `sceneFor` w `tv.js`; tam też kamera (`camera`) i portret ujawnionej postaci (`faceFor`). Sceny i muzykę robi `python3 wioska-testy/filmy.py SCENY MUZYKA.mp3 wioska/filmy`. Telefon jako Guślarz, telewizory z własną przeglądarką i zbyt wolne ekrany dostają same kadry; w poczekalni przełącza to „Efekty”.
- **Powietrze** (`js/fx.js`): mgła, dym, migotanie okien i iskry na płótnie. Reżyseria korzysta tylko z faktów, które Guślarz już ogłosił.
- **Ściąga i czat** (`js/help.js`): postacie, porady i najczęstsze pytania. Gotowe pytania i pytania o cudze karty nie wołają AI. AI dostaje tylko kartę pytającego, najwyżej 12 pytań z telefonu na grę.
- **Ochrona kredytów:** bez telefonów przez 90 s albo bez żadnych wyborów gra sama się zatrzymuje.
- **Kod dostępu:** ten sam co w Familiadzie (TV i strona gracza bez kodu QR).

## Testy

```
cd wioska-testy && npm install
npm test        # zasady i teksty Guślarza
npm run e2e     # partia z TV, wirtualni sąsiedzi i gra bez TV; lokalny broker, atrapa AI (zero kredytów)
```

## Opcje i demo

- `wioska/js/options.js`: okno „Opcje gry” w poczekalni, objaśnienia pod „?” (`HELP`) i okno startu demo.
- Demo (`startDemo` w `tv.js`): 10 botów, bez sieci i bez zapisu, więc nie rusza przerwanej gry. Rusza tylko po wyborze głosu, kończy się po jednej grze (2 minuty po finale, najdłużej 45 minut). „Zakończ demo” przeładowuje stronę, co zatrzymuje głos i wszystkie zegary. Wybrany głos demo nie zmienia zapisanych ustawień.
- Test: `node demo.mjs` (głos AI tylko z atrapy).

## Filmy na stronie startowej

- `wioska/js/cinema.js`: kafelki „Zwiastun” i „Jak grać” otwierają film na cały ekran; pobiera się dopiero po kliknięciu.
- Pliki `wioska/filmy/zwiastun.mp4` i `samouczek.mp4` (1080p, plus okładka `.webp`). Nowa wersja: `ffmpeg -i NOWY.mp4 -c:v libx264 -crf 26 -maxrate 3M -bufsize 6M -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart PLIK.mp4`; czas na kafelku jest wpisany w `index.html`.
- Test: `node filmy.mjs`.
- Dziennik demo (`wioska/js/journal.js`): `bots.js` zapisuje ruch i jego powód (`jot`), a `digest` dopisuje wydarzenia i wiadomości z kart. Powody pochodzą z tych samych punktów, z których bot wybiera (`suspicion(s, id, why)`). Zwykła gra dziennika nie prowadzi.
- Pauza (`freeze` w `tv.js`) działa tak samo w demo i w zwykłej grze: stają zegary, boty, film, muzyka i głos. Nagranie rusza z tego samego miejsca, a głos urządzenia od początku przerwanego zdania.

## Ujęcia filmowe

`wioska/js/shots.js` przypisuje klipy do chwil gry: osobny obraz do każdej części wstępu i zasad oraz pule na noc, świt, gasnące światło i głosowanie. Gra bierze z puli klipy najdawniej widziane na tym ekranie, także w poprzednich grach (`wioska.klipy.v1`). Nowy klip: wpis w `filmy.py`, uruchomienie skryptu z jego nazwą i dopisanie nazwy do puli.
