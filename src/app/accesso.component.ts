import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { vociDelMenu } from './menu';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MarchioComponent } from './marchio.component';
import { accedi, accediEmail, messaggioErroreAccesso, recuperaPassword, registrati } from './account';
import { invitoRicevuto } from './coppia';

type Modo = 'accedi' | 'registrati' | 'recupero';

/** Formato plausibile: qualcosa@qualcosa.qualcosa (il controllo vero lo fa Firebase). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Durata dell'animazione di avvio (ms): ensō, moneta e nome. Anche chi è già entrato la vede, poi l'app. */
export const DURATA_AVVIO = 1500;

/**
 * Schermata prima dell'app: i dati stanno sull'account, quindi serve l'accesso (con Google o con email e password).
 * Si apre sempre con l'animazione di avvio (logo e nome), che fa anche da attesa mentre Firebase si collega
 * ('collegamento') o arrivano i dati ('caricamento'); poi, se serve, compare il form.
 */
@Component({
  selector: 'app-accesso',
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule, MarchioComponent],
  template: `
    <div class="accesso">
      @if (anteprima()) {
        <button type="button" class="chiudi-anteprima" (click)="chiudi.emit()">Anteprima · <b>Chiudi</b></button>
      }
      <!-- Avvio: l'ensō si dipinge, entra la moneta e compare il nome lettera per lettera (per tutti, a ogni apertura).
           Poi, se serve l'accesso, logo e nome salgono al loro posto e sotto entra il resto (vedi presentato) -->
      <div class="marca" #marca>
        <app-marchio class="logo" animato [attesa]="attesa()" aria-hidden="true" />
        <h1 aria-label="Quadra">
          @for (l of lettere; track $index) { <span aria-hidden="true" [style.animation-delay.ms]="700 + $index * 60">{{ l }}</span> }
        </h1>
      </div>
      @if (mostraAccesso()) {
        <div class="corpo">
        @if (invito()) {
          <p>Accedi per dividere le spese con chi ti ha invitato.</p>
        } @else {
          <!-- Per chi non conosce ancora l'app: le due cose che fa, con le icone del menu -->
          <ul class="cosa-fa">
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="iconaMese" /></svg>
              <span>Ogni giorno sai quanto puoi spendere.</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="iconaInsieme" /></svg>
              <span>Niente più «quanto ti devo?»: il saldo lo tiene Quadra.</span></li>
          </ul>
        }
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
            <!-- Accanto alla password, dove ci si accorge di non ricordarla -->
            @if (modo() === 'accedi') {
              <button type="button" class="dimenticata" [disabled]="lavoro()" (click)="cambia('recupero')">Password dimenticata?</button>
            }
          }

          @if (errore()) { <p class="avviso errore" role="alert">{{ errore() }}</p> }
          @if (mandato()) {
            <p class="avviso" role="status">
              Se l'email ha un account Quadra, ti abbiamo mandato un link per scegliere una nuova password.
              Controlla anche lo spam.
            </p>
          }

          <button type="submit" class="primario" [disabled]="lavoro()">
            {{ modo() === 'accedi' ? 'Accedi' : modo() === 'registrati' ? 'Crea account' : 'Mandami il link' }}
          </button>
        </form>

        <!-- Prima email e password, poi Google (non nel recupero della password, dove non serve) -->
        @if (modo() !== 'recupero') {
          <div class="oppure" aria-hidden="true">oppure</div>
          <button type="button" class="secondario google" [disabled]="lavoro()" (click)="entraGoogle()">
            <!-- La «G» di Google con i suoi colori: unica eccezione ai colori da variabili CSS (è il marchio) -->
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            Accedi con Google
          </button>
        }

        <div class="link">
          @switch (modo()) {
            @case ('accedi') {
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
        </div>
      } @else if (presentato() && stato() === 'caricamento') {
        <!-- Solo se i dati tardano dopo l'avvio; mentre Firebase si collega basta il logo che gira -->
        <p class="attendi" role="status">Carico i tuoi dati…</p>
      }
    </div>`,
  styles: [`
    :host{display:block}
    .accesso{min-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;
             display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
             padding:32px 28px;text-align:center;max-width:420px;margin:0 auto}
    .marca{display:flex;flex-direction:column;align-items:center;gap:14px;--marchio-tempo:.6}
    .logo{width:84px;height:84px;margin-bottom:4px}
    h1{margin:0;font-size:1.875rem;font-weight:700;letter-spacing:.02em}
    h1 span{display:inline-block;animation:lettera .5s cubic-bezier(.2,.8,.3,1) backwards}
    @keyframes lettera{from{opacity:0;transform:translateY(10px)}}
    .corpo{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;animation:entra .5s cubic-bezier(.2,.8,.3,1) .15s backwards}
    @keyframes entra{from{opacity:0;transform:translateY(16px)}}
    .attendi{animation:entra .4s ease-out}
    @media (prefers-reduced-motion:reduce){h1 span,.corpo,.attendi{animation:none}}
    p{margin:0;color:var(--muted);font-size:0.9375rem;line-height:1.5}
    .primario,.secondario{padding:14px 26px;border-radius:16px;font:inherit;font-weight:600;font-size:1rem;cursor:pointer}
    .primario{border:none;color:var(--su-accento);background:var(--accento);box-shadow:var(--accento-ombra)}
    .secondario{border:1px solid var(--line);color:var(--ink);background:var(--card)}
    .google{display:flex;align-items:center;justify-content:center;gap:10px;width:100%}
    .google svg{width:1.25rem;height:1.25rem;flex:none}
    button:disabled{opacity:.6;cursor:default}
    .oppure{display:flex;align-items:center;gap:12px;width:100%;color:var(--muted);font-size:0.8125rem}
    .oppure::before,.oppure::after{content:'';flex:1;border-top:1px solid var(--line)}
    form{display:flex;flex-direction:column;gap:12px;width:100%;margin-top:8px;text-align:left}
    form .primario{margin-top:2px}
    .dimenticata{align-self:flex-end;margin:-8px 0 -4px;padding:6px 2px;border:none;background:none;font:inherit;
                 font-size:0.8125rem;color:var(--muted);cursor:pointer}
    .avviso{font-size:0.875rem}
    .errore{color:var(--neg)}
    .occhio{display:grid;place-items:center;width:44px;height:44px;padding:0;border:none;background:none;
            color:var(--muted);cursor:pointer}
    .occhio svg{width:1.375rem;height:1.375rem;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .link{display:flex;flex-direction:column;gap:2px}
    .link button{padding:8px;border:none;background:none;font:inherit;font-size:0.875rem;color:var(--muted);cursor:pointer}
    .link b{color:var(--accento);font-weight:600}
    .cosa-fa{display:flex;flex-direction:column;gap:10px;margin:2px 0 0;padding:0;list-style:none;text-align:left}
    .cosa-fa li{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:0.9375rem;line-height:1.4}
    .cosa-fa svg{flex:none;width:22px;height:22px;padding:8px;border-radius:50%;color:var(--accento);
                 background:color-mix(in srgb,var(--accento) 14%,var(--card));
                 fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .chiudi-anteprima{position:fixed;top:calc(env(safe-area-inset-top) + 10px);right:12px;z-index:1;padding:8px 14px;border-radius:999px;
                      border:1px solid var(--line);background:var(--card);font:inherit;font-size:0.8125rem;color:var(--muted);cursor:pointer}
    .chiudi-anteprima b{color:var(--accento)}
  `],
})
export class AccessoComponent {
  stato = input.required<'collegamento' | 'accesso' | 'caricamento'>();
  /** Aperta dal pannello Prove con l'account già collegato: nessun accesso vero, i bottoni di accesso emettono entra. */
  anteprima = input(false);
  chiudi = output();
  /** In anteprima: «Accedi», «Crea account» o Google toccati (vedi accessoFinto in admin.ts). */
  entra = output();
  /** Animazione di avvio finita: l'app può comparire (vedi app.ts, che aspetta anche questa). */
  avviata = output();

