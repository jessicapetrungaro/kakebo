import { Component, computed, inject, signal } from '@angular/core';
import { CategorieComponent } from './categorie.component';
import { AvatarComponent } from './avatar.component';
import { MarchioComponent } from './marchio.component';
import { ProveComponent } from './prove.component';
import { admin } from './admin';
import { SwUpdate } from '@angular/service-worker';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Backup, creaBackup, leggiBackup } from './backup';
import { modificheInAttesa, ripristina, statoSalvataggio, tuttiIDati } from './dati';
import { PeriodoService } from './periodo.service';
import { FaseFeste, faseFeste, giorniAllaFineFeste } from './feste';
import { avvisiAttivi, motivoNoAvvisi, scegliAvvisi } from './avvisi-insieme';
import { condivisione, coppia, invitoRicevuto, linkInviato, mandaInvito } from './coppia';
import { accedi, account, collegaGoogle, eliminaAccount, esciAccount, messaggioErroreAccesso,
         rimandaVerifica } from './account';
import { Colori, Modalita, TEMI_COLORE, Tema, VERSIONE_APP, applicaTema, colori, scegliColori as scegliColoriUtente, TEMA_DELLA_FASE, temaDelleFeste, usaTemaFeste, modalita, nomePartner, nomeUtente, salvaModalita, salvaNomePartner, salvaNomeUtente, tema } from './utente';

type StatoAggiornamento = 'fermo' | 'controllo' | 'aggiornata' | 'disponibile' | 'non-disponibile' | 'errore';

