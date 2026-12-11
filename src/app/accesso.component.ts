import { Component, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MarchioComponent } from './marchio.component';
import { accedi, accediEmail, messaggioErroreAccesso, recuperaPassword, registrati } from './account';
import { invitoRicevuto } from './coppia';

type Modo = 'accedi' | 'registrati' | 'recupero';

/** Formato plausibile: qualcosa@qualcosa.qualcosa (il controllo vero lo fa Firebase). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Schermata prima dell'app: i dati stanno sull'account, quindi serve l'accesso (con Google o con email e password).
 * Fa anche da attesa mentre Firebase si collega ('collegamento') o arrivano i dati ('caricamento').
 */
@Component({
  selector: 'app-accesso',
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule, MarchioComponent],
  template: `
    <div class="accesso">
      <app-marchio class="logo" [attesa]="stato() !== 'accesso' || lavoro()" aria-hidden="true" />
      <h1>Quadra</h1>
      @if (stato() === 'accesso') {
        <p>
          @if (invito()) { Accedi per dividere le spese con chi ti ha invitato. }
          @else { Le tue spese, il tuo budget e le spese in comune, sempre con te. }
        </p>
        <button type="button" class="primario" [disabled]="lavoro()" (click)="entraGoogle()">Accedi con Google</button>
        <div class="oppure" aria-hidden="true">oppure</div>

        <form novalidate (submit)="$event.preventDefault(); invia()">
          @if (modo() === 'registrati') {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Nome</mat-label>
              <input matInput autocomplete="name" [value]="nome()" (input)="nome.set(testo($event)); erroreNome.set('')"
                     [attr.aria-invalid]="!!erroreNome()" />
              @if (erroreNome()) { <mat-hint class="errore">{{ erroreNome() }}</mat-hint> }
            </mat-form-field>
          }
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Email</mat-label>
            <input matInput type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false"
                   [value]="email()" (input)="email.set(testo($event)); erroreEmail.set('')"
                   [attr.aria-invalid]="!!erroreEmail()" />
            @if (erroreEmail()) { <mat-hint class="errore">{{ erroreEmail() }}</mat-hint> }
          </mat-form-field>
          @if (modo() !== 'recupero') {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Password</mat-label>
              <input matInput [type]="vedi() ? 'text' : 'password'"
                     [attr.autocomplete]="modo() === 'registrati' ? 'new-password' : 'current-password'"
                     [value]="password()" (input)="password.set(testo($event)); errorePassword.set('')"
                     [attr.aria-invalid]="!!errorePassword()" />
              <button matSuffix type="button" class="occhio" (click)="vedi.set(!vedi())"
                      [attr.aria-label]="vedi() ? 'Nascondi la password' : 'Mostra la password'" [attr.aria-pressed]="vedi()">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
                  @if (vedi()) { <path d="M4 4l16 16" /> }
                </svg>
              </button>
              @if (errorePassword()) { <mat-hint class="errore">{{ errorePassword() }}</mat-hint> }
              @else if (modo() === 'registrati') { <mat-hint>Almeno 8 caratteri</mat-hint> }
            </mat-form-field>
          }

          @if (errore()) { <p class="avviso errore" role="alert">{{ errore() }}</p> }
          @if (mandato()) {
            <p class="avviso" role="status">
              Se l'email ha un account Quadra, ti abbiamo mandato un link per scegliere una nuova password.
              Controlla anche lo spam.
            </p>
          }

          <button type="submit" class="secondario" [disabled]="lavoro()">
            {{ modo() === 'accedi' ? 'Accedi' : modo() === 'registrati' ? 'Crea account' : 'Mandami il link' }}
          </button>
        </form>

        <div class="link">
          @switch (modo()) {
            @case ('accedi') {
              <button type="button" [disabled]="lavoro()" (click)="cambia('recupero')">Password dimenticata?</button>
              <button type="button" [disabled]="lavoro()" (click)="cambia('registrati')">Non hai un account? <b>Registrati</b></button>
            }
            @case ('registrati') {
              <button type="button" [disabled]="lavoro()" (click)="cambia('accedi')">Hai già un account? <b>Accedi</b></button>
            }
            @case ('recupero') {
              <button type="button" [disabled]="lavoro()" (click)="cambia('accedi')">Torna all'accesso</button>
            }
          }
        </div>
        <small>I tuoi dati vengono salvati sul tuo account: li ritrovi su ogni dispositivo in cui accedi.</small>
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
    .primario,.secondario{padding:14px 26px;border-radius:16px;font:inherit;font-weight:600;font-size:1rem;cursor:pointer}
    .primario{margin-top:10px;border:none;color:var(--su-accento);background:var(--accento);box-shadow:var(--accento-ombra)}
    .secondario{border:1px solid var(--line);color:var(--ink);background:var(--card)}
    button:disabled{opacity:.6;cursor:default}
    .oppure{display:flex;align-items:center;gap:12px;width:100%;color:var(--muted);font-size:0.8125rem}
    .oppure::before,.oppure::after{content:'';flex:1;border-top:1px solid var(--line)}
    form{display:flex;flex-direction:column;gap:12px;width:100%;text-align:left}
    form .secondario{margin-top:2px}
    .avviso{font-size:0.875rem}
    .errore{color:var(--neg)}
    .occhio{display:grid;place-items:center;width:44px;height:44px;padding:0;border:none;background:none;
            color:var(--muted);cursor:pointer}
    .occhio svg{width:1.375rem;height:1.375rem;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .link{display:flex;flex-direction:column;gap:2px}
    .link button{padding:8px;border:none;background:none;font:inherit;font-size:0.875rem;color:var(--muted);cursor:pointer}
    .link b{color:var(--accento);font-weight:600}
  `],
})
export class AccessoComponent {
  stato = input.required<'collegamento' | 'accesso' | 'caricamento'>();
  invito = invitoRicevuto;
  lavoro = signal(false);

