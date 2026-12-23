# Moja wioska

Gra towarzyska z ukrytymi rolami dla 3–15 osób: https://prografit.pl/wioska/. Kod gry jest w katalogu `wioska/` (czysty HTML i moduły JS, bez budowania), osobno od Familiady.

- **TV** (`wioska/index.html`) trzyma cały stan gry, prowadzi fazy i opowiada jako Bajarz.
- **Bez TV:** ta sama strona na telefonie włącza układ mobilny. Ten telefon jest Bajarzem, a jego właściciel gra w osobnej ramce („Gram też na tym telefonie”).
- **Wirtualni sąsiedzi** (`js/bots.js`) zajmują wolne domy do wybranej wielkości wioski. Wybory podejmuje kod na podstawie jawnych faktów i własnej karty, AI układa tylko ich kwestie (jedno zapytanie na dzień).
- **Telefon** (`wioska/gracz/`) dołącza kodem QR, pokazuje tajną kartę i wysyła wybory.
- **Łączność:** publiczny broker MQTT. Wiadomości szyfruje klucz pokoju z kodu QR, a role dodatkowo osobny klucz każdego telefonu (ECDH).
- **Bajarz:** teksty i głos z pośrednika `familiada-ai` (wspólne limity z Familiadą). Bez niego działają gotowe teksty i głos urządzenia. AI dostaje tylko jawne fakty.
- **Postacie** (`js/roles.js`): 25: 16 mieszkańców, 4 pechowców, 4 pomocników i Czort. Skład losuje się co grę, zawsze z Czortem i Jasnowidzką. Wioskowy głupek ma pole `mask`: na telefonie widzi cudzą kartę. Kolejność nocnych skutków jest w `NIGHT_ORDER`.
- **Miejsca przy stole:** kolejność w `s.players` to kolejność siedzenia, każdy następny jest po prawej poprzedniego (`seating`, `setSeats`).
- **Czarnonoc** (`DARK`, `darkNeighbour`): od 10 osób, raz na grę, od trzeciej nocy, przy udanym ataku i przewadze wioski co najmniej dwa do jednego. Szansa 70% losuje się na starcie. Zabiera losowego z dwojga żywych sąsiadów ofiary, nigdy Czorta; gdy oboje są z bandy, czeka. Teksty dla graczy nie mogą zdradzać, że Czort jest bezpieczny. Wyłącznik jest w poczekalni.
- **Ściąga i czat** (`js/help.js`): postacie, porady i najczęstsze pytania. Gotowe pytania i pytania o cudze karty nie wołają AI. AI dostaje tylko kartę pytającego, najwyżej 12 pytań z telefonu na grę.
- **Ochrona kredytów:** bez telefonów przez 90 s albo bez żadnych wyborów gra sama się zatrzymuje.
- **Kod dostępu:** ten sam co w Familiadzie (TV i strona gracza bez kodu QR).

## Testy

```
cd wioska-testy && npm install
npm test        # zasady i teksty Bajarza
npm run e2e     # partia z TV, wirtualni sąsiedzi i gra bez TV; lokalny broker, atrapa AI (zero kredytów)
```
