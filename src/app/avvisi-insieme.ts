import { computed, signal } from '@angular/core';
import { CHIAVI_LOCALI } from './utente';
import { SaldoCloud, SpesaCloud } from './comune';
import { quotaMia } from './models';
import { Novita } from './novita-insieme';

// Avvisi del browser quando l'altra persona aggiunge spese in comune. Niente server: li mostra l'app stessa
// quando riceve le novità (vedi novita-insieme.ts), quindi solo con Quadra aperta o appena messa in background.

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

const importoDi = (x: Novita) => x.coll === 'saldi' ? (x.d as SaldoCloud).importo : (x.d as SpesaCloud).totale;
const unisci = (...pezzi: (string | false | undefined)[]) => pezzi.filter(Boolean).join(' · ');

/**
 * Testi dell'avviso per le voci arrivate insieme (titolo e una riga di dettaglio, brevi per stare sul telefono).
 * Le rate dello stesso acquisto contano come una spesa sola, con la somma delle rate arrivate.
 * nome: il nome dell'altra persona; me: il mio uid, per dire chi ha pagato e quanto tocca a me.
 */
export function testoNovita(voci: Novita[], nome: string, me: string): { titolo: string; testo: string } {
  const acquisti = new Map<string, Novita[]>();
  for (const v of voci) {
    const k = v.d.rata?.gruppo ?? v.path;
    acquisti.set(k, [...(acquisti.get(k) ?? []), v]);
  }
  if (acquisti.size > 1) {
    const gruppi = [...acquisti.values()], n = gruppi.length;
    const rimborsi = gruppi.filter(g => g[0].coll === 'saldi' && (g[0].d as SaldoCloud).tipo !== 'acquisto').length;
    // Solo spese: il totale ha senso; con dentro dei rimborsi si dice quanti sono di ciascun tipo
    if (!rimborsi) return { titolo: `${nome} ha aggiunto ${n} spese in comune`, testo: `Totale ${euro.format(voci.reduce((t, x) => t + importoDi(x), 0))}` };
    const spese = n - rimborsi;
    return { titolo: `${nome} ha aggiunto ${n} voci in Insieme`,
             testo: unisci(spese > 0 && `${spese} ${spese === 1 ? 'spesa' : 'spese'}`, `${rimborsi} ${rimborsi === 1 ? 'rimborso' : 'rimborsi'}`) };
  }
  const [rate] = acquisti.values(), v = rate[0];
  const importo = rate.reduce((t, x) => t + importoDi(x), 0);
  const nota = v.d.nota, inRate = rate.length > 1 && `in ${rate.length} rate`;

  // Acquisto fatto tutto da una persona per l'altra: nella coppia è una spesa "tutta" (se l'ha segnato chi ha pagato)
  // o un saldo di tipo acquisto (se l'ha segnato chi l'ha ricevuto)
  const tutta = v.coll === 'spese' ? (v.d as SpesaCloud).divisione === 'tutta' : (v.d as SaldoCloud).tipo === 'acquisto';
  const pagatoDaMe = v.coll === 'spese' ? (v.d as SpesaCloud).pagatoDa === me : (v.d as SaldoCloud).da === me;
  if (tutta) {
    return pagatoDaMe
      ? { titolo: `${nome} ha segnato un tuo acquisto`, testo: unisci(euro.format(importo), nota, inRate) + ` — ti deve ${euro.format(importo)}` }
      : { titolo: `${nome} ha comprato per te`, testo: unisci(euro.format(importo), nota, inRate) };
  }
  if (v.coll === 'saldi') {
    // Rimborso: dato dall'altra persona, oppure segnato da lei come ricevuto da me
    return { titolo: pagatoDaMe ? `${nome} ha segnato il tuo rimborso di ${euro.format(importo)}` : `${nome} ti ha rimborsato ${euro.format(importo)}`,
             testo: unisci('Rimborso', nota, inRate) };
  }
  // Spesa divisa a metà: la mia parte se ha pagato l'altra persona, la sua se ho pagato io
  const s = v.d as SpesaCloud;
  const mia = rate.reduce((t, x) => t + quotaMia((x.d as SpesaCloud).totale, pagatoDaMe ? 'io' : 'altro'), 0);
  const coda = pagatoDaMe ? `ti deve ${euro.format(importo - mia)}` : `la tua parte ${euro.format(mia)}`;
  return { titolo: `${nome} ha aggiunto una spesa`, testo: `${unisci(s.categoriaNome || 'Spesa', euro.format(importo), nota, inRate)} — ${coda}` };
}

// ---------- Preferenza e permesso ----------

const scelto = signal(localStorage.getItem(CHIAVI_LOCALI.avvisiInsieme) === '1');
const supportate = () => 'Notification' in window && 'serviceWorker' in navigator;
const permesso = signal<NotificationPermission>(supportate() ? Notification.permission : 'denied');

/** Avvisi attivi: scelti nelle Impostazioni e permessi dal browser. */
export const avvisiAttivi = computed(() => scelto() && permesso() === 'granted');

/** Perché gli avvisi non si possono attivare; null se si può. */
export const motivoNoAvvisi = computed(() => {
  if (!supportate()) {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return ios ? 'Installa Quadra sulla schermata Home per ricevere gli avvisi' : 'Questo browser non mostra avvisi';
  }
  if (permesso() === 'denied') return 'Avvisi bloccati: riattivali dalle impostazioni del browser per questo sito';
  return null;
});

/** Accende o spegne gli avvisi. Il permesso si chiede solo qui, al tocco sull'interruttore. */
export async function scegliAvvisi(on: boolean) {
  if (on && supportate() && Notification.permission === 'default') permesso.set(await Notification.requestPermission());
  const attivi = on && permesso() === 'granted';
  if (attivi) localStorage.setItem(CHIAVI_LOCALI.avvisiInsieme, '1');
  else localStorage.removeItem(CHIAVI_LOCALI.avvisiInsieme);
  scelto.set(attivi);
}

/** Notifica del sistema, tramite il service worker (new Notification non funziona su Android). */
export async function mostraNotifica(titolo: string, testo: string) {
  try {
    const reg = await navigator.serviceWorker.ready;
    const icona = (f: string) => new URL('icons/' + f, document.baseURI).href;
    await reg.showNotification(titolo, {
      body: testo, tag: 'quadra-insieme', renotify: true, icon: icona('icon-192x192.png'), badge: icona('icon-96x96.png'),
      // Il service worker di Angular gestisce il tocco: porta in primo piano Quadra (o la apre su Insieme);
      // l'url è relativo alla cartella dell'app, quindi va bene anche con /kakebo/ su GitHub Pages
      data: { onActionClick: { default: { operation: 'focusLastFocusedOrOpen', url: '?tab=insieme' } } },
    } as NotificationOptions);
  } catch (e) { console.error('Avviso non mostrato', e); }
}
