// Łączność TV ↔ telefony przez publiczny broker MQTT (WebSocket).
// Dwie warstwy szyfrowania AES-GCM: klucz pokoju z kodu QR (chroni przed światem)
// i osobny klucz każdego telefonu z ECDH (chroni tajne role przed innymi graczami przy stole).
import { MqttClient } from './mqtt.js';

const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const PREFIX = 'wioska/v1/';
const RETRY_MS = [1000, 2000, 4000, 8000, 15000];
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };

// Testy na localhost podmieniają brokera na lokalny.
export function brokers() {
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try { const t = JSON.parse(localStorage.getItem('wioska.test.brokers')); if (t?.length) return t; } catch { /* brak ustawienia */ }
  }
  return BROKERS;
}

export function b64u(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(str) {
  return Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

export const makeCode = (broker) => `${broker}.${b64u(crypto.getRandomValues(new Uint8Array(16)))}.${b64u(crypto.getRandomValues(new Uint8Array(16)))}`;
export function parseCode(text) {
  const m = /(\d)\.([\w-]{22})\.([\w-]{22})/.exec(String(text || ''));
  return m && { code: m[0], broker: Number(m[1]), room: m[2], key: unb64u(m[3]) };
}

export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}
export async function unseal(key, bytes) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}

// ——— Klucze urządzeń ———
export async function makeIdentity() {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveKey']);
  return { priv: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))) };
}
export async function sharedKey(identity, theirPub) {
  const priv = await crypto.subtle.importKey('jwk', identity.priv, CURVE, false, ['deriveKey']);
  const pub = await crypto.subtle.importKey('raw', unb64u(theirPub), CURVE, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** Identyfikator gracza wynika z jego klucza, więc nie da się podszyć pod inną osobę. */
export const idFromPub = async (pub) => b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', unb64u(pub)))).slice(0, 12);

/** TV: wybiera pierwszego brokera, który odpowiada. */
export async function pickBroker() {
  const list = brokers();
  for (let i = 0; i < list.length; i++) {
    const c = new MqttClient(list[i], { timeoutMs: 5000 });
    try { await c.connect(); c.close(); return i; } catch { /* następny */ }
  }
  return 0;
}

/** Kanał pokoju. role 'tv' nadaje na /b i słucha /p, telefon odwrotnie. Sam wznawia połączenie. */
export class Room {
  constructor(role, code, { onMessage, onStatus }) {
    const c = parseCode(code);
    Object.assign(this, { onMessage, onStatus, up: false, attempt: 0, closed: false });
    this.url = brokers()[c.broker] || brokers()[0];
    this.rawKey = c.key;
    const base = PREFIX + c.room;
    [this.inTopic, this.outTopic] = role === 'tv' ? [base + '/p', base + '/b'] : [base + '/b', base + '/p'];
  }

  async start() {
    this.key = await crypto.subtle.importKey('raw', this.rawKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
    this._connect();
  }

  async _connect() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const c = this.client = new MqttClient(this.url);
    let failed = false;
    const retry = () => {
      if (failed || this.client !== c || this.closed) return;
      failed = true;
      this.up = false;
      this.onStatus?.(false);
      this.timer = setTimeout(() => this._connect(), RETRY_MS[Math.min(this.attempt++, RETRY_MS.length - 1)]);
    };
    c.subscribe(this.inTopic);
    c.onClose = retry;
    c.onMessage = async (_, bytes) => {
      let msg;
      try { msg = await unseal(this.key, bytes); } catch { return; } // obca albo uszkodzona wiadomość
      this.onMessage(msg);
    };
    try { await c.connect(); } catch { retry(); return; }
    this.attempt = 0;
    this.up = true;
    this.onStatus?.(true);
  }

  /** Po wybudzeniu telefonu stare połączenie bywa martwe, choć wygląda na otwarte. */
  reconnect() {
    if (this.closed || !this.key) return;
    const old = this.client;
    this.attempt = 0;
    this.up = false;
    this._connect();
    old?.close();
  }

  async send(msg) {
    if (!this.up) return false;
    return this.client.publish(this.outTopic, await seal(this.key, msg));
  }

  close() { this.closed = true; clearTimeout(this.timer); this.client?.close(); }
}
