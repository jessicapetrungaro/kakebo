import { signal } from '@angular/core';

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
  modalita: 'kakebo-modalita' } as const;

// Nome, partner, tema, colori e modalità vengono salvati anche sull'account Google (vedi dati-cloud.ts); sul telefono restano
// per applicare subito tema e colori all'apertura, prima ancora dell'accesso.
let alCambio: (() => void) | undefined;
/** Chiama fn a ogni modifica di nome, partner, tema, colori o modalità. */
export function seguiPreferenze(fn: () => void) { alCambio = fn; }

/** Da aggiornare a ogni pubblicazione: compare in Impostazioni → Info. */
export const VERSIONE_APP = '2.8.10';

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
export type Colori = 'indaco' | 'shu' | 'matcha' | 'ebicha' | 'seiji' | 'sakura';
export const TEMI_COLORE: { v: Colori; nome: string; sotto: string; tinta: string }[] = [
  { v: 'indaco', nome: 'Indaco', sotto: 'blu ai-iro', tinta: '#2b4c7e' },
  { v: 'shu', nome: 'Shu', sotto: 'vermiglio dei torii', tinta: '#c4502b' },
  { v: 'matcha', nome: 'Matcha', sotto: 'verde tè', tinta: '#5b7a2b' },
  { v: 'ebicha', nome: 'Ebicha', sotto: 'rosso vinaccia', tinta: '#7c3a46' },
  { v: 'seiji', nome: 'Seiji', sotto: 'verde celadon', tinta: '#2f7a72' },
  { v: 'sakura', nome: 'Sakura', sotto: 'rosa ciliegio', tinta: '#f2b6c6' },
];
const coloriSalvati = localStorage.getItem(CHIAVI_LOCALI.colori);
export const colori = signal<Colori>(TEMI_COLORE.find(t => t.v === coloriSalvati)?.v ?? 'indaco');

export function applicaColori(c: Colori) {
  colori.set(c);
  localStorage.setItem(CHIAVI_LOCALI.colori, c);
  document.documentElement.dataset['colori'] = c;
  alCambio?.();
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