@Component({
  selector: 'app-impostazioni',
  standalone: true,
  imports: [MatSnackBarModule, AvatarComponent, CategorieComponent, MarchioComponent, ProveComponent],
  template: `
    <div class="page">
      <!-- PROFILO, come su iPhone: avatar rotondo (foto o omino di Quadra), nome modificabile, email.
           Direttamente sulla pagina, senza card. Esci ed Elimina stanno in fondo alla pagina -->
      <section class="gruppo">
        @if (account(); as a) {
          <div class="profilo">
            <app-avatar class="avatar" [foto]="a.foto" />
            <!-- Il nome si tocca e si scrive lì: la matita dice che si può modificare -->
            <label class="nome-profilo">
              <!-- size segue il testo scritto: il campo si allarga col nome anche dove field-sizing non c'è -->
              <input #n [value]="nome()" [placeholder]="a.nome || 'Il tuo nome'" autocomplete="given-name"
                     [size]="caratteriNome(n.value || n.placeholder)" aria-label="Il tuo nome"
                     (input)="0" (change)="salvaNome(n)" (keydown.enter)="n.blur()" />
              <svg class="matita" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3" /></svg>
            </label>
            <small>{{ a.email }}</small>
            <small>{{ testoModi() }}</small>
          </div>
          <!-- Chi è entrato con email può collegare anche Google (stesso uid, stessi dati) -->
          @if (conPassword() && !conGoogle()) {
            <div class="card">
              <button type="button" class="riga azione" [disabled]="accesso()" (click)="collegaGoogle()">
                <span class="testo"><b>Collega Google</b><small>Per entrare anche con il tuo account Google</small></span>
                <span class="chevron" aria-hidden="true">›</span>
              </button>
              @if (!a.verificata) {
                <div class="riga">
                  <span class="testo"><b>Email non verificata</b><small>Apri il link che ti abbiamo mandato (guarda anche nello spam)</small></span>
                  <button type="button" class="secondario" [disabled]="accesso()" (click)="rimandaVerifica()">Rimanda la mail</button>
                </div>
              }
            </div>
          }
        } @else {
          <div class="card">
            <button type="button" class="riga azione" [disabled]="accesso() || account() === undefined" (click)="accedi()">
              <span class="testo"><b>Accedi con Google</b><small>{{ account() === undefined ? 'Collegamento in corso…' : 'Collega il tuo account Google' }}</small></span>
              @if (accesso()) { <app-marchio class="segno-riga" attesa aria-hidden="true" /> }
              @else { <span class="chevron" aria-hidden="true">›</span> }
            </button>
          </div>
        }
      </section>

      <!-- MODALITÀ -->
      <section class="gruppo">
        <span class="label">Come usi Quadra</span>
        <div class="card">
          <!-- Come si usa l'app: cambia subito menu e pagine (e si salva sull'account) -->
          <div class="riga">
            <span class="testo"><b>Modalità</b><small>{{ descrizioneModalita() }}</small></span>
            <div class="segmentato corto" role="radiogroup" aria-label="Come usi Quadra">
              <span class="thumb" [style.transform]="'translateX(' + indiceModalita() * 100 + '%)'"></span>
              @for (m of modalitaOpzioni; track m.v) {
                <button type="button" role="radio" [attr.aria-checked]="modalita() === m.v" [class.on]="modalita() === m.v"
                        (click)="scegliModalita(m.v)">{{ m.label }}</button>
              }
            </div>
          </div>
        </div>
      </section>

      <!-- INSIEME: in Solo Mese niente partner né avvisi -->
      @if (modalita() !== 'mese') {
      <section class="gruppo">
        <span class="label">Insieme</span>
        <div class="card">
          <label class="riga campo">
            <span class="testo"><b>Spese in comune con</b><small>Chi divide con te le spese</small></span>
            <span class="valore-campo">
              <input #p [value]="partner()" placeholder="Il suo nome" autocomplete="off"
                     (change)="salvaPartner(p)" (keydown.enter)="p.blur()" />
              <svg class="matita" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3" /></svg>
            </span>
          </label>
          <!-- Collegamento con l'altra persona: qui lo stato, e l'invito anche se in Insieme si è scelto "Non ora" -->
          @if (condivisione()) {
            <div class="riga">
              <span class="testo"><b>Spese condivise con {{ altro() || 'l’altra persona' }}</b><small>Vedete entrambi le stesse spese in comune</small></span>
              <svg class="spunta" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            </div>
          } @else if (account() && coppia() !== undefined && !invitoRicevuto()) {
            <button type="button" class="riga azione" [disabled]="invio()" (click)="invita()">
              <span class="testo">
                <b>{{ linkInviato() ? 'Rimanda l’invito' : 'Invita ' + (altro() || 'l’altra persona') }}</b>
                <small>{{ linkInviato() ? 'Quando apre il link e accede, siete collegati' : 'Manda un link per vedere entrambi le stesse spese in comune' }}</small>
              </span>
              @if (invio()) { <app-marchio class="segno-riga" attesa aria-hidden="true" /> }
              @else { <span class="chevron" aria-hidden="true">›</span> }
            </button>
          }
          <!-- Avvisi delle spese in comune: il permesso del browser si chiede solo toccando qui -->
          <button type="button" class="riga azione" role="switch" [attr.aria-checked]="avvisi()"
                  [disabled]="!!motivoNoAvvisi()" (click)="scegliAvvisi(!avvisi())">
            <span class="testo">
              <b>Avvisami quando {{ altro() || 'l’altra persona' }} aggiunge una spesa</b>
              <small>{{ motivoNoAvvisi() ?? 'Con Quadra aperta o appena chiusa' }}</small>
            </span>
            <span class="interruttore" [class.on]="avvisi()" aria-hidden="true"></span>
          </button>
        </div>
      </section>
      }

      <!-- CATEGORIE -->
      <section class="gruppo">
        <span class="label">Categorie</span>
        <div class="card">
          <button type="button" class="riga azione" [attr.aria-expanded]="categorieAperte()" (click)="categorieAperte.set(!categorieAperte())">
            <span class="testo"><b>Gestisci categorie</b><small>Aggiungi, rinomina, colori e scorciatoie</small></span>
            <span class="chevron ruota" [class.aperto]="categorieAperte()" aria-hidden="true">›</span>
          </button>
          @if (categorieAperte()) {
            <div class="gestione-categorie"><app-categorie /></div>
          }
        </div>
      </section>

      <!-- ASPETTO -->
      <section class="gruppo">
        <span class="label">Aspetto</span>
        <div class="card">
          <!-- Ogni voce su una riga sola: titolo a sinistra, scelta a destra -->
          <div class="riga">
            <span class="testo"><b>Tema</b><small>Auto segue il telefono</small></span>
            <div class="segmentato corto" role="radiogroup" aria-label="Tema">
              <span class="thumb" [style.transform]="'translateX(' + indiceTema() * 100 + '%)'"></span>
              @for (t of temi; track t.v) {
                <button type="button" role="radio" [attr.aria-checked]="tema() === t.v" [class.on]="tema() === t.v"
                        (click)="scegliTema(t.v)">{{ t.label }}</button>
              }
            </div>
          </div>
          <div class="riga">
            <span class="testo"><b>Colori</b><small>{{ colori() === 'capodanno' ? 'Tema di Capodanno' : colori() === 'feste' ? 'Tema delle feste' : coloreScelto().nome }}</small></span>
            <div class="colori" role="radiogroup" aria-label="Colori">
              @for (c of temiColore; track c.v) {
                <button type="button" role="radio" class="tinta" [style.--t]="c.tinta" [class.on]="colori() === c.v"
                        [attr.aria-checked]="colori() === c.v" [attr.aria-label]="c.nome" (click)="scegliColori(c.v)">
                  <i></i>
                </button>
              }
            </div>
          </div>
        </div>
        <!-- Tema della fase delle feste (Feste fino al 30 dicembre, poi Capodanno): a parte, come un'edizione limitata
             che scade il 6 gennaio. Acceso da solo all'inizio di ciascuna fase;
             spegnendolo tornano i colori di prima. -->
        @if (festeVisibili()) {
          <button type="button" class="card riga azione feste" [class.capodanno]="fase() === 'capodanno'" role="switch"
                  [attr.aria-checked]="temaFaseAttivo()" (click)="usaTemaFeste(!temaFaseAttivo(), fase())">
            <i class="feste-tinta" aria-hidden="true"></i>
            <span class="testo">
              <span class="feste-titolo">
                @if (fase() === 'capodanno') { <b>Tema di Capodanno</b><em>Solo per Capodanno</em> }
                @else { <b>Tema delle feste</b><em>Solo per le feste</em> }
              </span>
              <small>{{ scadenzaFeste() }}</small>
            </span>
            <span class="interruttore" [class.on]="temaFaseAttivo()" aria-hidden="true"></span>
          </button>
        }
      </section>

      <!-- DATI -->
      <section class="gruppo">
        <span class="label">Dati</span>
        <div class="card">
          <!-- Stato del salvataggio sull'account: il backup su file è solo una copia in più -->
          @if (account()) {
            <div class="riga">
              <span class="testo"><b>{{ testoSalvataggio() }}</b><small>{{ sottoSalvataggio() }}</small></span>
            </div>
          }
          <button type="button" class="riga azione" [disabled]="esportazione() === 'lavoro'" (click)="esporta()">
            <span class="testo"><b>Esporta backup</b><small [class.evidenza]="esportazione() === 'fatto'">{{ esportazione() === 'fatto' ? 'Backup pronto' : 'Salva un file con spese, mesi, categorie, rimborsi e nomi' }}</small></span>
            <!-- Mentre prepara il file il marchio gira; a backup fatto si ridisegna e compare la moneta -->
            @switch (esportazione()) {
              @case ('lavoro') { <app-marchio class="segno-riga" attesa aria-hidden="true" /> }
              @case ('fatto') { <app-marchio class="segno-riga" animato aria-hidden="true" /> }
              @default { <span class="chevron" aria-hidden="true">↓</span> }
            }
          </button>
          <button type="button" class="riga azione" (click)="file.click()">
            <span class="testo"><b>Importa backup</b><small>Ripristina i dati da un file esportato</small></span>
            <span class="chevron" aria-hidden="true">↑</span>
          </button>
          <input #file type="file" accept=".json,application/json" hidden (change)="scegliFile(file)" />

          @if (daImportare(); as b) {
            <div class="pannello">
              <b>Importare questo backup?</b>
              <p>
                Contiene {{ b.spese.length }} {{ b.spese.length === 1 ? 'spesa' : 'spese' }},
                {{ b.mesi.length }} {{ b.mesi.length === 1 ? 'mese' : 'mesi' }},
                {{ b.saldi.length }} {{ b.saldi.length === 1 ? 'rimborso' : 'rimborsi' }} e
                {{ b.categorie.length }} {{ b.categorie.length === 1 ? 'categoria' : 'categorie' }}@if (b.esportato) {, esportato il {{ dataBackup(b.esportato) }}}.
                <strong>Sostituirà tutti i dati attuali.</strong>
              </p>
              <div class="azioni">
                <button type="button" class="secondario" (click)="daImportare.set(null)">Annulla</button>
                <button type="button" class="primario" (click)="importa(b)">Importa</button>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- INFO -->
      <section class="gruppo">
        <span class="label">Info</span>
        <div class="card">
          <div class="riga">
            <span class="marca"><app-marchio /><span class="testo"><b>Quadra</b><small>Se non quadra, Quadra</small></span></span>
            <span class="valore">Versione {{ versione }}</span>
          </div>
          <button type="button" class="riga azione" [disabled]="stato() === 'controllo'"
                  (click)="stato() === 'disponibile' ? aggiornaOra() : cercaAggiornamenti()">
            <span class="testo">
              <b>{{ stato() === 'disponibile' ? 'Aggiorna ora' : 'Cerca aggiornamenti' }}</b>
              <small [class.evidenza]="stato() === 'disponibile'">{{ messaggioStato() }}</small>
            </span>
            <!-- Durante il controllo il marchio gira; con una risposta si ridisegna -->
            @switch (stato()) {
              @case ('controllo') { <app-marchio class="segno-riga" attesa aria-hidden="true" /> }
              @case ('aggiornata') { <app-marchio class="segno-riga" animato aria-hidden="true" /> }
              @case ('disponibile') { <app-marchio class="segno-riga" animato aria-hidden="true" /> }
              @default { <span class="chevron" aria-hidden="true">↻</span> }
            }
          </button>
        </div>
      </section>

      <!-- ESCI / ELIMINA: in fondo, lontano dalle altre azioni -->
      @if (account()) {
      <section class="gruppo">
        <div class="card">
          <button type="button" class="riga azione" [disabled]="accesso()" (click)="esci()">
            <span class="testo"><b>Esci</b><small>I tuoi dati restano sul tuo account</small></span>
          </button>
          @if (!eliminaAperto()) {
            <button type="button" class="riga azione pericolo" [disabled]="accesso()" (click)="eliminaAperto.set(true)">
              <span class="testo"><b>Elimina account</b><small>Cancella per sempre i tuoi dati da Quadra</small></span>
            </button>
          } @else {
            <div class="pannello rosso">
              <b>Eliminare il tuo account?</b>
              <p>Verranno eliminati per sempre il tuo account Quadra e tutti i tuoi dati: spese, rimborsi, mesi, categorie e preferenze.
                 Le spese in comune condivise con {{ altro() || 'l’altra persona' }} non vengono eliminate: restano nella sua app.
                 Se vuoi tenerne una copia, esporta prima un backup.</p>
              <label>
                <span class="label">Scrivi ELIMINA per confermare</span>
                <input autocomplete="off" autocapitalize="characters" spellcheck="false" [disabled]="accesso()"
                       (input)="testoConferma.set($any($event.target).value)" (keydown.enter)="eliminaAccount()" />
              </label>
              <!-- Account solo con la password e accesso non recente: Firebase vuole la password prima di eliminarlo -->
              @if (servePassword()) {
                <label>
                  <span class="label">Password</span>
                  <input type="password" autocomplete="current-password" [disabled]="accesso()"
                         (input)="passwordElimina.set($any($event.target).value)" (keydown.enter)="eliminaAccount()" />
                </label>
              }
              <div class="azioni">
                <button type="button" class="secondario" [disabled]="accesso()" (click)="chiudiElimina()">Annulla</button>
                <button type="button" class="primario rosso" [disabled]="!confermato() || (servePassword() && !passwordElimina()) || accesso()"
                        (click)="eliminaAccount()">
                  {{ accesso() ? 'Elimino…' : 'Elimina account' }}
                </button>
              </div>
            </div>
          }
        </div>
      </section>
      }

      <!-- PROVE: solo per gli admin (vedi admin.ts) -->
      @if (admin()) { <app-prove /> }
    </div>`,
  styles: [`
    .page{gap:24px}
    .gruppo{display:flex;flex-direction:column;gap:8px}
    .gruppo > .label{padding-left:4px}
    .card{background:var(--card);border-radius:20px;overflow:hidden;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .riga{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 16px;width:100%;box-sizing:border-box;
          background:none;border:none;border-top:1px solid var(--line);font:inherit;color:var(--ink);text-align:left}
    .riga:first-child{border-top:none}
    .testo{display:flex;flex-direction:column;gap:2px;min-width:0}
    .testo b{font-weight:550}
    .testo small{font-size:0.75rem;color:var(--muted)}
    .testo small.evidenza{color:var(--pos)}
    .azione{cursor:pointer;transition:background .15s}
    .azione:hover:not(:disabled),.azione:active:not(:disabled){background:color-mix(in srgb,var(--ink) 4%,transparent)}
    .azione:disabled{cursor:default}
    .interruttore{flex:none;position:relative;width:42px;height:26px;border-radius:999px;background:var(--track);transition:background .2s}
    .interruttore::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:var(--card);
                         box-shadow:0 1px 3px var(--ombra);transition:transform .2s}
    .interruttore.on{background:var(--accento)}
    .interruttore.on::after{transform:translateX(16px)}
    .azione:disabled .interruttore{opacity:.4}
    @media (prefers-reduced-motion:reduce){.interruttore,.interruttore::after{transition:none}}
    .chevron{color:var(--muted);font-size:1.125rem;line-height:1}
    .chevron.ruota{transition:transform .25s}
    .chevron.ruota.aperto{transform:rotate(90deg)}
    .gestione-categorie{padding:4px 16px 18px;border-top:1px solid var(--line);animation:fade .25s ease-out}
    .marca{display:flex;align-items:center;gap:12px;min-width:0}
    .marca app-marchio{font-size:34px}
    .valore{color:var(--muted);font-variant-numeric:tabular-nums}
    .pericolo b{color:var(--neg)}
    .spunta{flex:none;width:20px;height:20px;fill:none;stroke:var(--pos);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}

    .campo{cursor:text}
    .valore-campo{display:flex;align-items:center;gap:6px;flex:none;width:44%;min-width:0;padding:8px 10px 8px 12px;border-radius:12px;
                  background:var(--field);box-shadow:inset 0 0 0 1px var(--line);transition:box-shadow .2s}
    .valore-campo:focus-within{box-shadow:inset 0 0 0 1.5px var(--accento)}
    .valore-campo input{flex:1;min-width:0;text-align:right;border:none;outline:none;background:transparent;font:inherit;font-size:1rem;color:var(--ink);padding:0}
    .valore-campo input::placeholder{color:var(--muted)}
    .matita{flex:none;width:15px;height:15px;fill:none;stroke:var(--muted);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .valore-campo:focus-within .matita{stroke:var(--accento)}

    .profilo{display:flex;flex-direction:column;align-items:center;gap:0;padding:0 16px;text-align:center}
    .profilo small{font-size:0.8125rem;color:var(--muted);max-width:100%;overflow-wrap:anywhere}
    .avatar{font-size:64px;margin-bottom:2px;box-shadow:0 0 0 1px var(--line),0 6px 18px -10px var(--ombra)}
    .nome-profilo{display:flex;align-items:center;gap:4px;max-width:100%;padding:1px 8px;border-radius:9px;cursor:text;
                  transition:background .2s,box-shadow .2s}
    .nome-profilo:focus-within{background:var(--field);box-shadow:inset 0 0 0 1.5px var(--accento)}
    /* Il campo è largo quanto il nome (field-sizing, altrimenti size): la matita resta accanto al testo */
    .nome-profilo input{field-sizing:content;min-width:3ch;max-width:100%;border:none;outline:none;background:transparent;padding:0;
                        font:inherit;font-size:1.125rem;font-weight:650;letter-spacing:-.02em;color:var(--ink);text-align:center}
    .nome-profilo input::placeholder{color:var(--muted)}
    .nome-profilo .matita{width:13px;height:13px}
    .nome-profilo:focus-within .matita{stroke:var(--accento)}

    .segmentato{position:relative;display:grid;grid-template-columns:repeat(3,1fr);padding:3px;border-radius:12px;background:var(--track)}
    .segmentato .thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px) / 3);border-radius:9px;background:var(--accento);
                       box-shadow:var(--accento-ombra);transition:transform .4s cubic-bezier(.34,1.3,.5,1)}
    .segmentato button{position:relative;z-index:1;border:none;background:none;font:inherit;font-size:0.8125rem;font-weight:550;
                       color:var(--muted);padding:8px 0;cursor:pointer;transition:color .25s}
    .segmentato button.on{color:var(--su-accento)}

    .segmentato.corto{flex:none;width:56%;max-width:230px}
    .segmentato.corto button{padding:7px 0}
    .colori{display:flex;flex:none;gap:2px}
    .feste{margin-top:10px;gap:12px;border:none;font:inherit;color:var(--ink);text-align:left;cursor:pointer;
           background:linear-gradient(120deg,color-mix(in srgb,#b0232f 9%,var(--card)),color-mix(in srgb,#d9b45a 12%,var(--card)));
           box-shadow:0 0 0 1px color-mix(in srgb,var(--oro) 60%,transparent),0 4px 14px -10px var(--ombra)}
    .feste .testo{flex:1}
    .feste-tinta{flex:none;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#1f4a35 50%,#b0232f 50%);
                 box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--oro)}
    .feste.capodanno{background:linear-gradient(120deg,color-mix(in srgb,#1b2a4e 9%,var(--card)),color-mix(in srgb,#d9b45a 12%,var(--card)))}
    .feste.capodanno .feste-tinta{background:linear-gradient(135deg,#1b2a4e 50%,#c9a24a 50%)}
    .feste-titolo{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .feste-titolo em{font-style:normal;font-size:0.625rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
                     padding:2px 7px;border-radius:999px;color:#3a2a08;background:linear-gradient(110deg,#c49a3c,#ecd28a,#c49a3c)}
    .tinta{display:flex;padding:5px;border:none;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .tinta i{width:24px;height:24px;border-radius:50%;background:var(--t);box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);
             transition:box-shadow .2s,transform .2s}
    .tinta:active i{transform:scale(.9)}
    .tinta.on i{box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--t)}

    .pannello{display:flex;flex-direction:column;gap:12px;padding:16px;border-top:1px solid var(--line);animation:fade .25s ease-out;
              background:color-mix(in srgb,var(--ink) 3%,var(--card))}
    .pannello.rosso{background:color-mix(in srgb,var(--neg) 8%,var(--card))}
    .pannello.rosso > b{color:var(--neg)}
    .pannello p{margin:0;font-size:0.8125rem;line-height:1.5}
    .pannello label{display:flex;flex-direction:column;gap:6px}
    .pannello input{font:inherit;font-size:1rem;letter-spacing:.08em;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)}
    .pannello input:focus{outline:none;border-color:var(--neg)}
    .pannello input[type=password]{letter-spacing:normal}
    .azioni{display:flex;justify-content:flex-end;align-items:center;gap:16px}
    .secondario{background:none;border:none;padding:0;font:inherit;font-size:0.8125rem;color:var(--muted);cursor:pointer}
    .primario{border:none;border-radius:10px;padding:10px 16px;background:var(--ink);color:var(--on-ink);font:inherit;font-weight:600;cursor:pointer}
    .primario.rosso{background:var(--neg);color:#fff}
    .primario:disabled{opacity:.35;cursor:default}

    .segno-riga{font-size:22px}
    @media (prefers-reduced-motion:reduce){.segmentato .thumb{transition:none}}
  `],
})
export class ImpostazioniComponent {
  admin = admin;
  categorieAperte = signal(false);
  private snack = inject(MatSnackBar);
  private sw = inject(SwUpdate);
  private periodo = inject(PeriodoService);

