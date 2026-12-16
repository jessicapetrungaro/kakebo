import { Component, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { SwPush, SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ImpostazioniComponent } from './impostazioni.component';
import { Modalita, applicaColori, applicaTema, colori, controllaFeste, modalita, modalitaValida, nomePartner, salvaModalita, tema } from './utente';
import { AddExpenseComponent } from './add-expense.component';
import { SummaryComponent } from './summary.component';
import { HomeComponent } from './home.component';
import { StoricoComponent } from './storico.component';
import { StoricoInsiemeComponent } from './storico-insieme.component';
import { PeriodoService } from './periodo.service';
import { storicoInsieme } from './scelta-storico.component';
import { InsiemeComponent } from './insieme.component';
import { account, avviaFirebase } from './account';
import { leggiInvitoDaUrl } from './coppia';
import { avviso, datiUtente, pronto } from './dati';
import { AccessoComponent } from './accesso.component';
import { ModalitaComponent } from './modalita.component';
import { IntroComponent } from './intro.component';
import { accessoFinto, rivediModalita, simulazione } from './admin';
import { chiudiEvidenza, numeroNovita, seguiNovita, segnaInsiemeVisto } from './novita-insieme';
import { avvisiAttivi, mostraNotifica, testoNovita } from './avvisi-insieme';
import { IdTab, Voce, tabValido, vociDelMenu } from './menu';
import { AvvisoComponent, DatiAvviso } from './avviso.component';

@Component({
  selector: 'app-root',
  imports: [HomeComponent, AddExpenseComponent, SummaryComponent, InsiemeComponent, StoricoComponent, StoricoInsiemeComponent, ImpostazioniComponent, AccessoComponent, ModalitaComponent, IntroComponent],
  template: `
    <!-- I dati stanno sull'account: prima l'accesso (Google o email), poi l'app (appena i dati sono arrivati) -->
    @if (!pronto() || !avviata()) {
      <!-- Anche con i dati già pronti si aspetta la fine dell'animazione di avvio (logo e nome) -->
      <app-accesso [stato]="fase()" (avviata)="avviata.set(true)" />
    } @else if (simulazione(); as s) {
      <!-- Simulazione dal pannello Prove: le schermate prima dell'app con l'account collegato, senza accesso vero -->
      <app-accesso [stato]="s" [anteprima]="true" (entra)="accessoFinto()" (chiudi)="simulazione.set(null)" />
    } @else if (!modalita() || rivediModalita()) {
      <!-- Prima apertura (anche per gli account già esistenti): come usare l'app. Gli admin la rivedono dal pannello Prove -->
      <!-- @defer: la scelta e la guida si vedono una volta sola, il loro codice si scarica a parte solo quando servono -->
      @defer (on immediate) { <app-modalita [invito]="apertaDaInvito" (scelta)="scegliModalita($event)" /> }
    } @else if (intro(); as m) {
      <!-- Subito dopo la scelta: guida animata di come si usa la modalità scelta -->
      @defer (on immediate) { <app-intro [modalita]="m" (fine)="fineIntro()" /> }
    } @else {
    <!-- Menu in cima alla pagina: scorre via con il contenuto, quindi non copre mai nulla -->
    <nav class="menu" aria-label="Sezioni" [style.--n]="voci().length">
      <span class="pillola" [class.nascosta]="tab() === 'aggiungi'" [style.transform]="'translateX(' + posPillola() * 100 + '%)'" aria-hidden="true"></span>
      @for (v of voci(); track v.id) {
        <button type="button" [class.on]="tab() === v.id" [attr.aria-current]="tab() === v.id ? 'page' : null" (click)="vai(v.id)"
                [attr.aria-label]="v.id === 'insieme' && numeroNovita() ? etichettaNovita() : null">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="v.icona" /></svg>
          <span>{{ v.label }}</span>
          @if (v.id === 'insieme' && numeroNovita()) {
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
      <!-- Le pagine fuori dal menu della modalità restano montate ma non si raggiungono (tab non le può valere) -->
      <section class="vista" [hidden]="tab() !== 'home'"><app-home (aggiungi)="apriAggiungi()" (mostraMese)="vai('mese')" (apriInsieme)="vai('insieme')" /></section>
      <section class="vista" [hidden]="tab() !== 'mese'"><app-summary (aggiungi)="apriAggiungi()" /></section>
      <section class="vista" [hidden]="tab() !== 'insieme'"><app-insieme (aggiungi)="apriAggiungi(true)" /></section>
      <!-- Storico: in Solo Insieme quello delle spese in comune; in Insieme e Mese si sceglie con lo switch nella prima card (scelta-storico) -->
      <!-- Storico e Impostazioni non si vedono all'apertura: il loro codice si scarica a parte (@defer), appena il
           telefono è libero (on idle) o subito se si apre prima il tab. Poi restano montate come le altre -->
      <section class="vista" [hidden]="tab() !== 'storico'">
        @if (modalita() === 'insieme' || storicoInsieme()) {
          @defer (on idle; when tab() === 'storico') { <app-storico-insieme (apriMese)="apriInsieme($event)" /> }
        } @else {
          @defer (on idle; when tab() === 'storico') { <app-storico (modifica)="vai('mese')" /> }
        }
      </section>
      <section class="vista" [hidden]="tab() !== 'impostazioni'">
        @defer (on idle; when tab() === 'impostazioni') { <app-impostazioni /> }
      </section>
      <!-- Aggiungi spesa: fuori dal menu, si apre dal bottone della Home, dal "+" del Mese o da Insieme (già "in comune") -->
      <section class="vista" [hidden]="tab() !== 'aggiungi'"><app-add-expense [comune]="aggiunta().comune" (salvata)="chiudiAggiungi()" /></section>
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
           border:none;background:none;font:inherit;font-size:0.625rem;font-weight:600;letter-spacing:0;white-space:nowrap;
           color:var(--muted);cursor:pointer;transition:color .3s;-webkit-tap-highlight-color:transparent}
    button:hover:not(.on){color:var(--ink)}
    button.on{color:var(--su-accento)}
    button:active svg{transform:scale(.88)}
    svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}
    /* Badge delle novità: sopra l'icona, staccato dal binario; sulla pillola i colori si invertono */
    .badge{position:absolute;top:1px;left:calc(50% + 4px);min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:999px;
           background:var(--accento);color:var(--su-accento);box-shadow:0 0 0 2px var(--card);
           font-size:0.625rem;font-weight:700;line-height:16px;text-align:center;animation:badge .4s cubic-bezier(.34,1.5,.5,1)}
    button.on .badge{background:var(--su-accento);color:var(--accento);box-shadow:none}
    @keyframes badge{from{transform:scale(0)}}

    @media (prefers-reduced-motion:reduce){.vista:not([hidden]),.badge{animation:none}.pillola{transition:none}}
  `],
})
export class App {
  private periodo = inject(PeriodoService);
  pronto = pronto;
  modalita = modalita;
  rivediModalita = rivediModalita;
  simulazione = simulazione;
  accessoFinto = accessoFinto;
  /** Animazione di avvio della schermata di accesso finita (una volta per apertura dell'app). */
  avviata = signal(false);
  /** Cosa mostra la schermata prima dell'app (l'avvio con logo e nome c'è comunque, vedi AccessoComponent). */
  fase = computed(() => account() === undefined ? 'collegamento' : account() ? 'caricamento' : 'accesso');

