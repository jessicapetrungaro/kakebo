import { TestBed } from '@angular/core/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { App } from './app';
import { datiUtente } from './dati';
import { CHIAVI_LOCALI, modalita, salvaModalita } from './utente';

describe('App', () => {
  beforeAll(() => {
    // jsdom non ha matchMedia (lo usa il tema)
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideServiceWorker('ngsw-worker.js', { enabled: false })],
    }).compileComponents();
  });

  it('si crea', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('il menu segue la modalità e il tab passa alla prima voce se sparisce', () => {
    salvaModalita('completa');
    const app = TestBed.createComponent(App).componentInstance;
    app.vai('mese');
    expect(app.tab()).toBe('mese');

    salvaModalita('insieme');
    expect(app.voci().map(v => v.id)).toEqual(['insieme', 'storico', 'impostazioni']);
    expect(app.tab()).toBe('insieme');
    app.vai('mese');   // non è nel menu: ignorato
    expect(app.tab()).toBe('insieme');

    salvaModalita('mese');
    expect(app.voci().some(v => v.id === 'insieme')).toBe(false);
    expect(app.tab()).toBe('home');
  });

  it('la modalità già scelta sull\'account si applica appena arrivano le preferenze', () => {
    localStorage.removeItem(CHIAVI_LOCALI.modalita);
    modalita.set(null);
    TestBed.createComponent(App);
    datiUtente.set({ categorie: [], preferenze: { modalita: 'sbagliata' } });
    TestBed.tick();
    expect(modalita()).toBeNull();
    datiUtente.set({ categorie: [], preferenze: { modalita: 'insieme' } });
    TestBed.tick();
    expect(modalita()).toBe('insieme');
    expect(localStorage.getItem(CHIAVI_LOCALI.modalita)).toBe('insieme');
    datiUtente.set(null);
  });
});
