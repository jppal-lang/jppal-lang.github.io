// Filmy do obejrzenia ze strony startowej: zwiastun i samouczek.
const FILMS = { zwiastun: 'Zwiastun', samouczek: 'Jak grać' };
const file = (name, type) => new URL(`../filmy/${name}.${type}`, import.meta.url).href;

/** Kino na cały ekran. Zamyka się samo po filmie, przyciskiem albo klawiszem Esc; `onClose` woła się na końcu. */
export function openCinema(name, onClose = () => {}) {
  const box = document.createElement('dialog');
  box.className = 'cinema';
  box.setAttribute('aria-label', FILMS[name]);
  box.innerHTML = `<video controls autoplay playsinline poster="${file(name, 'webp')}" src="${file(name, 'mp4')}"></video><p hidden>Film się nie wczytał. Sprawdź internet i spróbuj jeszcze raz.</p><button class="btn">Zamknij</button>`;
  const video = box.querySelector('video');
  video.addEventListener('ended', () => box.close());
  video.addEventListener('error', () => { box.querySelector('p').hidden = false; });
  box.querySelector('button').addEventListener('click', () => box.close());
  box.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src'); // przerywa też pobieranie
    video.load();
    box.remove();
    onClose();
  });
  document.body.append(box);
  box.showModal();
  video.play().catch(() => {}); // gdy przeglądarka nie pozwoli, zostaje przycisk odtwarzania
}