  /** Voci del menu, in base alla modalità (vedi menu.ts). */
  voci = computed(() => vociDelMenu(modalita()));
  /** Pagina mostrata: se cambiando modalità sparisce dal menu, si passa alla prima voce del nuovo menu. */
  tab = linkedSignal<Voce[], IdTab>({
    source: this.voci,
    computation: (voci, prima) => tabValido(prima?.value ?? voci[0].id, voci),
  });
  /** Posizione nel menu (Aggiungi viene dopo l'ultima voce): serve per pillola, swipe e verso dell'animazione. */
  private posizione = (id: IdTab) => id === 'aggiungi' ? this.voci().length : this.voci().findIndex(v => v.id === id);

  numeroNovita = numeroNovita;
  etichettaNovita = computed(() => numeroNovita() === 1 ? 'Insieme, 1 spesa nuova' : `Insieme, ${numeroNovita()} spese nuove`);
  /** La pagina è in primo piano sul telefono (non in background). */
  private visibile = signal(document.visibilityState === 'visible');
  /** Posizione della pillola del menu: con Aggiungi aperta resta (nascosta) sull'ultima voce visitata,
   *  invece di finire in una sesta posizione che non esiste, fuori dal menu. */
  posPillola = linkedSignal<number, number>({
    source: () => this.posizione(this.tab()),
    computation: (p, prima) => p < this.voci().length ? p : (prima?.value ?? 0),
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
      // Nelle feste (classe messa da index.html) la pausa è più lunga, per leggere "Buone feste"
      const pausa = !disegno.length ? 150 : document.documentElement.classList.contains('feste') ? 900 : 350;
      setTimeout(() => {
        avvio.classList.add('via');
        document.documentElement.classList.remove('in-avvio');
        setTimeout(() => avvio.remove(), 450);
      }, pausa);
    });

    // Aperta da un link di invito a dividere le spese: va direttamente su Insieme, dove si accetta
    // (in Solo Mese no: si chiede se passare a Insieme e Mese, vedi sotto)
    this.daInvito = this.apertaDaInvito = leggiInvitoDaUrl();
    if (this.daInvito) this.tab.set(tabValido('insieme', this.voci()));
    // Aperta dal tocco su una notifica di Insieme (…/?tab=insieme): va su Insieme e toglie il parametro dall'indirizzo
    const url = new URL(location.href);
    if (url.searchParams.get('tab') === 'insieme') {
      this.tab.set(tabValido('insieme', this.voci()));
      url.searchParams.delete('tab');
      history.replaceState(history.state, '', url.href);
    }