  versione = VERSIONE_APP;
  nome = nomeUtente;
  partner = nomePartner;
  modalita = modalita;
  /** Etichette corte: devono stare in tre sul telefono. */
  modalitaOpzioni: { v: Modalita; label: string; testo: string }[] = [
    { v: 'insieme', label: 'Insieme', testo: 'Solo spese in comune' },
    { v: 'mese', label: 'Mese', testo: 'Solo budget del mese' },
    { v: 'completa', label: 'Tutto', testo: 'Comune e budget' },
  ];
  indiceModalita = computed(() => Math.max(0, this.modalitaOpzioni.findIndex(m => m.v === this.modalita())));
  descrizioneModalita = computed(() => this.modalitaOpzioni[this.indiceModalita()].testo);
  scegliModalita(m: Modalita) { salvaModalita(m); }

  // ---- Profilo ----
  /** Larghezza del campo del nome in caratteri: quanto il testo, almeno 3. */
  caratteriNome(testo: string) { return Math.max(3, testo.length + 1); }

  salvaNome(input: HTMLInputElement) {
    const n = input.value.trim();
    salvaNomeUtente(n);
    input.value = n;
    this.snack.open(n ? 'Nome salvato' : 'Nome rimosso', undefined, { duration: 1500 });
  }

  salvaPartner(input: HTMLInputElement) {
    const n = input.value.trim();
    salvaNomePartner(n);
    input.value = n;
    this.snack.open(n ? 'Nome salvato' : 'Nome rimosso', undefined, { duration: 1500 });
  }

