import { Component, inject, input, signal } from '@angular/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MarchioComponent } from './marchio.component';
import { accedi, messaggioErroreAccesso } from './account';
import { invitoRicevuto } from './coppia';

/**
 * Schermata prima dell'app: i dati stanno sull'account Google, quindi serve l'accesso.
 * Fa anche da attesa mentre Firebase si collega ('collegamento') o arrivano i dati ('caricamento').
 */
@Component({
  selector: 'app-accesso',
  standalone: true,
  imports: [MatSnackBarModule, MarchioComponent],
  template: `
    <div class="accesso">
      <app-marchio class="logo" [attesa]="stato() !== 'accesso' || lavoro()" aria-hidden="true" />
      <h1>Quadra</h1>
      @if (stato() === 'accesso') {
        <p>
          @if (invito()) { Accedi per dividere le spese con chi ti ha invitato. }
          @else { Le tue spese, il tuo budget e le spese in comune, sempre con te. }
        </p>
        <button type="button" class="primario" [disabled]="lavoro()" (click)="entra()">Accedi con Google</button>
        <small>I dati vengono salvati sul tuo account Google: li ritrovi su ogni dispositivo in cui accedi.</small>
      } @else {
        <p role="status">{{ stato() === 'caricamento' ? 'Carico i tuoi dati…' : 'Collegamento in corso…' }}</p>
      }
    </div>`,
  styles: [`
    :host{display:block}
    .accesso{min-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;
             display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
             padding:32px 28px;text-align:center;max-width:420px;margin:0 auto}
    .logo{width:84px;height:84px;margin-bottom:4px}
    h1{margin:0;font-size:1.875rem;font-weight:700;letter-spacing:.02em}
    p{margin:0;color:var(--muted);font-size:0.9375rem;line-height:1.5}
    small{color:var(--muted);font-size:0.7813rem;line-height:1.5;max-width:300px}
    .primario{margin-top:10px;padding:14px 26px;border:none;border-radius:16px;font:inherit;font-weight:600;font-size:1rem;
              color:var(--su-accento);background:var(--accento);box-shadow:var(--accento-ombra);cursor:pointer}
    .primario:disabled{opacity:.6;cursor:default}
  `],
})
export class AccessoComponent {
  stato = input.required<'collegamento' | 'accesso' | 'caricamento'>();
  invito = invitoRicevuto;
  lavoro = signal(false);
  private snack = inject(MatSnackBar);

  async entra() {
    this.lavoro.set(true);
    try {
      await accedi();
    } catch (e) {
      const msg = messaggioErroreAccesso(e);
      if (msg) { this.snack.open(msg, 'OK', { duration: 5000 }); console.error(e); }
    } finally {
      this.lavoro.set(false);
    }
  }
}
