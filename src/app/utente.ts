import { signal } from '@angular/core';
import { FaseFeste, faseFeste, stagioneFeste } from './feste';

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
  /** Come feste, per il tema di Capodanno (dal 31 dicembre). */
  capodanno: 'kakebo-capodanno',
  /** Colori scelti prima del tema delle feste, da rimettere quando le feste finiscono. */
  coloriPrima: 'kakebo-colori-prima',
  /** Uid dell'account a cui appartengono nome, partner e modalità salvati sul telefono (vedi preferenzeDellAccount). */
  account: 'kakebo-account' } as const;

// Nome, partner, tema, colori e modalità vengono salvati anche sull'account (vedi dati-cloud.ts); sul telefono restano
// per applicare subito tema e colori all'apertura, prima ancora dell'accesso.
let alCambio: (() => void) | undefined;
/** Chiama fn a ogni modifica di nome, partner, tema, colori o modalità. */
export function seguiPreferenze(fn: () => void) { alCambio = fn; }

/** Da aggiornare a ogni pubblicazione: compare in Impostazioni → Info. */
export const VERSIONE_APP = '2.14.1';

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
export type Colori = 'indaco' | 'shu' | 'matcha' | 'ebicha' | 'seiji' | 'sakura' | 'feste' | 'capodanno';
export const TEMI_COLORE: { v: Colori; nome: string; sotto: string; tinta: string }[] = [
  { v: 'indaco', nome: 'Indaco', sotto: 'blu ai-iro', tinta: '#2b4c7e' },
  { v: 'shu', nome: 'Shu', sotto: 'vermiglio dei torii', tinta: '#c4502b' },
  { v: 'matcha', nome: 'Matcha', sotto: 'verde tè', tinta: '#5b7a2b' },
  { v: 'ebicha', nome: 'Ebicha', sotto: 'rosso vinaccia', tinta: '#7c3a46' },
  { v: 'seiji', nome: 'Seiji', sotto: 'verde celadon', tinta: '#2f7a72' },
  { v: 'sakura', nome: 'Sakura', sotto: 'rosa ciliegio', tinta: '#f2b6c6' },
  // Solo durante le feste, ciascuno nella sua fase (vedi controllaFeste): non sono fra i pallini di Impostazioni
  { v: 'feste', nome: 'Feste', sotto: 'abete, rosso e oro', tinta: 'linear-gradient(135deg, #1f4a35 50%, #b0232f 50%)' },
  { v: 'capodanno', nome: 'Capodanno', sotto: 'blu notte e oro', tinta: 'linear-gradient(135deg, #1b2a4e 50%, #c9a24a 50%)' },
];
const coloriSalvati = localStorage.getItem(CHIAVI_LOCALI.colori);
export const colori = signal<Colori>(TEMI_COLORE.find(t => t.v === coloriSalvati)?.v ?? 'indaco');

export function applicaColori(c: Colori) {
  colori.set(c);
  localStorage.setItem(CHIAVI_LOCALI.colori, c);
  document.documentElement.dataset['colori'] = c;
  alCambio?.();
}

// ---------- Temi delle feste ----------
// Le feste hanno due temi, messi da soli una volta per stagione: "Feste" dall'8 dicembre e "Capodanno" dal 31 dicembre.
// Se poi si sceglie un altro tema in Impostazioni resta quello fino alla fase successiva. Finite le feste (dopo il
// 6 gennaio) tornano i colori di prima.

/** Il tema di ciascuna fase delle feste. */
export const TEMA_DELLA_FASE: Record<FaseFeste, Colori> = { natale: 'feste', capodanno: 'capodanno' };
/** Vero per i temi che esistono solo durante le feste. */
export const temaDelleFeste = (c: unknown) => c === 'feste' || c === 'capodanno';
const chiaveFase = (f: FaseFeste) => (f === 'natale' ? CHIAVI_LOCALI.feste : CHIAVI_LOCALI.capodanno);

/** Vero se il tema della fase l'ha appena messo questo telefono e non è stato ancora cambiato a mano. */
let festeAutomatiche = false;

const temaValido = (v: unknown): v is Colori => TEMI_COLORE.some(t => t.v === v);
/** Feste (anno del loro dicembre) in cui il tema della fase è già stato messo (salvate anche sull'account). */
export const faseFatta = (f: FaseFeste) => localStorage.getItem(chiaveFase(f)) ?? undefined;