  // ---- Account ----
  account = account;
  /** Nome di chi divide le spese, per i testi degli avvisi e dell'eliminazione. */
  altro = nomePartner;
  avvisi = avvisiAttivi;
  motivoNoAvvisi = motivoNoAvvisi;
  scegliAvvisi = scegliAvvisi;
  // ---- Collegamento con l'altra persona (vedi coppia.ts) ----
  condivisione = condivisione;
  coppia = coppia;
  invitoRicevuto = invitoRicevuto;
  linkInviato = linkInviato;
  /** Creazione e condivisione del link in corso. */
  invio = signal(false);

  async invita() {
    this.invio.set(true);
    try {
      if (await mandaInvito() === 'copiato') {
        this.snack.open('Link copiato: mandalo a ' + (nomePartner() || 'l’altra persona'), undefined, { duration: 3000 });
      }
    } catch (e) {
      const msg = (e as { code?: string }).code ? messaggioErroreAccesso(e) : (e as Error).message;
      if (msg) { this.snack.open(msg, 'OK', { duration: 5000 }); console.error(e); }
    } finally {
      this.invio.set(false);
    }
  }

  /** Accesso o uscita in corso. */
  accesso = signal(false);

  async accedi() {
    this.accesso.set(true);
    try {
      await accedi();
      if (account()) this.snack.open('Accesso effettuato', undefined, { duration: 1500 });
    } catch (e) {
      const msg = messaggioErroreAccesso(e);
      if (msg) { this.snack.open(msg, 'OK', { duration: 5000 }); console.error(e); }
    } finally {
      this.accesso.set(false);
    }
  }