    // Firebase (account e dati) caricato dopo il primo disegno, per non rallentare l'apertura
    afterNextRender(() => { avviaFirebase().catch(e => console.error('Firebase non disponibile', e)); });

    // Modalità già scelta su un altro telefono: la applica appena arrivano le preferenze dell'account, anche dalla
    // cache, senza aspettare l'allineamento con il server (vedi allineaPreferenze), così la scelta non compare per un attimo
    effect(() => {
      const m = datiUtente()?.preferenze?.modalita;
      if (!untracked(modalita) && modalitaValida(m)) untracked(() => salvaModalita(m));
    });

    // Link di invito aperto in Solo Mese (anche scelta subito dopo l'apertura): chiede se passare a Insieme e Mese.
    // L'invito resta salvato: se non si passa ora, si ritrova in Insieme cambiando modalità da Impostazioni.
    effect(() => {
      if (!pronto() || modalita() !== 'mese' || !this.daInvito) return;
      this.daInvito = false;
      untracked(() => this.snack.open('Hai ricevuto un invito a dividere le spese. Passi a Insieme e Mese?', 'Sì', { duration: 15000 })
        .onAction().subscribe(() => { salvaModalita('completa'); this.vai('insieme'); }));
    });

    // Messaggi dai moduli dei dati (per esempio: dati del telefono spostati sull'account)
    effect(() => {
      const testo = avviso();
      if (!testo) return;
      untracked(() => { avviso.set(null); this.snack.open(testo, 'OK', { duration: 5000 }); });
    });

    // Novità di Insieme: viste dopo qualche secondo su Insieme con l'app in primo piano (o uscendo da Insieme, vedi vai)
    document.addEventListener('visibilitychange', () => this.visibile.set(document.visibilityState === 'visible'));
    effect(onCleanup => {
      if (!pronto() || this.tab() !== 'insieme' || !this.visibile() || !numeroNovita()) return;
      const t = setTimeout(segnaInsiemeVisto, 4000);
      onCleanup(() => clearTimeout(t));
    });
    // Avvisi per le novità di Insieme: su Insieme basta l'evidenza; con l'app aperta altrove uno snackbar (sempre:
    // è dentro l'app, non serve permesso); con l'app in background una notifica del sistema, se gli avvisi sono attivi
    // In Solo Mese niente avvisi: le novità restano registrate e ricompaiono tornando a Insieme e Mese
    seguiNovita(voci => {
      if (modalita() === 'mese') return;
      const visibile = document.visibilityState === 'visible';
      const scelta = visibile ? (this.tab() === 'insieme' ? 'niente' : 'snackbar') : avvisiAttivi() ? 'notifica' : 'niente';
      if (location.hostname === 'localhost') {
        console.info(`Novità di Insieme (${voci.length}) → ${scelta}`, { visibile, tab: this.tab(), avvisiAttivi: avvisiAttivi() });
      }
      const t = testoNovita(voci, nomePartner() || 'Partner', account()?.uid ?? '');
      if (scelta === 'notifica') mostraNotifica(t.titolo, t.testo);
      else if (scelta === 'snackbar') {
        // Avviso a due righe con l'icona di Insieme (gli altri messaggi restano snackbar semplici)
        this.snack.openFromComponent(AvvisoComponent, { data: { ...t, azione: 'Vedi' } satisfies DatiAvviso, duration: 6000, announcementMessage: `${t.titolo}. ${t.testo}` })
          .onAction().subscribe(() => this.vai('insieme'));
      }
    });
    // In locale: quadraProva() nella console finge l'arrivo di spese dell'altra persona (vedi prova-avvisi.ts)
    if (location.hostname === 'localhost') import('./prova-avvisi').then(m => m.preparaProve());
    // Tocco sulla notifica con Quadra già aperta: il service worker la porta in primo piano, qui si apre Insieme
    if (this.swPush.isEnabled) this.swPush.notificationClicks.subscribe(() => this.vai('insieme'));

    // Badge sull'icona dell'app installata, dove il telefono lo permette
    effect(() => {
      const n = modalita() === 'mese' ? 0 : numeroNovita();
      if (!('setAppBadge' in navigator)) return;
      (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => undefined);
    });

    // Tasto/gesto "indietro" del telefono con Aggiungi aperta: torna alla pagina di partenza invece di uscire dall'app
    window.addEventListener('popstate', () => {
      if (this.ignoraPop) { this.ignoraPop = false; return; }
      if (this.tab() === 'aggiungi') this.vai(this.aggiunta().da, false);
    });

