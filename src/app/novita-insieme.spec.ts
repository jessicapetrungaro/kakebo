import { Cambio, aggiungiNovita, apriRegistro, eNovita, numeroNovita, nuoveInsieme, registroDi, segnaInsiemeVisto, togliNovita } from './novita-insieme';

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