  modo = signal<Modo>('accedi');
  nome = signal('');
  email = signal('');
  password = signal('');
  vedi = signal(false);
  erroreNome = signal('');
  erroreEmail = signal('');
  errorePassword = signal('');
  /** Errore di Firebase, sotto il form */
  errore = signal('');
  /** Link per la nuova password richiesto */
  mandato = signal(false);

  testo(e: Event) { return (e.target as HTMLInputElement).value; }

  cambia(m: Modo) {
    this.modo.set(m);
    this.erroreNome.set('');
    this.erroreEmail.set('');
    this.errorePassword.set('');
    this.errore.set('');
    this.mandato.set(false);
  }

  entraGoogle() {
    return this.lavora(() => accedi());
  }

  /** Bottone del form o Invio da tastiera: controlla i campi, poi chiama Firebase. */
  async invia() {
    if (this.lavoro()) return;
    const modo = this.modo(), nome = this.nome().trim(), email = this.email().trim(), password = this.password();
    this.erroreNome.set(modo === 'registrati' && !nome ? 'Scrivi il tuo nome.' : '');
    this.erroreEmail.set(!email ? "Scrivi l'email." : EMAIL.test(email) ? '' : "L'indirizzo email non è valido.");
    this.errorePassword.set(modo === 'recupero' ? ''
      : !password ? 'Scrivi la password.'
      : modo === 'registrati' && password.length < 8 ? 'Password troppo corta: usa almeno 8 caratteri.' : '');
    if (this.erroreNome() || this.erroreEmail() || this.errorePassword()) return;

    this.mandato.set(false);
    await this.lavora(async () => {
      if (modo === 'accedi') await accediEmail(email, password);
      else if (modo === 'registrati') await registrati(nome, email, password);
      else { await recuperaPassword(email); this.mandato.set(true); }
    });
  }

  /** Esegue l'azione con i bottoni disabilitati e il logo in attesa; l'errore va sotto il form. */
  private async lavora(azione: () => Promise<void>) {
    this.lavoro.set(true);
    this.errore.set('');
    try {
      await azione();
    } catch (e) {
      const msg = messaggioErroreAccesso(e);
      if (msg) { this.errore.set(msg); console.error(e); }
    } finally {
      this.lavoro.set(false);
    }
  }
}
