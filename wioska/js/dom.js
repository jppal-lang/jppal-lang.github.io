// Drobne pomocniki wspólne dla TV i telefonu.
import qrcode from '../vendor/qrcode.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
export function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* pełna pamięć lub tryb prywatny */ } }
/** Ustawia HTML tylko przy zmianie, żeby nie gubić fokusu i animacji. */
export function html(el, markup) { if (el._html !== markup) { el._html = markup; el.innerHTML = markup; } }

export function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 3},${y + 3}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="Kod QR do gry"><rect width="100%" height="100%" fill="#fff"/><path d="${d}"/></svg>`;
}

/** Nie pozwala ekranowi zgasnąć w trakcie gry (jeśli przeglądarka to umie). */
export function keepAwake() {
  const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  ask();
  document.addEventListener('visibilitychange', ask);
}