  readonly lettere = [...'Quadra'];
  /** Avvio finito: logo dipinto e nome scritto. Prima di allora non si mostra altro, anche se Firebase ha già risposto. */
  presentato = signal(false);
  /** Il form compare solo dopo l'avvio. */
  mostraAccesso = computed(() => this.presentato() && this.stato() === 'accesso');
  /** Il logo gira se dopo l'avvio si sta ancora aspettando (Firebase o i dati), o durante un accesso. */
  attesa = computed(() => this.lavoro() || (this.presentato() && this.stato() !== 'accesso'));

  private marca = viewChild.required<ElementRef<HTMLElement>>('marca');

  constructor() {
    // Durata dell'avvio: la pennellata e la moneta (con --marchio-tempo .6) e le lettere del nome
    const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => { this.presentato.set(true); this.avviata.emit(); }, ridotto ? 0 : DURATA_AVVIO);

    // Quando entra il form logo e nome non saltano in alto: partono da dov'erano e scivolano al loro posto.
    // L'effetto del componente gira prima che il template si aggiorni: legge la posizione vecchia, poi dopo il disegno la nuova
    const injector = inject(Injector);
    effect(() => {
      if (!this.mostraAccesso() || ridotto) return;
      const el = untracked(this.marca).nativeElement, prima = el.getBoundingClientRect().top;
      afterNextRender(() => {
        const salto = prima - el.getBoundingClientRect().top;
        if (salto) el.animate([{ transform: `translateY(${salto}px)` }, { transform: 'none' }],
          { duration: 550, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }, { injector });
    });
  }
  invito = invitoRicevuto;
  readonly iconaMese = vociDelMenu('completa').find(v => v.id === 'mese')!.icona;
  readonly iconaInsieme = vociDelMenu('completa').find(v => v.id === 'insieme')!.icona;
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
    if (this.anteprima()) return this.entra.emit();
    return this.lavora(() => accedi());
  }

  /** Bottone del form o Invio da tastiera: controlla i campi, poi chiama Firebase. */
  async invia() {
    if (this.lavoro()) return;
    // In anteprima niente accesso vero: «Accedi» e «Crea account» fanno solo proseguire la simulazione
    if (this.anteprima()) { if (this.modo() !== 'recupero') this.entra.emit(); return; }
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
