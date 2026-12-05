import { Injectable, Signal, computed, effect, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { from, switchMap } from 'rxjs';
import { liveQuery } from 'dexie';
import { assicuraMese } from './db';

/**
 * Data corrente condivisa da tutta l'app. Si aggiorna ogni minuto e quando l'app
 * torna in primo piano, così una PWA rimasta aperta passa da sola al nuovo giorno/mese.
 */
@Injectable({ providedIn: 'root' })
export class PeriodoService {
  private adesso = signal(new Date());

  /** AAAA-MM-GG; i computed su stringhe notificano solo quando il valore cambia davvero. */
  oggi = computed(() => this.adesso().toLocaleDateString('sv-SE'));
  meseCorrente = computed(() => this.oggi().slice(0, 7));
  /** Saluto secondo l'ora: notte 0–5, mattina 5–13, pomeriggio 13–18, sera 18–24. */
  saluto = computed(() => salutoPerOra(this.adesso().getHours()));

  /** Mese mostrato nella pagina Mese; torna al mese corrente quando questo cambia. */
  meseSelezionato = linkedSignal(() => this.meseCorrente());

  constructor() {
    const aggiorna = () => this.adesso.set(new Date());
    setInterval(aggiorna, 60_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) aggiorna(); });
    window.addEventListener('focus', aggiorna);
    window.addEventListener('pageshow', aggiorna);

    // A ogni nuovo mese prepara le impostazioni copiandole dal mese precedente
    effect(() => { assicuraMese(this.meseCorrente()); });
  }
}

/** Esegue una query Dexie dal vivo, rieseguendola quando cambia la chiave (es. il mese). */
export function liveSignal<K, T>(chiave: Signal<K>, query: (k: K) => Promise<T>, iniziale: T): Signal<T> {
  return toSignal(
    toObservable(chiave).pipe(switchMap(k => from(liveQuery(() => query(k))))),
    { initialValue: iniziale });
}

export function salutoPerOra(ora: number): string {
  if (ora < 5) return 'Buona notte';
  if (ora < 13) return 'Buongiorno';
  if (ora < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}
