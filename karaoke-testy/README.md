# Jak to leciało (karaoke)

Domowe karaoke na laptopie podłączonym do telewizora: film z YouTube, pod nim ścieżka melodii, a mikrofon sprawdza, kto trafia czyściej. Na razie działa próbka z jedną piosenką: prografit.pl/karaoke/proba. Turniej (`silnik.js`) ma gotowe zasady, ekrany są w budowie. Scalenie do `main` publikuje.

- `karaoke/js/silnik.js`: turniej. Nikt nie odpada, przegrani grają między sobą o niższe miejsca.
- `karaoke/js/piosenki.js`: tytuły i identyfikatory filmów (bez tekstów i nagrań).
- `karaoke/js/ocena.js`: wysokość głosu, melodia z podkładu, punkty. `mikrofon.js`: jeden lub dwa mikrofony (RØDE Split) i dźwięk karty.
- `karaoke/js/sciezka.js`: rysowanie ścieżki. Nuty są z pliku UltraStar (dokładne, z sylabami), z głosu („Zrób z tego śpiewu nuty”) albo ze słuchu: gra przesłuchuje film w tempie 2 za pierwszym razem (z dźwięku karty albo, np. na iPhonie, przez mikrofon) i śledzi wokal ze środka stereo. Według nut punktują tylko dwie pierwsze; przy nutach ze słuchu głos porównywany jest z dźwiękami podkładu.
- `karaoke/js/tekst.js`: plik UltraStar, słowa z czasem z bazy LRCLIB (pobierane w chwili gry), wyświetlanie. Na stronie nie ma żadnych tekstów; wszystko zostaje w przeglądarce.
- Wybór filmu: `choose()` w `proba.js` sprawdza po cichu filmy z listy i bierze ten, który trwa tyle co płyta, bo słowa LRCLIB mają czas z płyty. Wybór pamięta przeglądarka. Start (`setup()`) sam prosi o kolejne zgody, mierzy opóźnienie, słucha piosenki, a po odliczaniu zaczyna śpiew. „Śpiewamy od razu” przerywa słuchanie i reszta ścieżki powstaje na żywo.
- Synchronizacja: `youtube.js` (`Clock` wygładza skokowy zegar odtwarzacza), `opoznienie.js` (piski mierzą opóźnienie głośników i mikrofonu), `ocena.js` (`fit` szuka miejsca pliku w filmie, `align` dosuwa nuty do śpiewu). Ręcznie: Enter przy pierwszym słowie, strzałki po 50 ms.
- `karaoke/js/scena.js`: światła, publiczność, iskry, konfetti i dźwięki sceny, wszystko w kodzie.
- Dźwięk nie jest nagrywany ani wysyłany. Zero AI i płatnych usług.

```
cd wioska-testy && npm install
cd ../karaoke-testy
npm test            # zasady i ocena
node proba.mjs      # próbka w przeglądarce, z atrapą YouTube i mikrofonów
```
