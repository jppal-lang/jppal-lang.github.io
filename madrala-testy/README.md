# Mądrala przy stole

Rodzinny quiz z pułapkami dla 2–8 osób: telewizor pokazuje stół, przy którym prowadzi Albert, a każdy odpowiada na swoim telefonie. Adres: prografit.pl/madrala. Scalenie do `main` publikuje grę.

## Jak to działa

- `madrala/js/silnik.js`: całe zasady, bez ekranu i sieci. Kolejność rund, liczba pytań i limity pułapek są w `PLAN`, czasy w `TIMES`, długość wyścigu w `TRACK` i `HEAD_START`.
- `madrala/js/pytania.js`: 300 pytań (10 działów, trzy poziomy) oraz zadania na pary i kolejność. Pierwsza odpowiedź w wierszu jest dobra, gra ją tasuje. Zadane pytania pamięta telewizor, więc nie wracają, dopóki są nowe.
- `madrala/js/tv.js`: prowadzi grę i rozsyła stan. Dobra odpowiedź trafia na telefony dopiero po czasie.
- `madrala/js/telefon.js`, `madrala/js/pulapki.js`: ekran gracza i siedem pułapek.
- `madrala/js/rysunki.js`: wszystkie rysunki (SVG w kodzie). `dzwieki.js`: muzyka i odgłosy z syntezatora.
- `madrala/js/kwestie.js`: kwestie Alberta, stałe i bez imion. Nagrane są wszystkie kwestie i pytania. `glos.js` odtwarza nagranie `madrala/glos/SKRÓT.mp3`, jeśli skrót (`fileKey` z treści) jest w `madrala/glos/index.json`; w przeciwnym razie mówi głos urządzenia. Zmiana tekstu unieważnia nagranie.
- `madrala/js/albert.js`: animowany Albert (siedem póz tułowia, głowa, wymienne oczy i usta; gest zmienia się w pauzach zdania i co kilka sekund ciszy). Warstwy w `madrala/albert/` składa `albert.py` z obrazów PNG z ChatGPT, a ruch ust z nagrań liczy `usta.py` (po dodaniu nagrań trzeba go uruchomić, bo to on zapisuje `glos/index.json`).
- Łączność, szyfrowanie i kod dostępu są wspólne z Moją wioską (`wioska/js/net.js`, `mqtt.js`, `dom.js`, `gate.js`).
- Gra nie woła AI ani płatnego lektora. Gdy przez 45 sekund nie odzywa się żaden telefon, sama staje.
- Fory: 10 sekund więcej, o jedną złą odpowiedź mniej, najwyżej jedna pułapka naraz.

## Testy

```
cd wioska-testy && npm install      # wspólne zaplecze testów
cd ../madrala-testy
npm test        # zasady i 100 partii na samym silniku
npm run e2e     # cała partia: telewizor i 5 telefonów, lokalny broker (około 1,5 minuty)
```
