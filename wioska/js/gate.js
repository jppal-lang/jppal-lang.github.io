// Kod dostępu, wspólny z Familiadą (ta sama domena, więc odblokowanie działa w obu grach).
// To lekka zapora na stronie statycznej. Tajnych ról pilnują klucze z kodu QR i telefonów.
import { load, save } from './dom.js';

export const PIN_HASH = 'fe54ce07a18b1cf710c8ac822c198a337d890039cca73e9252b427e189b77738';
const KEY = 'familiada.swieta.unlocked.v1';

async function hash(pin) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('familiada-swieta:' + pin.trim()));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Pokazuje pytanie o kod, jeśli to urządzenie nie jest odblokowane. Kończy się po poprawnym kodzie. */
export function requirePin(title = 'Moja wioska') {
  if (load(KEY) === PIN_HASH) return Promise.resolve();
  const box = document.createElement('form');
  box.className = 'gate';
  box.autocomplete = 'off';
  box.innerHTML = `<h1>${title}</h1><label for="pin">Podaj kod dostępu</label>
    <input id="pin" type="password" inputmode="numeric" maxlength="8" required>
    <button class="btn main">Wejdź</button><p role="alert"></p>`;
  document.body.append(box);
  const input = box.querySelector('input');
  input.focus();
  return new Promise((resolve) => {
    box.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await hash(input.value) === PIN_HASH) { save(KEY, PIN_HASH); box.remove(); resolve(); return; }
      box.querySelector('p').textContent = 'To nie ten kod. Spróbuj jeszcze raz.';
      input.value = '';
      input.focus();
    });
  });
}