  // ---- Modi di accesso (Google, email e password) ----
  conGoogle = computed(() => !!account()?.modi.includes('google.com'));
  conPassword = computed(() => !!account()?.modi.includes('password'));
  testoModi = computed(() =>
    this.conGoogle() && this.conPassword() ? 'Accesso con Google e con email e password'
    : this.conPassword() ? 'Accesso con email e password' : 'Accesso con Google');

  /** Per chi è entrato con email: collega l'account Google (se non è già di un altro account Quadra). */
  async collegaGoogle() {
    this.accesso.set(true);
    try {
      await collegaGoogle();
      if (this.conGoogle()) this.snack.open('Google collegato: ora entri anche con Google');
    } catch (e) {
      const msg = messaggioErroreAccesso(e);
      if (msg) { this.snack.open(msg, 'OK'); console.error(e); }
    } finally {
      this.accesso.set(false);
    }
  }

  async rimandaVerifica() {
    this.accesso.set(true);
    try {
      await rimandaVerifica();
      this.snack.open('Mail mandata: controlla anche lo spam');
    } catch (e) {
      this.snack.open(messaggioErroreAccesso(e) ?? 'Mail non mandata, riprova.', 'OK');
      console.error(e);
    } finally {
      this.accesso.set(false);
    }
  }

