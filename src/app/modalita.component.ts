import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { MarchioComponent } from './marchio.component';
import { modalitaDalleRisposte } from './intro';
import { vociDelMenu } from './menu';
import { Modalita } from './utente';

/** Le tre modalità, con le stesse parole nella scelta iniziale e in Impostazioni › Modalità. */
export const OPZIONI_MODALITA: readonly { v: Modalita; titolo: string; testo: string }[] = [
  { v: 'insieme', titolo: 'Insieme', testo: 'Dividi le spese con un’altra persona e sai sempre chi deve cosa.' },
  { v: 'mese', titolo: 'Mese',
    testo: 'Tieni d’occhio il tuo budget: entrate, spese fisse e quanto puoi spendere ogni giorno.' },
  { v: 'completa', titolo: 'Tutto', testo: 'Le spese in comune e il tuo budget del mese, in un’unica app.' },
];

/** I passi della scelta: due domande, la conferma, oppure l'elenco delle modalità per chi preferisce scegliere da sé. */
type Fase = 'divide' | 'budget' | 'conferma' | 'elenco';

const icona = (id: 'insieme' | 'mese') => vociDelMenu('completa').find(v => v.id === id)!.icona;

/**
 * Scelta di come usare Quadra, una volta sola dopo l'accesso (poi si cambia in Impostazioni).
 * Invece di far scegliere tra nomi che ancora non si conoscono, due domande sulla propria situazione
 * (vedi modalitaDalleRisposte), poi la conferma. Aperta da un invito la prima risposta è già sì.
 */
@Component({
  selector: 'app-modalita',
  standalone: true,
  imports: [MarchioComponent],
  template: `
    <div class="scelta">
      @if (storia().length) { <button type="button" class="link indietro" (click)="indietro()">← Indietro</button> }

      <!-- Un passo alla volta, che entra dal lato verso cui si va (come la guida) -->
      @for (f of [fase()]; track f) {
        <div class="passo" [class.da-sinistra]="verso() < 0">
          @switch (f) {
            @case ('divide') {
              <span class="icona" aria-hidden="true"><svg viewBox="0 0 24 24"><path [attr.d]="iconaInsieme" /></svg></span>
              <h1>Dividi delle spese con qualcuno?</h1>
              <p>Con il partner, un coinquilino, un amico: Quadra tiene il conto di chi deve cosa.</p>
              <div class="risposte">
                <button type="button" (click)="rispondiDivide(true)">Sì, con un’altra persona</button>
                <button type="button" (click)="rispondiDivide(false)">No, solo le mie spese</button>
              </div>
            }
            @case ('budget') {
              <span class="icona" aria-hidden="true"><svg viewBox="0 0 24 24"><path [attr.d]="iconaMese" /></svg></span>
              @if (invito()) { <small class="invito">Hai ricevuto un invito a dividere le spese</small> }
              <h1>Vuoi tenere d’occhio anche il tuo budget?</h1>
              <p>Entrate, spese fisse e quanto puoi spendere ogni giorno, solo per te.</p>
              <div class="risposte">
                <button type="button" (click)="rispondiBudget(true)">Sì, anche il mio budget</button>
                <button type="button" (click)="rispondiBudget(false)">No, solo le spese in comune</button>
              </div>
            }
            @case ('conferma') {
              <app-marchio class="logo" aria-hidden="true" />
              <h1>Ecco Quadra per te</h1>
              <div class="carta">
                <b>{{ NOMI[proposta()] }}</b>
                <span>{{ opzione().testo }}</span>
              </div>
              <button type="button" class="primario" (click)="scelta.emit(proposta())">Continua</button>
              <small>Puoi cambiare idea quando vuoi, da Impostazioni.</small>
            }
            @case ('elenco') {
              <h1>Come vuoi usare Quadra?</h1>
              @for (o of opzioni; track o.v) {
                <button type="button" class="carta" (click)="scelta.emit(o.v)">
                  <b>{{ o.titolo }}</b>
                  <span>{{ o.testo }}</span>
                </button>
              }
              <small>Puoi cambiare idea quando vuoi, da Impostazioni.</small>
            }
          }
          @if (f !== 'elenco') {
            <button type="button" class="link" (click)="vai('elenco')">{{ f === 'conferma' ? 'Scegli un’altra modalità' : 'Preferisco scegliere io' }}</button>
          }
        </div>
      }
    </div>`,
  styles: [`
    :host{display:block}
    .scelta{position:relative;min-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;
            display:flex;flex-direction:column;justify-content:center;padding:56px 22px 32px;max-width:440px;margin:0 auto;text-align:center}
    .passo{display:flex;flex-direction:column;align-items:stretch;gap:12px;animation:da-destra .4s cubic-bezier(.2,.8,.3,1)}
    .passo.da-sinistra{animation-name:da-sinistra}
    @keyframes da-destra{from{opacity:0;transform:translateX(28px)}}
    @keyframes da-sinistra{from{opacity:0;transform:translateX(-28px)}}
    .logo{width:64px;height:64px;align-self:center}
    .icona{align-self:center;display:grid;place-items:center;width:76px;height:76px;margin-bottom:6px;border-radius:50%;
           background:color-mix(in srgb,var(--accento) 14%,var(--card));color:var(--accento);animation:icona .6s cubic-bezier(.34,1.5,.5,1)}
    @keyframes icona{from{transform:scale(.6);opacity:0}}
    .icona svg{width:36px;height:36px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
    h1{margin:0;font-size:1.5rem;font-weight:700;letter-spacing:-.01em}
    p{margin:0 auto 10px;max-width:320px;color:var(--muted);font-size:0.9375rem;line-height:1.5}
    .invito{align-self:center;padding:4px 12px;border-radius:999px;background:var(--card);border:1px solid var(--accento);
            color:var(--accento);font-size:0.75rem;font-weight:650}
    .risposte{display:flex;flex-direction:column;gap:10px}
    button{font:inherit;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s,border-color .2s}
    button:active{transform:scale(.98)}
    .risposte button{padding:16px 18px;border-radius:18px;font-size:1rem;font-weight:650;
                     background:var(--card);border:1px solid var(--line);box-shadow:0 4px 14px -10px var(--ombra)}
    .risposte button:hover,.carta:hover{border-color:var(--accento)}
    .carta{display:flex;flex-direction:column;gap:4px;padding:16px 18px;text-align:left;
           background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:0 4px 14px -10px var(--ombra)}
    div.carta{border-color:var(--accento)}
    .carta b{font-size:1.0625rem}
    .carta span{color:var(--muted);font-size:0.875rem;line-height:1.45}
    .primario{margin-top:6px;padding:14px;border:none;border-radius:999px;font-size:1rem;font-weight:650;
              background:var(--accento);color:var(--su-accento)}
    .link{align-self:center;margin-top:6px;padding:8px 12px;border:none;background:none;color:var(--muted);font-size:0.875rem}
    .link:hover{color:var(--ink)}
    .indietro{position:absolute;top:12px;left:10px;margin:0}
    small{margin-top:4px;color:var(--muted);font-size:0.7813rem}
    @media (prefers-reduced-motion:reduce){.passo,.icona{animation:none}button{transition:none}button:active{transform:none}}
  `],
})
export class ModalitaComponent {
  /** App aperta da un link di invito: si divide già le spese con qualcuno, la prima domanda si salta. */
  invito = input(false);
  scelta = output<Modalita>();

