import { signal } from '@angular/core';
import { stagioneFeste } from './feste';

// Preferenze salvate sul dispositivo (localStorage) e stato condiviso tra le pagine.
// Le chiavi restano «kakebo-…» anche dopo il cambio di nome: cambiarle farebbe perdere le impostazioni salvate.
export const CHIAVI_LOCALI = { nome: 'kakebo-nome', vista: 'kakebo-periodo', tema: 'kakebo-tema', colori: 'kakebo-colori', partner: 'kakebo-partner',
  /** Invito a dividere le spese ricevuto da un link, in attesa di essere accettato. */
  invito: 'kakebo-invito',
  /** Card "Condividi con…" di Insieme nascosta con "Non ora" (l'invito resta in Impostazioni). */
  invitoNascosto: 'kakebo-invito-nascosto',
  /** Spese in comune aggiunte dall'altra persona e non ancora viste in Insieme (vedi novita-insieme.ts). */
  insiemeNuove: 'kakebo-insieme-nuove',
  /** Avvisi del browser per le spese in comune aggiunte dall'altra persona (vedi avvisi-insieme.ts). */
  avvisiInsieme: 'kakebo-avvisi-insieme',
  /** Come si usa l'app: solo Insieme, solo Mese o tutte e due (vedi Modalita). */
  modalita: 'kakebo-modalita',
  /** Feste (anno del loro dicembre) in cui il tema delle feste è già stato messo in automatico: una volta per stagione. */
  feste: 'kakebo-feste',
  /** Colori scelti prima del tema delle feste, da rimettere quando le feste finiscono. */
  coloriPrima: 'kakebo-colori-prima' } as const;

// Nome, partner, tema, colori e modalità vengono salvati anche sull'account Google (vedi dati-cloud.ts); sul telefono restano
// per applicare subito tema e colori all'apertura, prima ancora dell'accesso.
let alCambio: (() => void) | undefined;
/** Chiama fn a ogni modifica di nome, partner, tema, colori o modalità. */
export function seguiPreferenze(fn: () => void) { alCambio = fn; }

/** Da aggiornare a ogni pubblicazione: compare in Impostazioni → Info. */
export const VERSIONE_APP = '2.9.0';

// ---------- Nome ----------
export const nomeUtente = signal(localStorage.getItem(CHIAVI_LOCALI.nome) ?? '');

export function salvaNomeUtente(nome: string) {
  if (nome) localStorage.setItem(CHIAVI_LOCALI.nome, nome);
  else localStorage.removeItem(CHIAVI_LOCALI.nome);
  nomeUtente.set(nome);
  alCambio?.();
}

// ---------- Con chi si dividono le spese in comune ----------
export const nomePartner = signal(localStorage.getItem(CHIAVI_LOCALI.partner) ?? '');

export function salvaNomePartner(nome: string) {
  if (nome) localStorage.setItem(CHIAVI_LOCALI.partner, nome);
  else localStorage.removeItem(CHIAVI_LOCALI.partner);
  nomePartner.set(nome);
  alCambio?.();
}

// ---------- Tema ----------
export type Tema = 'auto' | 'chiaro' | 'scuro';
const temaSalvato = localStorage.getItem(CHIAVI_LOCALI.tema);
export const tema = signal<Tema>(temaSalvato === 'chiaro' || temaSalvato === 'scuro' ? temaSalvato : 'auto');

/** Applica il tema al documento: lo stile usa color-scheme + light-dark(). */
export function applicaTema(t: Tema) {
  tema.set(t);
  localStorage.setItem(CHIAVI_LOCALI.tema, t);
  document.documentElement.dataset['tema'] = t;
  const scuro = t === 'scuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scuro ? '#111317' : '#f5f1e8');
  alCambio?.();
}

// ---------- Colori (palette in stile giapponese, definite in styles.scss) ----------
export type Colori = 'indaco' | 'shu' | 'matcha' | 'ebicha' | 'seiji' | 'sakura' | 'feste';
export const TEMI_COLORE: { v: Colori; nome: string; sotto: string; tinta: string }[] = [
  { v: 'indaco', nome: 'Indaco', sotto: 'blu ai-iro', tinta: '#2b4c7e' },
  { v: 'shu', nome: 'Shu', sotto: 'vermiglio dei torii', tinta: '#c4502b' },
  { v: 'matcha', nome: 'Matcha', sotto: 'verde tè', tinta: '#5b7a2b' },
  { v: 'ebicha', nome: 'Ebicha', sotto: 'rosso vinaccia', tinta: '#7c3a46' },
  { v: 'seiji', nome: 'Seiji', sotto: 'verde celadon', tinta: '#2f7a72' },
  { v: 'sakura', nome: 'Sakura', sotto: 'rosa ciliegio', tinta: '#f2b6c6' },
  // Solo durante le feste (vedi controllaFeste): la tinta è metà abete e metà rosso
  { v: 'feste', nome: 'Feste', sotto: 'abete, rosso e oro', tinta: 'linear-gradient(135deg, #1f4a35 50%, #b0232f 50%)' },
];
const coloriSalvati = localStorage.getItem(CHIAVI_LOCALI.colori);
export const colori = signal<Colori>(TEMI_COLORE.find(t => t.v === coloriSalvati)?.v ?? 'indaco');

