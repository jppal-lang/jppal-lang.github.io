# Moja wioska

Gra towarzyska z ukrytymi rolami dla 5–15 osób: https://prografit.pl/wioska/. Kod gry jest w katalogu `wioska/` (czysty HTML i moduły JS, bez budowania), osobno od Familiady.

- **TV** (`wioska/index.html`) trzyma cały stan gry, prowadzi fazy i opowiada jako Bajarz.
- **Telefon** (`wioska/gracz/`) dołącza kodem QR, pokazuje tajną kartę i wysyła wybory.
- **Łączność:** publiczny broker MQTT. Wiadomości szyfruje klucz pokoju z kodu QR, a role dodatkowo osobny klucz każdego telefonu (ECDH).
- **Bajarz:** teksty i głos z pośrednika `familiada-ai` (wspólne limity z Familiadą). Bez niego działają gotowe teksty i głos urządzenia. AI dostaje tylko jawne fakty.
- **Ochrona kredytów:** bez telefonów przez 90 s albo bez żadnych wyborów gra sama się zatrzymuje.
- **Kod dostępu:** ten sam co w Familiadzie (TV i strona gracza bez kodu QR).

## Testy

```
cd wioska-testy && npm install
npm test        # zasady i teksty Bajarza
npm run e2e     # cała partia: TV i 8 telefonów, lokalny broker, atrapa AI (zero kredytów)
```
