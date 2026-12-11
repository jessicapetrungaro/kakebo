import { Cambio, aggiungiNovita, apriRegistro, eNovita, numeroNovita, nuoveInsieme, registroDi, segnaInsiemeVisto, togliNovita } from './novita-insieme';
import { testoNovita } from './avvisi-insieme';

const IO = 'uid-io', LUI = 'uid-lui';
const aggiunta = (creataDa?: string, inAttesa = false): Cambio => ({ tipo: 'added', creataDa, inAttesa });

describe('Novità in Insieme', () => {
  it('è nuova solo una voce aggiunta dall\'altra persona e arrivata dal server', () => {
    expect(eNovita(aggiunta(LUI), IO, false, false)).toBe(true);
    expect(eNovita(aggiunta(IO), IO, false, false)).toBe(false);          // mia
    expect(eNovita(aggiunta(), IO, false, false)).toBe(false);            // senza autore
    expect(eNovita({ ...aggiunta(LUI), tipo: 'modified' }, IO, false, false)).toBe(false);
  });

  it('non è nuova se era già sul telefono, nel primo caricamento o con scritture in attesa', () => {
    expect(eNovita(aggiunta(LUI), IO, true, false)).toBe(false);          // dalla cache: già vista
    expect(eNovita(aggiunta(LUI), IO, false, true)).toBe(false);          // primo caricamento su un telefono nuovo
    expect(eNovita(aggiunta(LUI, true), IO, false, false)).toBe(false);   // scrittura in attesa: è mia
  });

  it('il registro conta le novità, toglie quelle eliminate e si svuota quando vedo Insieme', () => {
    localStorage.clear();
    expect(registroDi('c1')).toBe(false);
    apriRegistro('c1');
    expect(registroDi('c1')).toBe(true);
    const d = { data: '2026-12-01', totale: 10, pagatoDa: LUI, divisione: 'meta' as const, creataDa: LUI };
    aggiungiNovita([{ path: 'coppie/c1/spese/a', coll: 'spese', d }, { path: 'coppie/c1/spese/b', coll: 'spese', d }]);
    aggiungiNovita([{ path: 'coppie/c1/spese/a', coll: 'spese', d }]);
    expect(numeroNovita()).toBe(2);
    togliNovita('coppie/c1/spese/a');
    expect([...nuoveInsieme()]).toEqual(['coppie/c1/spese/b']);
    expect(JSON.parse(localStorage.getItem('kakebo-insieme-nuove')!)).toEqual({ coppia: 'c1', nuove: ['coppie/c1/spese/b'] });
    segnaInsiemeVisto();
    expect(numeroNovita()).toBe(0);
  });
});

describe('Testo degli avvisi', () => {
  const spesa = (path: string, totale: number, extra = {}) =>
    ({ path, coll: 'spese' as const, d: { data: '2026-12-01', totale, pagatoDa: LUI, divisione: 'meta' as const, creataDa: LUI, ...extra } });
  // Lo spazio prima di € è uno spazio non separabile
  const n = (s: string) => s.replace(/ /g, ' ');

  const saldo = (importo: number, da: string, tipo: 'rimborso' | 'acquisto' = 'rimborso', extra = {}) =>
    ({ path: 'r', coll: 'saldi' as const, d: { data: '2026-12-01', importo, da, tipo, creataDa: LUI, ...extra } });

  it('una spesa pagata da lui: categoria, importo, nota e la mia parte', () => {
    const t = testoNovita([spesa('a', 42.8, { categoriaNome: 'Spesa', nota: 'Esselunga' })], 'Cristian', IO);
    expect(t.titolo).toBe('Cristian ha aggiunto una spesa');
    expect(n(t.testo)).toBe('Spesa · 42,80 € · Esselunga — la tua parte 21,40 €');
  });

  it('una spesa pagata da me (segnata da lui): quanto mi deve', () => {
    const t = testoNovita([spesa('a', 42.81, { categoriaNome: 'Spesa', pagatoDa: IO })], 'Cristian', IO);
    expect(n(t.testo)).toBe('Spesa · 42,81 € — ti deve 21,40 €');
  });

  it('le rate dello stesso acquisto sono una spesa sola', () => {
    const rata = (k: number) => ({ rata: { gruppo: 'g', n: k, di: 3 }, categoriaNome: 'Casa' });
    const t = testoNovita([spesa('a', 10, rata(1)), spesa('b', 10, rata(2)), spesa('c', 10, rata(3))], 'Cristian', IO);
    expect(n(t.testo)).toBe('Casa · 30,00 € · in 3 rate — la tua parte 15,00 €');
  });

  it('più spese insieme: quante e il totale; con dei rimborsi, quanti di ciascun tipo', () => {
    const t = testoNovita([spesa('a', 50), spesa('b', 30, { rata: { gruppo: 'g', n: 1, di: 2 } }), spesa('c', 7.4)], 'Cristian', IO);
    expect(t.titolo).toBe('Cristian ha aggiunto 3 spese in comune');
    expect(n(t.testo)).toBe('Totale 87,40 €');
    const misto = testoNovita([spesa('a', 10), saldo(20, LUI)], 'Cristian', IO);
    expect(misto).toEqual({ titolo: 'Cristian ha aggiunto 2 voci in Insieme', testo: '1 spesa · 1 rimborso' });
  });

  it('un rimborso: dato da lui, o il mio segnato da lui', () => {
    expect(n(testoNovita([saldo(50, LUI)], 'Cristian', IO).titolo)).toBe('Cristian ti ha rimborsato 50,00 €');
    expect(n(testoNovita([saldo(50, IO)], 'Cristian', IO).titolo)).toBe('Cristian ha segnato il tuo rimborso di 50,00 €');
    expect(testoNovita([saldo(50, LUI, 'rimborso', { nota: 'cena' })], 'Cristian', IO).testo).toBe('Rimborso · cena');
  });

  it('un acquisto fatto tutto da una persona per l\'altra', () => {
    // Lui per me: nella coppia è una spesa "tutta" pagata da lui
    const perMe = testoNovita([spesa('a', 60, { divisione: 'tutta', nota: 'Scarpe' })], 'Cristian', IO);
    expect(perMe.titolo).toBe('Cristian ha comprato per te');
    expect(n(perMe.testo)).toBe('60,00 € · Scarpe');
    // Io per lui, segnato da lui: un saldo di tipo acquisto da me
    const mio = testoNovita([saldo(60, IO, 'acquisto', { nota: 'Libro' })], 'Cristian', IO);
    expect(mio.titolo).toBe('Cristian ha segnato un tuo acquisto');
    expect(n(mio.testo)).toBe('60,00 € · Libro — ti deve 60,00 €');
  });
});