  async esci() {
    if (modificheInAttesa()) {
      this.snack.open('Alcune modifiche non sono ancora arrivate sul tuo account: collegati a internet e riprova.', 'OK', { duration: 6000 });
      return;
    }
    this.accesso.set(true);
    try {
      await esciAccount();
      this.snack.open('Account scollegato', undefined, { duration: 1500 });
    } catch {
      this.snack.open('Uscita non riuscita, riprova.', 'OK', { duration: 4000 });
    } finally {
      this.accesso.set(false);
    }
  }

  /** Stato del salvataggio sull'account, per la riga sotto l'account. */
  testoSalvataggio = computed(() => ({
    'salvato': 'Dati salvati sul tuo account',
    'in-corso': 'Salvataggio in corso…',
    'in-attesa-rete': 'In attesa della rete',
  })[statoSalvataggio()]);
  sottoSalvataggio = computed(() => statoSalvataggio() === 'in-attesa-rete'
    ? 'Le ultime modifiche partono appena torni online'
    : 'Li ritrovi accedendo da qualsiasi dispositivo');

  // ---- Tema ----
  tema = tema;
  temi: { v: Tema; label: string }[] = [
    { v: 'auto', label: 'Auto' }, { v: 'chiaro', label: 'Chiaro' }, { v: 'scuro', label: 'Scuro' },
  ];
  indiceTema = computed(() => this.temi.findIndex(t => t.v === this.tema()));
  scegliTema(t: Tema) { applicaTema(t); }