/** Colori scelti a mano in Impostazioni: da qui in poi, in questa fase, il tema non cambia più da solo. */
export function scegliColori(c: Colori) {
  festeAutomatiche = false;
  applicaColori(c);
}

/** Mette un tema delle feste, ricordando i colori scelti prima (se non sono già quelli di un tema delle feste). */
function mettiTemaDelleFeste(c: Colori) {
  if (!temaDelleFeste(colori())) localStorage.setItem(CHIAVI_LOCALI.coloriPrima, colori());
  applicaColori(c);
}

/** Rimette i colori scelti prima delle feste. */
function rimettiColoriDiPrima() {
  const prima = localStorage.getItem(CHIAVI_LOCALI.coloriPrima);
  localStorage.removeItem(CHIAVI_LOCALI.coloriPrima);
  applicaColori(temaValido(prima) && !temaDelleFeste(prima) ? prima : 'indaco');
}

/** Interruttore del tema della fase in Impostazioni: acceso ricorda i colori di adesso, spento li rimette. */
export function usaTemaFeste(si: boolean, fase: FaseFeste) {
  const c = TEMA_DELLA_FASE[fase];
  if (si === (colori() === c)) return;
  festeAutomatiche = false;
  if (si) mettiTemaDelleFeste(c);
  else rimettiColoriDiPrima();
}

/** Da chiamare all'apertura e a ogni cambio di giorno (oggi: AAAA-MM-GG). */
export function controllaFeste(oggi: string) {
  const fase = faseFeste(oggi), stagione = stagioneFeste(oggi);
  if (fase && stagione) {
    if (faseFatta(fase) === stagione) return;
    localStorage.setItem(chiaveFase(fase), stagione);
    if (colori() !== TEMA_DELLA_FASE[fase]) {
      festeAutomatiche = true;
      mettiTemaDelleFeste(TEMA_DELLA_FASE[fase]);
    }
  } else if (temaDelleFeste(colori())) {
    rimettiColoriDiPrima();
  }
}

/**
 * Colori arrivati dall'account al primo allineamento (fatte: feste in cui l'account ha già avuto il tema di ciascuna
 * fase). Se il tema della fase l'ha appena messo questo telefono e l'account non l'ha ancora avuto, resta quello e i
 * colori dell'account diventano quelli da rimettere dopo le feste. Un tema delle feste fuori dalla sua fase non vale più.
 */
export function coloriDallAccount(c: string | undefined, fatte: { feste?: string; capodanno?: string }, oggi: string) {
  if (!temaValido(c)) return;
  const fase = faseFeste(oggi), stagione = stagioneFeste(oggi);
  if (temaDelleFeste(c) && (!fase || c !== TEMA_DELLA_FASE[fase])) return;
  if (fase && stagione) {
    const fattaSullAccount = (fase === 'natale' ? fatte.feste : fatte.capodanno) === stagione;
    if (!fattaSullAccount && festeAutomatiche && !temaDelleFeste(c)) {
      localStorage.setItem(CHIAVI_LOCALI.coloriPrima, c);
      return;
    }
    if (fattaSullAccount) localStorage.setItem(chiaveFase(fase), stagione);
  }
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

// ---------- Cambio di account ----------
/**
 * Chiamata quando entra un account. Nome, partner e modalità sul telefono sono dell'ultimo account entrato:
 * se entra un account diverso si tolgono, così non finiscono nelle sue preferenze (le sue arrivano dall'account).
 * Tema e colori restano: sono l'aspetto del telefono. Senza uid salvato (versioni fino alla 2.14) le preferenze
 * restano a chi entra. Non avvisa alCambio: le preferenze del nuovo account si scrivono al primo allineamento.
 */
export function preferenzeDellAccount(uid: string) {
  const prima = localStorage.getItem(CHIAVI_LOCALI.account);
  localStorage.setItem(CHIAVI_LOCALI.account, uid);
  if (prima === null || prima === uid) return;
  for (const k of [CHIAVI_LOCALI.nome, CHIAVI_LOCALI.partner, CHIAVI_LOCALI.modalita]) localStorage.removeItem(k);
  nomeUtente.set('');
  nomePartner.set('');
  modalita.set(null);
}
