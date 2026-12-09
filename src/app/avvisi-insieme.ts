import { computed, signal } from '@angular/core';
import { CHIAVI_LOCALI } from './utente';
import { SaldoCloud, SpesaCloud } from './comune';
import { Novita } from './novita-insieme';

// Avvisi del browser quando l'altra persona aggiunge spese in comune. Niente server: li mostra l'app stessa
// quando riceve le novità (vedi novita-insieme.ts), quindi solo con Quadra aperta o appena messa in background.

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

/**
 * Testi dell'avviso per le voci arrivate insieme. Le rate dello stesso acquisto contano come una spesa sola.
 * nome: il nome dell'altra persona.
 */
export function testoNovita(voci: Novita[], nome: string): { titolo: string; testo: string; breve: string } {
  const acquisti = new Map<string, Novita[]>();
  for (const v of voci) {
    const k = v.d.rata?.gruppo ?? v.path;
    acquisti.set(k, [...(acquisti.get(k) ?? []), v]);
  }
  if (acquisti.size > 1) {
    const t = `${nome} ha aggiunto ${acquisti.size} spese`;
    return { titolo: 'Nuove spese in Insieme', testo: t, breve: t };
  }
  const [rate] = acquisti.values(), v = rate[0];
  // Un acquisto a rate: la somma delle rate arrivate
  const importo = rate.reduce((t, x) => t + (x.coll === 'saldi' ? (x.d as SaldoCloud).importo : (x.d as SpesaCloud).totale), 0);
  const coda = (v.d.nota ? ` · ${v.d.nota}` : '') + (rate.length > 1 ? ` · in ${rate.length} rate` : '');
  if (v.coll === 'saldi') {
    const r = v.d as SaldoCloud;
    if (r.tipo === 'acquisto') {
      return { titolo: 'Nuovo acquisto in Insieme', testo: `${nome}: acquisto per te ${euro.format(importo)}${coda}`, breve: `${nome} ha aggiunto un acquisto` };
    }
    // Rimborso: dato da chi l'ha segnato, oppure segnato da lui come ricevuto da me
    const t = r.da === r.creataDa ? `${nome} ti ha rimborsato ${euro.format(importo)}` : `${nome} ha segnato il tuo rimborso di ${euro.format(importo)}`;
    return { titolo: 'Nuovo rimborso in Insieme', testo: t + coda, breve: t };
  }
  const s = v.d as SpesaCloud;
  return { titolo: 'Nuova spesa in Insieme', testo: `${nome}: ${s.categoriaNome || 'Spesa'} ${euro.format(importo)}${coda}`,
           breve: `${nome} ha aggiunto una spesa` };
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