  colori = colori;
  /** Pallini dei colori: i temi delle feste hanno la loro card a parte. */
  temiColore = TEMI_COLORE.filter(t => !temaDelleFeste(t.v));
  /** Fase delle feste di oggi (fuori dalle feste, quella del tema ancora in uso). */
  fase = computed<FaseFeste>(() => faseFeste(this.periodo.oggiFeste()) ?? (this.colori() === 'capodanno' ? 'capodanno' : 'natale'));
  /** Vero se è in uso il tema della fase di oggi. */
  temaFaseAttivo = computed(() => this.colori() === TEMA_DELLA_FASE[this.fase()]);
  /** La card c'è solo durante le feste (o se un tema delle feste è ancora quello in uso). */
  festeVisibili = computed(() => temaDelleFeste(this.colori()) || faseFeste(this.periodo.oggiFeste()) !== null);
  /** "Fino al 6 gennaio · ancora 27 giorni": il senso di scadenza dell'edizione limitata. */
  scadenzaFeste = computed(() => {
    const n = giorniAllaFineFeste(this.periodo.oggiFeste());
    if (n === null) return 'Finite le feste';
    return 'Fino al 6 gennaio · ' + (n === 0 ? 'ultimo giorno' : n === 1 ? 'ancora 1 giorno' : `ancora ${n} giorni`);
  });
  usaTemaFeste = usaTemaFeste;
  coloreScelto = computed(() => TEMI_COLORE.find(t => t.v === this.colori())!);
  scegliColori(c: Colori) { scegliColoriUtente(c); }