  readonly opzioni = OPZIONI_MODALITA;
  /** Nome per esteso nella conferma («Tutto» da solo non direbbe niente). */
  readonly NOMI: Record<Modalita, string> = { insieme: 'Solo Insieme', mese: 'Solo Mese', completa: 'Insieme e Mese' };
  readonly iconaInsieme = icona('insieme');
  readonly iconaMese = icona('mese');

  fase = linkedSignal<Fase>(() => this.invito() ? 'budget' : 'divide');
  /** Passi già fatti, per tornare indietro. */
  storia = signal<Fase[]>([]);
  /** +1 avanti, -1 indietro: decide da che lato entra il passo. */
  verso = signal(1);

  private divide = linkedSignal(() => this.invito());
  private budget = signal(true);
  proposta = computed(() => modalitaDalleRisposte(this.divide(), this.budget()));
  opzione = computed(() => OPZIONI_MODALITA.find(o => o.v === this.proposta())!);

  rispondiDivide(si: boolean) {
    this.divide.set(si);
    this.vai(si ? 'budget' : 'conferma');
  }

  rispondiBudget(si: boolean) {
    this.budget.set(si);
    this.vai('conferma');
  }

  vai(f: Fase) {
    this.storia.update(s => [...s, this.fase()]);
    this.verso.set(1);
    this.fase.set(f);
  }

  indietro() {
    const s = this.storia();
    if (!s.length) return;
    this.storia.set(s.slice(0, -1));
    this.verso.set(-1);
    this.fase.set(s[s.length - 1]);
  }
}