export function applicaColori(c: Colori) {
  colori.set(c);
  localStorage.setItem(CHIAVI_LOCALI.colori, c);
  document.documentElement.dataset['colori'] = c;
  alCambio?.();
}

// ---------- Tema delle feste ----------
// Dall'8 dicembre l'app passa da sola al tema delle feste, una volta per stagione: se poi si sceglie un altro tema in
// Impostazioni resta quello. Finite le feste (dopo il 6 gennaio) torna il tema di prima.

/** Vero se il tema delle feste l'ha appena messo questo telefono e non è stato ancora cambiato a mano. */
let festeAutomatiche = false;

const temaValido = (v: unknown): v is Colori => TEMI_COLORE.some(t => t.v === v);
/** Feste in cui il tema delle feste è già stato messo (salvate anche sull'account). */
export const stagioneFesteFatta = () => localStorage.getItem(CHIAVI_LOCALI.feste) ?? undefined;

/** Colori scelti a mano in Impostazioni: da qui in poi in questa stagione il tema non cambia più da solo. */
export function scegliColori(c: Colori) {
  festeAutomatiche = false;
  applicaColori(c);
}

/** Interruttore del tema delle feste in Impostazioni: acceso ricorda i colori di adesso, spento li rimette. */
export function usaTemaFeste(si: boolean) {
  if (si === (colori() === 'feste')) return;
  if (si) {
    localStorage.setItem(CHIAVI_LOCALI.coloriPrima, colori());
    scegliColori('feste');
  } else {
    const prima = localStorage.getItem(CHIAVI_LOCALI.coloriPrima);
    localStorage.removeItem(CHIAVI_LOCALI.coloriPrima);
    scegliColori(temaValido(prima) && prima !== 'feste' ? prima : 'indaco');
  }
}

/** Da chiamare all'apertura e a ogni cambio di giorno (oggi: AAAA-MM-GG). */
export function controllaFeste(oggi: string) {
  const stagione = stagioneFeste(oggi);
  if (stagione) {
    if (stagioneFesteFatta() === stagione) return;
    localStorage.setItem(CHIAVI_LOCALI.feste, stagione);
    if (colori() !== 'feste') {
      localStorage.setItem(CHIAVI_LOCALI.coloriPrima, colori());
      festeAutomatiche = true;
      applicaColori('feste');
    }
  } else if (colori() === 'feste') {
    const prima = localStorage.getItem(CHIAVI_LOCALI.coloriPrima);
    localStorage.removeItem(CHIAVI_LOCALI.coloriPrima);
    applicaColori(temaValido(prima) && prima !== 'feste' ? prima : 'indaco');
  }
}

/**
 * Colori arrivati dall'account al primo allineamento (stagioneAccount: feste in cui l'account ha già avuto il tema).
 * Se il tema delle feste l'ha appena messo questo telefono e l'account non l'ha ancora avuto, resta quello e i colori
 * dell'account diventano quelli da rimettere dopo le feste. A feste finite il tema delle feste dell'account non vale più.
 */
export function coloriDallAccount(c: string | undefined, stagioneAccount: string | undefined, oggi: string) {
  if (!temaValido(c)) return;
  const stagione = stagioneFeste(oggi);
  if (c === 'feste' && !stagione) return;
  if (stagione && stagioneAccount !== stagione && festeAutomatiche && c !== 'feste') {
    localStorage.setItem(CHIAVI_LOCALI.coloriPrima, c);
    return;
  }
  if (stagione && stagioneAccount === stagione) localStorage.setItem(CHIAVI_LOCALI.feste, stagione);
  applicaColori(c);
}

// ---------- Modalità: come si usa l'app ----------
/** completa = Insieme e Mese; insieme = solo le spese in comune; mese = solo il budget personale. */
export type Modalita = 'completa' | 'insieme' | 'mese';
export const MODALITA: readonly Modalita[] = ['completa', 'insieme', 'mese'];
export const modalitaValida = (v: unknown): v is Modalita => MODALITA.includes(v as Modalita);

const modalitaSalvata = localStorage.getItem(CHIAVI_LOCALI.modalita);
/** null = non ancora scelta: l'app chiede di sceglierla. */
export const modalita = signal<Modalita | null>(modalitaValida(modalitaSalvata) ? modalitaSalvata : null);

export function salvaModalita(m: Modalita) {
  localStorage.setItem(CHIAVI_LOCALI.modalita, m);
  modalita.set(m);
  alCambio?.();
}
