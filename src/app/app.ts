import { Component, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { SwPush, SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ImpostazioniComponent } from './impostazioni.component';
import { applicaColori, applicaTema, colori, nomePartner, tema } from './utente';
import { AddExpenseComponent } from './add-expense.component';
import { SummaryComponent } from './summary.component';
import { HomeComponent } from './home.component';
import { StoricoComponent } from './storico.component';
import { InsiemeComponent } from './insieme.component';
import { account, avviaFirebase } from './account';
import { leggiInvitoDaUrl } from './coppia';
import { avviso, pronto } from './dati';
import { AccessoComponent } from './accesso.component';
import { chiudiEvidenza, numeroNovita, seguiNovita, segnaInsiemeVisto } from './novita-insieme';
import { avvisiAttivi, mostraNotifica, testoNovita } from './avvisi-insieme';

@Component({
  selector: 'app-root',
  imports: [HomeComponent, AddExpenseComponent, SummaryComponent, InsiemeComponent, StoricoComponent, ImpostazioniComponent, AccessoComponent],
  template: `
    <!-- I dati stanno sull'account: prima l'accesso con Google, poi l'app (appena i dati sono arrivati) -->
    @if (!pronto()) {
      <app-accesso [stato]="fase()" />
    } @else {
    <!-- Menu in cima alla pagina: scorre via con il contenuto, quindi non copre mai nulla -->
    <nav class="menu" aria-label="Sezioni" [style.--n]="voci.length">
      <span class="pillola" [class.nascosta]="tab() === AGGIUNGI"[style.transform]="'translateX(' + posPillola() * 100 + '%)'" aria-hidden="true"></span>
      @for (v of voci; track v.label; let i = $index) {
        <button type="button" [class.on]="tab() === i" [attr.aria-current]="tab() === i ? 'page' : null" (click)="vai(i)"
                [attr.aria-label]="i === INSIEME && numeroNovita() ? etichettaNovita() : null">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="v.icona" /></svg>
          <span>{{ v.label }}</span>
          @if (i === INSIEME && numeroNovita()) {
            <!-- Spese in comune aggiunte dall'altra persona e non ancora viste -->
            <b class="badge num" aria-hidden="true">{{ numeroNovita() > 9 ? '9+' : numeroNovita() }}</b>
          }
        </button>
      }
    </nav>

    <!-- Le pagine restano montate (solo nascoste) così i form non perdono ciò che si sta scrivendo -->
    <!-- Swipe a destra/sinistra per passare al tab vicino (vedi inizioTocco/fineTocco) -->
    <main [class.avanti]="verso() > 0" [class.indietro]="verso() < 0"
          (touchstart)="inizioTocco($event)" (touchmove)="muoviTocco($event)" (touchend)="fineTocco($event)" (touchcancel)="tocco = null">
      <section class="vista" [hidden]="tab() !== 0"><app-home (aggiungi)="apriAggiungi()" (mostraMese)="vai(1)" (apriInsieme)="vai(2)" /></section>
      <section class="vista" [hidden]="tab() !== 1"><app-summary /></section>
      <section class="vista" [hidden]="tab() !== 2"><app-insieme (aggiungi)="apriAggiungi(true)" /></section>
      <section class="vista" [hidden]="tab() !== 3"><app-storico (modifica)="vai(1)" /></section>
      <section class="vista" [hidden]="tab() !== 4"><app-impostazioni /></section>
      <!-- Aggiungi spesa: fuori dal menu, si apre dal bottone della Home o da Insieme (già "in comune") -->
      <section class="vista" [hidden]="tab() !== AGGIUNGI"><app-add-expense [comune]="aggiunta().comune" (salvata)="chiudiAggiungi()" /></section>
    </main>
    }`,
  styles: [`
    /* overflow-x:clip: niente di ciò che esce dai lati (es. animazioni) può allargare la pagina,
       altrimenti iPhone allarga la visuale e rimpicciolisce tutto. clip e non hidden: non crea un contenitore di scroll. */
    :host{display:block;padding-top:env(safe-area-inset-top);overflow-x:clip}
    main{padding-bottom:env(safe-area-inset-bottom)}
    /* Avvicina la prima sezione al menu (le pagine hanno già il loro margine superiore) */
    main ::ng-deep .page{padding-top:14px}
    .vista:not([hidden]){display:block;animation:entra .35s cubic-bezier(.2,.8,.3,1)}
    @keyframes entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    /* Cambiando tab la pagina entra dal lato verso cui ci si sposta, come se scorresse */
    main.avanti .vista:not([hidden]){animation-name:da-destra}
    main.indietro .vista:not([hidden]){animation-name:da-sinistra}
    @keyframes da-destra{from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:none}}
    @keyframes da-sinistra{from{opacity:0;transform:translateX(-28px)}to{opacity:1;transform:none}}

    /* Menu: binario chiaro con la pillola del tab attivo che scivola, come lo switch Mese/Totale */
    .menu{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);padding:4px;border-radius:20px;
          width:min(calc(100% - 32px),560px);box-sizing:border-box;margin:14px auto 0;
          background:var(--card);box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .pillola{position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 8px) / var(--n));border-radius:16px;background:var(--accento);
             box-shadow:0 6px 14px -8px color-mix(in srgb,var(--accento) 60%,transparent);transition:transform .42s cubic-bezier(.34,1.3,.5,1),opacity .25s}
    .pillola.nascosta{opacity:0}
    button{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0 6px;
           border:none;background:none;font:inherit;font-size:10px;font-weight:600;letter-spacing:0;white-space:nowrap;
           color:var(--muted);cursor:pointer;transition:color .3s;-webkit-tap-highlight-color:transparent}
    button:hover:not(.on){color:var(--ink)}
    button.on{color:var(--su-accento)}
    button:active svg{transform:scale(.88)}
    svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}
    /* Badge delle novità: sopra l'icona, staccato dal binario; sulla pillola i colori si invertono */
    .badge{position:absolute;top:1px;left:calc(50% + 4px);min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:999px;
           background:var(--accento);color:var(--su-accento);box-shadow:0 0 0 2px var(--card);
           font-size:10px;font-weight:700;line-height:16px;text-align:center;animation:badge .4s cubic-bezier(.34,1.5,.5,1)}
    button.on .badge{background:var(--su-accento);color:var(--accento);box-shadow:none}
    @keyframes badge{from{transform:scale(0)}}

    @media (prefers-reduced-motion:reduce){.vista:not([hidden]),.badge{animation:none}.pillola{transition:none}}
  `],
})
export class App {
  tab = signal(0);
  pronto = pronto;
  /** Cosa mostra la schermata prima dell'app. */
  fase = computed(() => account() === undefined ? 'collegamento' : account() ? 'caricamento' : 'accesso');

  voci = [
    { label: 'Home', icona: 'M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z' },
    { label: 'Mese', icona: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4' },
    { label: 'Insieme', icona: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6' },
    { label: 'Storico', icona: 'M5 20v-8M12 20V5M19 20v-5' },
    { label: 'Impostazioni', icona: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
  ];
  /** Aggiungi spesa è una pagina in più, dopo le voci del menu: si apre dal bottone della Home. */
  readonly AGGIUNGI = this.voci.length;
  readonly INSIEME = 2;

  numeroNovita = numeroNovita;
  etichettaNovita = computed(() => numeroNovita() === 1 ? 'Insieme, 1 spesa nuova' : `Insieme, ${numeroNovita()} spese nuove`);
  /** La pagina è in primo piano sul telefono (non in background). */
  private visibile = signal(document.visibilityState === 'visible');
  /** Posizione della pillola del menu: con Aggiungi aperta resta (nascosta) sull'ultima voce visitata,
   *  invece di finire in una sesta posizione che non esiste, fuori dal menu. */
  posPillola = linkedSignal<number, number>({
    source: this.tab,
    computation: (t, prima) => t < this.voci.length ? t : (prima?.value ?? 0),
  });

  private snack = inject(MatSnackBar);
  private sw = inject(SwUpdate);
  private swPush = inject(SwPush);

  constructor() {
    navigator.storage?.persist?.();

    // Schermata di avvio (in index.html): aspetta che il marchio abbia davvero finito di disegnarsi
    // (sul telefono l'animazione parte più tardi dell'apertura della pagina), una breve pausa, poi sfuma via
    afterNextRender(async () => {
      const avvio = document.getElementById('avvio');
      if (!avvio) return;
      const disegno = avvio.getAnimations({ subtree: true })
        .filter(a => (a as CSSAnimation).animationName !== 'avvio-sicurezza');
      await Promise.all(disegno.map(a => a.finished.catch(() => undefined)));
      setTimeout(() => {
        avvio.classList.add('via');
        document.documentElement.classList.remove('in-avvio');
        setTimeout(() => avvio.remove(), 450);
      }, disegno.length ? 350 : 150);
    });

    // Aperta da un link di invito a dividere le spese: va direttamente su Insieme, dove si accetta
    if (leggiInvitoDaUrl()) this.tab.set(2);
    // Aperta dal tocco su una notifica di Insieme (…/?tab=insieme): va su Insieme e toglie il parametro dall'indirizzo
    const url = new URL(location.href);
    if (url.searchParams.get('tab') === 'insieme') {
      this.tab.set(this.INSIEME);
      url.searchParams.delete('tab');
      history.replaceState(history.state, '', url.href);
    }

    // Firebase (account Google e dati) caricato dopo il primo disegno, per non rallentare l'apertura
    afterNextRender(() => { avviaFirebase().catch(e => console.error('Firebase non disponibile', e)); });

    // Messaggi dai moduli dei dati (per esempio: dati del telefono spostati sull'account)
    effect(() => {
      const testo = avviso();
      if (!testo) return;
      untracked(() => { avviso.set(null); this.snack.open(testo, 'OK', { duration: 5000 }); });
    });

    // Novità di Insieme: viste dopo qualche secondo su Insieme con l'app in primo piano (o uscendo da Insieme, vedi vai)
    document.addEventListener('visibilitychange', () => this.visibile.set(document.visibilityState === 'visible'));
    effect(onCleanup => {
      if (!pronto() || this.tab() !== this.INSIEME || !this.visibile() || !numeroNovita()) return;
      const t = setTimeout(segnaInsiemeVisto, 4000);
      onCleanup(() => clearTimeout(t));
    });
    // Avvisi per le novità di Insieme: su Insieme basta l'evidenza; con l'app aperta altrove uno snackbar (sempre:
    // è dentro l'app, non serve permesso); con l'app in background una notifica del sistema, se gli avvisi sono attivi
    seguiNovita(voci => {
      const visibile = document.visibilityState === 'visible';
      const scelta = visibile ? (this.tab() === this.INSIEME ? 'niente' : 'snackbar') : avvisiAttivi() ? 'notifica' : 'niente';
      if (location.hostname === 'localhost') {
        console.info(`Novità di Insieme (${voci.length}) → ${scelta}`, { visibile, tab: this.tab(), avvisiAttivi: avvisiAttivi() });
      }
      const t = testoNovita(voci, nomePartner() || 'Partner');
      if (scelta === 'notifica') mostraNotifica(t.titolo, t.testo);
      else if (scelta === 'snackbar') this.snack.open(t.breve, 'Vedi', { duration: 6000 }).onAction().subscribe(() => this.vai(this.INSIEME));
    });
    // In locale: quadraProva() nella console finge l'arrivo di spese dell'altra persona (vedi prova-avvisi.ts)
    if (location.hostname === 'localhost') import('./prova-avvisi').then(m => m.preparaProve());
    // Tocco sulla notifica con Quadra già aperta: il service worker la porta in primo piano, qui si apre Insieme
    if (this.swPush.isEnabled) this.swPush.notificationClicks.subscribe(() => this.vai(this.INSIEME));

    // Badge sull'icona dell'app installata, dove il telefono lo permette
    effect(() => {
      const n = numeroNovita();
      if (!('setAppBadge' in navigator)) return;
      (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => undefined);
    });

    // Tasto/gesto "indietro" del telefono con Aggiungi aperta: torna alla pagina di partenza invece di uscire dall'app
    window.addEventListener('popstate', () => {
      if (this.ignoraPop) { this.ignoraPop = false; return; }
      if (this.tab() === this.AGGIUNGI) this.vai(this.aggiunta().da, false);
    });

    // Tema salvato; in "automatico" aggiorna il colore della barra di sistema se il telefono cambia tema
    applicaTema(tema());
    applicaColori(colori());
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applicaTema(tema()));

    // Aggiornamenti della PWA. Il service worker cerca una versione nuova solo quando la pagina si carica, ma sul
    // telefono l'app di solito riprende dal background senza ricaricarsi: la cerca anche ogni volta che torna in primo
    // piano (al massimo ogni 10 minuti) e ogni ora. Quando è pronta lo snackbar resta finché non si tocca, e se un
    // altro snackbar lo ha coperto ricompare al ritorno nell'app.
    if (this.sw.isEnabled) {
      let pronta = false, ultimoControllo = Date.now();
      const proponi = () => this.snack.open('Nuova versione disponibile', 'Aggiorna').onAction().subscribe(() => location.reload());
      const controlla = () => {
        if (pronta || Date.now() - ultimoControllo < 10 * 60_000) return;
        ultimoControllo = Date.now();
        this.sw.checkForUpdate().catch(e => console.warn('Controllo aggiornamenti non riuscito', e));
      };
      this.sw.versionUpdates.pipe(filter(e => e.type === 'VERSION_READY')).subscribe(() => { pronta = true; proponi(); });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (pronta) proponi(); else controlla();
      });
      setInterval(controlla, 60 * 60_000);
      // Versione in cache rotta (file mancanti sul server): l'unica cosa sensata è ricaricare
      this.sw.unrecoverable.subscribe(() => location.reload());
    }
  }

  /** Direzione dell'ultimo cambio di tab: +1 verso destra, -1 verso sinistra (decide da che lato entra la pagina). */
  verso = signal(0);

  /** Cambia sezione e torna in cima, dove c'è il menu. */
  vai(i: number, sistemaCronologia = true) {
    if (i === this.tab()) return;
    // Uscendo da Aggiungi (con "← Home" o dal menu) toglie la voce aggiunta alla cronologia
    if (sistemaCronologia && this.tab() === this.AGGIUNGI && history.state?.aggiungi) {
      this.ignoraPop = true;
      history.back();
    }
    if (this.tab() === this.INSIEME) chiudiEvidenza();
    this.verso.set(Math.sign(i - this.tab()));
    this.tab.set(i);
    window.scrollTo({ top: 0 });
  }

  // ---- Aggiungi spesa ----
  private ignoraPop = false;

  /** Come è stata aperta Aggiungi: spesa in comune o no, e il tab a cui tornare. */
  aggiunta = signal({ comune: false, da: 0 });

  apriAggiungi(comune = false) {
    const da = this.tab() < this.voci.length ? this.tab() : 0;
    this.aggiunta.set({ comune, da });
    history.pushState({ aggiungi: true }, '');
    this.vai(this.AGGIUNGI);
  }

  /** Torna al tab da cui si era partiti (Insieme se aperta da lì, altrimenti Home). */
  chiudiAggiungi() { this.vai(this.aggiunta().da); }

  // ---- Swipe tra i tab ----
  /** Tocco in corso, se può diventare uno swipe; null se va ignorato. */
  tocco: { x: number; y: number; t: number } | null = null;

  inizioTocco(e: TouchEvent) {
    this.tocco = null;
    if (e.touches.length !== 1) return;
    const { clientX: x, clientY: y } = e.touches[0];
    // Vicino ai bordi lo swipe è del telefono (gesto "indietro" di Android/iOS)
    if (x < 24 || x > window.innerWidth - 24) return;
    if (!this.swipePermesso(e.target as Element)) return;
    this.tocco = { x, y, t: performance.now() };
  }

  muoviTocco(e: TouchEvent) {
    // Se nel frattempo è partito un trascinamento (riordino categorie), niente swipe
    if (this.tocco && document.querySelector('.cdk-drag-preview')) this.tocco = null;
    if (!this.tocco || e.touches.length !== 1) { this.tocco = null; return; }
    // Il gesto è chiaramente verticale: è uno scroll della pagina
    const dx = e.touches[0].clientX - this.tocco.x, dy = e.touches[0].clientY - this.tocco.y;
    if (Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx)) this.tocco = null;
  }

  fineTocco(e: TouchEvent) {
    const t = this.tocco;
    this.tocco = null;
    if (!t) return;
    const { clientX, clientY } = e.changedTouches[0];
    const dx = clientX - t.x, dy = clientY - t.y, durata = performance.now() - t.t;
    // Swipe: abbastanza lungo, soprattutto orizzontale e non troppo lento
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || durata > 700) return;
    // In Aggiungi lo swipe verso destra torna alla pagina di partenza, come un "indietro"
    if (this.tab() === this.AGGIUNGI) { if (dx > 0) this.chiudiAggiungi(); return; }
    const prossimo = this.tab() + (dx < 0 ? 1 : -1);
    if (prossimo >= 0 && prossimo < this.voci.length) this.vai(prossimo);
  }

  /**
   * Niente swipe nei campi di testo (lì il dito sposta il cursore), sulle maniglie di trascinamento e negli elementi
   * che scorrono di lato. I campi data invece sì: sono trasparenti sopra le pillole e servono solo ad aprire il calendario.
   */
  private swipePermesso(el: Element | null): boolean {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.matches('input:not([type=date]):not([type=month]), textarea, select, [contenteditable], .cdk-drag-handle, .no-swipe')) return false;
      const ox = getComputedStyle(n).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth) return false;
    }
    return true;
  }
}