  // ---- Backup ----
  /** Stato dell'esportazione, per l'icona della riga: il marchio gira mentre lavora e si ridisegna a fine backup. */
  esportazione = signal<'fermo' | 'lavoro' | 'fatto'>('fermo');
  private timerEsportazione?: ReturnType<typeof setTimeout>;

  async esporta() {
    clearTimeout(this.timerEsportazione);
    this.esportazione.set('lavoro');
    // Niente attese artificiali qui: su iPhone la condivisione va aperta subito dopo il tocco, o viene bloccata
    const file = creaBackup(tuttiIDati(), nomeUtente(), nomePartner(), modalita());
    this.esportazione.set('fermo');
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); this.backupFatto(); return; }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;   // condivisione annullata dall'utente
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.backupFatto();
  }

  private backupFatto() {
    this.esportazione.set('fatto');
    this.timerEsportazione = setTimeout(() => this.esportazione.set('fermo'), 3200);
  }

  daImportare = signal<Backup | null>(null);
  dataBackup = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  async scegliFile(input: HTMLInputElement) {
    const f = input.files?.[0];
    input.value = '';   // permette di riscegliere lo stesso file
    if (!f) return;
    try {
      this.daImportare.set(leggiBackup(await f.text()));
    } catch (e) {
      this.daImportare.set(null);
      this.snack.open((e as Error).message, 'OK', { duration: 5000 });
    }
  }

  async importa(b: Backup) {
    const nomePrima = nomeUtente(), partnerPrima = nomePartner(), modalitaPrima = modalita();
    const copia = await ripristina(b);
    if (b.nome) salvaNomeUtente(b.nome);
    if (b.partner) salvaNomePartner(b.partner);
    if (b.modalita) salvaModalita(b.modalita);
    this.daImportare.set(null);
    this.periodo.meseSelezionato.set(this.periodo.meseCorrente());
    const ref = this.snack.open('Backup importato', 'Annulla', { duration: 10000 });
    ref.onAction().subscribe(async () => {
      await ripristina(copia);
      salvaNomeUtente(nomePrima);
      salvaNomePartner(partnerPrima);
      if (modalitaPrima) salvaModalita(modalitaPrima);
      this.snack.open('Importazione annullata', undefined, { duration: 2000 });
    });
  }

  // ---- Elimina account ----
  eliminaAperto = signal(false);
  testoConferma = signal('');
  confermato = computed(() => this.testoConferma().trim().toUpperCase() === 'ELIMINA');

  /** Firebase vuole la password per eliminare l'account (solo password, accesso non recente). */
  servePassword = signal(false);
  passwordElimina = signal('');

  chiudiElimina() {
    this.eliminaAperto.set(false);
    this.testoConferma.set('');
    this.servePassword.set(false);
    this.passwordElimina.set('');
  }

  /** Elimina dati e account; alla fine l'app si ricarica sulla schermata di accesso. */
  async eliminaAccount() {
    if (!this.confermato() || this.accesso() || (this.servePassword() && !this.passwordElimina())) return;
    this.accesso.set(true);
    try {
      await eliminaAccount(this.passwordElimina() || undefined);
    } catch (e) {
      const codice = (e as { code?: string }).code;
      if (codice === 'quadra/serve-password') {
        this.servePassword.set(true);
        this.snack.open('Per eliminare l\'account scrivi la tua password.');
        return;
      }
      const msg = codice === 'auth/invalid-credential' || codice === 'auth/wrong-password' ? 'Password non corretta.'
        : codice ? messaggioErroreAccesso(e) ?? 'Eliminazione annullata.' : (e as Error).message;
      this.snack.open(msg, 'OK', { duration: 6000 });
      console.error(e);
    } finally {
      this.accesso.set(false);
    }
  }

  // ---- Aggiornamenti (service worker della PWA) ----
  stato = signal<StatoAggiornamento>('fermo');
  messaggioStato = computed(() => ({
    'fermo': 'Controlla se è uscita una nuova versione',
    'controllo': 'Controllo in corso…',
    'aggiornata': 'Hai già l\'ultima versione',
    'disponibile': 'Nuova versione pronta: tocca per installarla',
    'non-disponibile': 'Disponibile solo nell\'app pubblicata',
    'errore': 'Controllo non riuscito: sei offline?',
  })[this.stato()]);

  async cercaAggiornamenti() {
    if (!this.sw.isEnabled) { this.stato.set('non-disponibile'); return; }
    this.stato.set('controllo');
    try {
      this.stato.set(await this.sw.checkForUpdate() ? 'disponibile' : 'aggiornata');
    } catch {
      this.stato.set('errore');
    }
  }

  async aggiornaOra() {
    await this.sw.activateUpdate();
    location.reload();
  }
}
