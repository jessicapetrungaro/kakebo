import { Component, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ImpostazioniComponent } from './impostazioni.component';
import { applicaColori, applicaTema, colori, tema } from './utente';
import { AddExpenseComponent } from './add-expense.component';
import { SummaryComponent } from './summary.component';
import { HomeComponent } from './home.component';
import { StoricoComponent } from './storico.component';
import { InsiemeComponent } from './insieme.component';

@Component({
  selector: 'app-root',
  imports: [HomeComponent, AddExpenseComponent, SummaryComponent, InsiemeComponent, StoricoComponent, ImpostazioniComponent],
  template: `
    <!-- Menu in cima alla pagina: scorre via con il contenuto, quindi non copre mai nulla -->
    <nav class="menu" aria-label="Sezioni" [style.--n]="voci.length">
      <span class="pillola" [style.transform]="'translateX(' + tab() * 100 + '%)'" aria-hidden="true"></span>
      @for (v of voci; track v.label; let i = $index) {
        <button type="button" [class.on]="tab() === i" [attr.aria-current]="tab() === i ? 'page' : null" (click)="vai(i)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="v.icona" /></svg>
          <span>{{ v.label }}</span>
        </button>
      }
    </nav>

    <!-- Le pagine restano montate (solo nascoste) così i form non perdono ciò che si sta scrivendo -->
    <main>
      <section class="vista" [hidden]="tab() !== 0"><app-home (aggiungi)="vai(1)" (mostraMese)="vai(2)" /></section>
      <section class="vista" [hidden]="tab() !== 1"><app-add-expense /></section>
      <section class="vista" [hidden]="tab() !== 2"><app-summary /></section>
      <section class="vista" [hidden]="tab() !== 3"><app-insieme /></section>
      <section class="vista" [hidden]="tab() !== 4"><app-storico (modifica)="vai(2)" /></section>
      <section class="vista" [hidden]="tab() !== 5"><app-impostazioni /></section>
    </main>`,
  styles: [`
    :host{display:block;padding-top:env(safe-area-inset-top)}
    main{padding-bottom:env(safe-area-inset-bottom)}
    /* Avvicina la prima sezione al menu (le pagine hanno già il loro margine superiore) */
    main ::ng-deep .page{padding-top:14px}
    .vista:not([hidden]){display:block;animation:entra .35s cubic-bezier(.2,.8,.3,1)}
    @keyframes entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}

    /* Menu: binario chiaro con la pillola del tab attivo che scivola, come lo switch Mese/Totale */
    .menu{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);padding:4px;border-radius:20px;
          width:min(calc(100% - 32px),560px);box-sizing:border-box;margin:14px auto 0;
          background:var(--card);box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .pillola{position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 8px) / var(--n));border-radius:16px;background:var(--accento);
             box-shadow:0 6px 14px -8px color-mix(in srgb,var(--accento) 60%,transparent);transition:transform .42s cubic-bezier(.34,1.3,.5,1)}
    button{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0 6px;
           border:none;background:none;font:inherit;font-size:10px;font-weight:600;letter-spacing:0;white-space:nowrap;
           color:var(--muted);cursor:pointer;transition:color .3s;-webkit-tap-highlight-color:transparent}
    button:hover:not(.on){color:var(--ink)}
    button.on{color:var(--su-accento)}
    button:active svg{transform:scale(.88)}
    svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}

    @media (prefers-reduced-motion:reduce){.vista:not([hidden]){animation:none}.pillola{transition:none}}
  `],
})
export class App {
  tab = signal(0);

  voci = [
    { label: 'Home', icona: 'M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z' },
    { label: 'Aggiungi', icona: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8.5v7M8.5 12h7' },
    { label: 'Mese', icona: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4' },
    { label: 'Insieme', icona: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6' },
    { label: 'Storico', icona: 'M5 20v-8M12 20V5M19 20v-5' },
    { label: 'Impostazioni', icona: 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h11M19 17h1M17 15v4' },
  ];

  private snack = inject(MatSnackBar);
  private sw = inject(SwUpdate);

  constructor() {
    navigator.storage?.persist?.();

    // Tema salvato; in "automatico" aggiorna il colore della barra di sistema se il telefono cambia tema
    applicaTema(tema());
    applicaColori(colori());
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applicaTema(tema()));

    // Quando la PWA scarica una nuova versione in background, propone di aggiornare
    if (this.sw.isEnabled) {
      this.sw.versionUpdates.pipe(filter(e => e.type === 'VERSION_READY')).subscribe(() => {
        this.snack.open('Nuova versione disponibile', 'Aggiorna', { duration: 15000 })
          .onAction().subscribe(() => location.reload());
      });
    }
  }

  /** Cambia sezione e torna in cima, dove c'è il menu. */
  vai(i: number) {
    this.tab.set(i);
    window.scrollTo({ top: 0 });
  }
}