    // Tema salvato; in "automatico" aggiorna il colore della barra di sistema se il telefono cambia tema
    applicaTema(tema());
    applicaColori(colori());
    // Dall'8 dicembre il tema delle feste, una volta per stagione; dopo il 6 gennaio torna quello di prima
    effect(() => {
      const oggi = this.periodo.oggi();
      untracked(() => controllaFeste(oggi));
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applicaTema(tema()));

    // Aggiornamenti della PWA. Il service worker cerca una versione nuova solo quando la pagina si carica, ma sul
    // telefono l'app di solito riprende dal background senza ricaricarsi: la cerca anche ogni volta che torna in primo
    // piano (al massimo ogni 10 minuti) e ogni ora. Quando è pronta lo snackbar resta finché non si tocca, e se un
    // altro snackbar lo ha coperto ricompare al ritorno nell'app.
    if (this.sw.isEnabled) {
      let pronta = false, ultimoControllo = Date.now();
      const proponi = () => this.snack.open('Nuova versione disponibile', 'Aggiorna', { duration: 0 }).onAction().subscribe(() => location.reload());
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

  /** Prima scelta della modalità. Se l'app è stata aperta da un invito il tab è già Insieme (vedi il costruttore). */
  scegliModalita(m: Modalita) {
    salvaModalita(m);
    rivediModalita.set(false);
    this.intro.set(m);
    window.scrollTo({ top: 0 });
  }

  /**
   * Guida da mostrare dopo la scelta della modalità. Solo in memoria: compare quando la scelta si fa qui
   * (non se la modalità arriva dall'account, già scelta su un altro telefono).
   */
  intro = signal<Modalita | null>(null);

  fineIntro() {
    this.intro.set(null);
    // Si comincia dalla prima pagina del menu (rifacendo la scelta dal pannello Prove si era in Impostazioni);
    // aperta da un invito resta su Insieme
    if (!this.apertaDaInvito) this.tab.set(this.voci()[0].id);
    window.scrollTo({ top: 0 });
  }

  /** Aperta da un link di invito, non ancora gestito. */
  private daInvito = false;
  /** Come daInvito, ma non si azzera: nella scelta della modalità salta la domanda «dividi delle spese?». */
  apertaDaInvito = false;

  /** Direzione dell'ultimo cambio di tab: +1 verso destra, -1 verso sinistra (decide da che lato entra la pagina). */
  verso = signal(0);

  /** Cambia sezione e torna in cima, dove c'è il menu. Una pagina che non è nel menu della modalità viene ignorata. */
  vai(id: IdTab, sistemaCronologia = true) {
    id = tabValido(id, this.voci());
    if (id === this.tab()) return;
    // Uscendo da Aggiungi (con "← Home" o dal menu) toglie la voce aggiunta alla cronologia
    if (sistemaCronologia && this.tab() === 'aggiungi' && history.state?.aggiungi) {
      this.ignoraPop = true;
      history.back();
    }
    // Lo stesso per la sottopagina di Impostazioni: Impostazioni riceve il popstate e torna alla pagina principale
    if (sistemaCronologia && this.tab() === 'impostazioni' && history.state?.sottopagina) {
      this.ignoraPop = true;
      history.back();
    }
    if (this.tab() === 'insieme') chiudiEvidenza();
    this.verso.set(Math.sign(this.posizione(id) - this.posizione(this.tab())));
    this.tab.set(id);
    window.scrollTo({ top: 0 });
  }

  // ---- Aggiungi spesa ----
  private ignoraPop = false;

  /** Come è stata aperta Aggiungi: spesa in comune o no, e il tab a cui tornare. */
  aggiunta = signal<{ comune: boolean; da: IdTab }>({ comune: false, da: 'home' });

  apriAggiungi(comune = false) {
    const da = this.tab() === 'aggiungi' ? this.voci()[0].id : this.tab();
    this.aggiunta.set({ comune, da });
    history.pushState({ aggiungi: true }, '');
    this.vai('aggiungi');
  }

  /** In Insieme e Mese: lo Storico mostra le spese in comune invece di quello personale (switch in scelta-storico). */
  storicoInsieme = storicoInsieme;

  /** Dallo Storico delle spese in comune: apre Insieme sul mese scelto. */
  apriInsieme(mese: string) {
    this.periodo.meseInsieme.set(mese);
    this.vai('insieme');
  }

  /** Torna al tab da cui si era partiti (se nel frattempo è sparito dal menu, vai va sulla prima voce). */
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
    if (this.tab() === 'aggiungi') { if (dx > 0) this.chiudiAggiungi(); return; }
    const prossimo = this.voci()[this.posizione(this.tab()) + (dx < 0 ? 1 : -1)];
    if (prossimo) this.vai(prossimo.id);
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
