# Jak to leciało (karaoke)

Domowe karaoke na laptopie podłączonym do telewizora: film z YouTube, pod nim ścieżka melodii, a mikrofon sprawdza, kto trafia czyściej. Na razie działa próbka z jedną piosenką: prografit.pl/karaoke/proba. Turniej (`silnik.js`) ma gotowe zasady, ekrany są w budowie. Scalenie do `main` publikuje.

- `karaoke/js/silnik.js`: turniej. Nikt nie odpada, przegrani grają między sobą o niższe miejsca.
- `karaoke/js/piosenki.js`: tytuły i identyfikatory filmów (bez tekstów i nagrań).
- `karaoke/js/ocena.js`: wysokość głosu, melodia z podkładu, punkty. `mikrofon.js`: jeden lub dwa mikrofony (RØDE Split) i dźwięk karty.
- `karaoke/js/sciezka.js`: rysowanie ścieżki. Ścieżka powstaje z podkładu przy pierwszym odtworzeniu albo z głosu („Zapisz ten śpiew jako ścieżkę”) i zostaje w przeglądarce. Punkty według nut liczą się tylko przy ścieżce z głosu; inaczej głos porównywany jest z dźwiękami podkładu.
- Dźwięk nie jest nagrywany ani wysyłany. Zero AI i płatnych usług.

```
cd wioska-testy && npm install
cd ../karaoke-testy
npm test            # zasady i ocena
node proba.mjs      # próbka w przeglądarce, z atrapą YouTube i mikrofonów
```
