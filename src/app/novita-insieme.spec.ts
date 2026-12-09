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

  it('una spesa: categoria, importo e nota', () => {
    const t = testoNovita([spesa('a', 42.8, { categoriaNome: 'Spesa', nota: 'Esselunga' })], 'Cristian');
    expect(t.titolo).toBe('Nuova spesa in Insieme');
    expect(n(t.testo)).toBe('Cristian: Spesa 42,80 € · Esselunga');
  });

  it('le rate dello stesso acquisto sono una spesa sola', () => {
    const rata = (k: number) => ({ rata: { gruppo: 'g', n: k, di: 3 }, categoriaNome: 'Casa' });
    const t = testoNovita([spesa('a', 10, rata(1)), spesa('b', 10, rata(2)), spesa('c', 10, rata(3))], 'Cristian');
    expect(n(t.testo)).toBe('Cristian: Casa 30,00 € · in 3 rate');
    expect(testoNovita([spesa('a', 10), spesa('b', 5, rata(1))], 'Cristian').testo).toBe('Cristian ha aggiunto 2 spese');
  });

  it('un rimborso', () => {
    const r = { path: 'r', coll: 'saldi' as const, d: { data: '2026-12-01', importo: 20, da: LUI, tipo: 'rimborso' as const, creataDa: LUI } };
    expect(n(testoNovita([r], 'Cristian').testo)).toBe('Cristian ti ha rimborsato 20,00 €');
  });
});
